"""Short local recovery when a receiver disappears from the person detector."""
import cv2
import numpy as np
from football import track,find_snap,lineup,alignment
from vision import project,STEP,RATE

def advance(prev,img,point,height):
    # Track textured points on a jersey at full frame rate. Reject unstable
    # features by round-tripping them and checking displacement agreement.
    x,y=round(point[0]),round(point[1]-.60*height)
    edge=max(6,round(height*.23))
    if x<edge or x+edge>=img.shape[1] or y<edge or y+edge>=img.shape[0]:return None
    part=prev[y-edge:y+edge,x-edge:x+edge]
    features=cv2.goodFeaturesToTrack(part,24,.02,3,blockSize=3)
    if features is None or len(features)<4:return None
    features+=np.float32([x-edge,y-edge])
    forward,status,err=cv2.calcOpticalFlowPyrLK(prev,img,features,None,winSize=(13,13),maxLevel=2)
    reverse,st,_=cv2.calcOpticalFlowPyrLK(img,prev,forward,None,winSize=(13,13),maxLevel=2)
    good=(status[:,0]==1)&(st[:,0]==1)&(np.linalg.norm(reverse[:,0]-features[:,0],axis=1)<1.5)&(err[:,0]<31)
    delta=(forward-features)[good,0]
    if len(delta)<4:return None
    velocity=np.median(delta,axis=0)
    if np.linalg.norm(velocity)>height*.44 or np.median(np.linalg.norm(delta-velocity,axis=1))>4.5:return None
    return point+velocity

def recover(raw,path):
    tables=raw['tables']
    tracks,u=track(raw)
    n=len(tables)
    snap,_=find_snap(tracks,u,n)
    team=lineup(tracks,snap,u,n)
    if len(team)<9:return
    x,y=alignment(team,u)
    fragments=[]
    for p in team:
        t=p['t']
        if not (snap<=t['b']<min(snap+RATE*1.5,n-3)):continue
        if abs(p['x']-x)>2.75*u or abs(p['y']-y)<.99*u:continue
        if t['strength']<.36 or len(t['obs'])<4:continue
        start=max(t['a'],t['b']-2)
        pos=project(np.linalg.inv(tables[start]['field']),[t['xy'][start]])[0]
        fragments.append(dict(start=start,t=t,pos=pos,extra=[],stopped=False))
    if not fragments:return
    v=cv2.VideoCapture(str(path),cv2.CAP_FFMPEG)
    try:
        a=min(z['start'] for z in fragments)
        stop=min(n-1,max(z['t']['b'] for z in fragments)+8)
        v.set(cv2.CAP_PROP_POS_FRAMES,a*STEP)
        for frame in range(a*STEP,stop*STEP+1):
            ok,im=v.read()
            if not ok:break
            gray=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
            for z in fragments:
                if z['stopped'] or z['start']*STEP>=frame:continue
                t=z['t']
                pt=advance(last,gray,z['pos'],t['h'])
                if pt is None:
                    z['stopped']=True
                    continue
                z['pos']=pt
                i=frame//STEP
                if frame%STEP or i<=t['b']:continue
                point=project(tables[i]['field'],[pt])[0]
                prior=z['extra'][-1] if z['extra'] else t['xy'][t['b']]
                conflict=any(r['id']!=t['id'] and r['a']<=i<=r['b']
                        and np.linalg.norm(r['xy'][i]-point)<u*.49 for r in tracks)
                if conflict or np.linalg.norm(point-prior)>u*.78 or i>t['b']+8:
                    z['stopped']=True
                    continue
                z['extra'].append(point.tolist())
            last=gray
            if all(z['stopped'] for z in fragments):break
    finally:v.release()
    raw['recovered']={z['t']['id']:z['extra'] for z in fragments if len(z['extra'])>=3}
