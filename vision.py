"""Film -> camera stabilized person observations. CPU only, all inputs local."""
from pathlib import Path
import functools
import os
import subprocess
import cv2
import numpy as np
import imageio_ffmpeg
import onnxruntime as ort

BASE = Path(__file__).resolve().parent
FPS = 24
STEP = 3
RATE = FPS // STEP
LIMIT = 18
cv2.setNumThreads(2)
ort.disable_telemetry_events()
ort.set_default_logger_severity(3)

def transcode(src, dst, sample_view=None):
    crop = ('crop=1280:720:0:'+str(720*sample_view)+',') if sample_view is not None else ''
    args = [imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
            '-protocol_whitelist', 'file', '-format_whitelist','mov,matroska,webm,avi,mpegts,mpeg',
            '-i', str(src), '-map','0:V:0', '-an', '-sn', '-dn','-map_metadata','-1', '-t',str(LIMIT+0.2),
            '-vf',crop+'fps=24,scale=1280:960:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1',
            '-c:v','libx264','-preset','veryfast','-crf','17','-threads','4','-pix_fmt','yuv420p',
            '-movflags','+faststart',str(dst)]
    try:
        result=subprocess.run(args,timeout=90,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
    except subprocess.TimeoutExpired:
        raise ValueError('Could not decode the clip in time. Try a shorter MP4.')
    if result.returncode or not dst.exists():
        raise ValueError('Could not read the video. Export the play as a standard MP4 or MOV and try again.')
    v=cv2.VideoCapture(str(dst),cv2.CAP_FFMPEG)
    w,h,n=(int(v.get(x)) for x in (3,4,7))
    v.release()
    if n>LIMIT*FPS+1:
        raise ValueError(f'Please trim the clip to one play of {LIMIT} seconds or less. Include the setup and the release.')
    if n<FPS*1.5 or not w or not h:
        raise ValueError('Choose a video at least 1.5 seconds long, including the snap.')
    if w/h<1.2 or w/h>2.85:
        raise ValueError('Use landscape film from a high sideline angle, with both teams in view.')
    return w,h,n

@functools.lru_cache(1)
def detector():
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=min(os.cpu_count() or 2, 4)
    opts.inter_op_num_threads=1
    opts.add_session_config_entry("session.intra_op.allow_spinning","0")
    model=ort.InferenceSession(str(BASE/'models'/'yolox_s.onnx'),opts,providers=['CPUExecutionProvider'])
    cells=[]
    for s in (8,16,32):
        a=np.arange(640//s)
        u,v=np.meshgrid(a,a)
        cells.append(np.stack([u.ravel(),v.ravel(),np.full(u.size,s)],axis=1))
    return model,np.concatenate(cells).astype('float32')

def detect(frame):
    """Overlapping views retain far-side player detail. YOLOX-S, COCO person only."""
    h,w=frame.shape[:2]
    net,grid=detector()
    canvas=np.full((640,640,3),114,np.uint8)
    boxes=[]
    probs=[]
    span=max(h,round(w*.56))
    for left in [0,w-span]:
        size=640/span
        small=cv2.resize(frame[:,left:left+span],(640,round(h*size)))
        canvas[:len(small)]=small
        raw=net.run(None,{'images':np.ascontiguousarray(canvas.transpose(2,0,1)[None],np.float32)})[0][0]
        conf=raw[:,4]*raw[:,5]
        keep=conf>.105
        conf=conf[keep]
        coords=raw[keep,:4]
        loc=grid[keep]
        xy=(coords[:,:2]+loc[:,:2])*loc[:,2:]/size
        wh=np.exp(coords[:,2:])*loc[:,2:]/size
        for (x,y),(bw,bh),p in zip(xy,wh,conf):
            if not (.023*h<bh<.246*h and .12*bh<bw<1.75*bh and y<h): continue
            if (left and x<bw*.32) or (not left and x>span-.32*bw):continue
            boxes.append([float(x+left-bw/2),float(y-bh/2),float(bw),float(bh)])
            probs.append(float(p))
    if not boxes:return []
    out=[]
    for i in np.asarray(cv2.dnn.NMSBoxes(boxes,probs,.1,.43)).reshape(-1):
        a,b,bw,bh=boxes[i]
        x=a+bw/2
        y=b+bh*.97
        if not (5<x<w-5 and 5<y<h-3):continue
        # Robust torso appearance for association across nearby runners.
        patch=frame[max(0,round(b+.23*bh)):round(b+.53*bh),max(0,round(x-.25*bw)):round(x+.25*bw)]
        if not patch.size:continue
        col=np.median(patch.reshape(-1,3),axis=0)
        out.append([round(x,1),round(y,1),round(bw,1),round(bh,1),round(probs[i],3),*map(int,col)])
    return out

def grass(frame):
    b,g,r=cv2.split(cv2.blur(frame,(5,5)).astype(np.float32))
    return (((g>b*1.075)&(g>r*.97)&(g>33)&(g-b>9))*255).astype(np.uint8)

def field_band(frame):
    mask=grass(frame)
    h,w=mask.shape
    rows=cv2.blur((mask.mean(axis=1)/255).astype('float32')[:,None],(1,max(5,h//26))).ravel()
    active=np.where(rows>.44)[0]
    if len(active)<.32*h:return 0,h,False
    groups=np.split(active,np.where(np.diff(active)>h*.1)[0]+1)
    band=max(groups,key=len)
    if len(band)<.30*h:return 0,h,False
    return int(band[0]),int(band[-1]),True

def camera(prev,img,people,band):
    """Estimate background motion. Prioritize stationary markings over uniforms."""
    h,w=prev.shape
    mask=np.zeros_like(prev)
    mask[band[0]:band[1]]=255
    for x,y,bw,bh,*_ in people:
        cv2.rectangle(mask,(int(x-.79*bw),int(y-1.13*bh)),(int(x+.79*bw),int(y+.16*bh)),0,-1)
    pts=cv2.goodFeaturesToTrack(prev,520,.007,11,mask=mask,blockSize=7)
    fail=(np.eye(3),False)
    if pts is None or len(pts)<8:return fail
    dst,status,err=cv2.calcOpticalFlowPyrLK(prev,img,pts,None,winSize=(23,23),maxLevel=3)
    valid=(status.ravel()==1)&(err.ravel()<24)
    if valid.sum()<8:return fail
    p,q=pts[valid,0],dst[valid,0]
    mat,inliers=cv2.estimateAffinePartial2D(p,q,method=cv2.RANSAC,ransacReprojThreshold=3.3)
    if mat is None or inliers.sum()<max(7,.29*len(p)):return fail
    if not .88<mat[0,0]<1.13 or abs(mat[1,0])>.1 or abs(mat[0,2])>w*.25:return fail
    base=np.vstack((mat,[0,0,1]))
    if len(p)>32:
        full,ii=cv2.findHomography(p,q,cv2.RANSAC,2.6)
        if full is not None and ii.sum()>.56*len(p):
            corners=np.float32([[0,0],[w,0],[w,h],[0,h]])
            residual=project(full,corners)-project(base,corners)
            if abs(residual).max()<13 and np.ptp(p[ii.ravel()>0],axis=0).min()>.38*h:
                base=full
    return base,True

def project(m,xy):
    xy=np.atleast_2d(xy)
    ans=np.column_stack((xy,np.ones(len(xy)))) @ np.asarray(m).T
    return ans[:,:2]/np.maximum(ans[:,2:],.05)

def axes(frame):
    """Rectify fanning yard lines at mid-frame. Positions are still in relative units."""
    h,w=frame.shape[:2]
    edge=cv2.Canny(cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY),55,150)
    lines=cv2.HoughLinesP(edge,1,np.pi/720,threshold=55,minLineLength=h*.165,maxLineGap=h*.031)
    lines=[] if lines is None else lines[:,0,:]
    rows=[]
    for x0,y0,x1,y1 in lines:
        if abs(y1-y0)<h*.16 or abs(x1-x0)>1.35*abs(y1-y0):continue
        slope=(x1-x0)/(y1-y0)
        rows.append([x0+slope*(h/2-y0)-w/2,slope,abs(y1-y0)])
    k,b=0.,0.
    confidence=False
    if len(rows)>=2:
        x,m,weight=np.array(rows).T
        best=0
        for candidate in np.linspace(0,1.12/h,100):
            vals=m-candidate*x
            residual=np.abs(vals-np.median(vals))
            good=residual<.039
            score=np.sum(weight[good]*(1-residual[good]*12))
            if score>best and good.sum()>=2 and np.ptp(x[good])>.108*w:
                best=score
                k=candidate
                b=np.median(vals[good])
                confidence=True
        if not confidence:b=np.clip(np.median(m),-.48,.48)
    shift=np.array([[1,0,-w/2],[0,1,-h/2],[0,0,1]],float)
    M=np.linalg.inv(shift)@np.array([[1,-b,0],[0,1,0],[0,k,1]])@shift
    return M,confidence

def extract(path,progress):
    reader=cv2.VideoCapture(str(path),cv2.CAP_FFMPEG)
    w,h,n=(int(reader.get(k)) for k in (3,4,7))
    prev=None
    tables=[]
    cam=np.eye(3)
    uncertain=0
    try:
        for frame_index in range(n):
            if not reader.grab(): break
            if frame_index%STEP:continue
            ok,frame=reader.retrieve()
            if not ok:break
            gray=cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY)
            band=field_band(frame)
            if prev is None: rect,lines=axes(frame)
            else:
                delta,found=camera(prev,gray,old_people,old_band)
                cam=delta@cam
                if not found:uncertain+=1
            people=detect(frame)
            observations=[p for p in people if band[0]+.06*p[3] < p[1] < band[1]-.05*p[3]]
            tables.append({'people':observations,'field':(rect@np.linalg.inv(cam)).tolist(),'band':band})
            prev=gray
            old_people=people
            old_band=band
            progress(6+int(78*(frame_index+STEP)/n),'Tracking players',frame_index//STEP+1,(n+STEP-1)//STEP)
    finally:
        reader.release()
    if len(tables)<10:raise ValueError('Unable to sample this video. Try a standard MP4.')
    return dict(w=w,h=h,duration=n/FPS,rate=RATE,tables=tables,lines=lines,cameraMisses=uncertain)
