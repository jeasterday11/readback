"""Short coach-seeded recovery for a missed player. Stop when features diverge."""
import cv2
import numpy as np


def follow(path, frame, x, y, unit):
    capture = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG)
    images = {}
    try:
        if not capture.isOpened():
            raise ValueError('Reopen the clip to trace a player.')
        lo = max(0,frame-24)
        capture.set(cv2.CAP_PROP_POS_FRAMES,lo*3)
        for i in range(lo,frame+25):
            ok,pic=capture.read()
            if not ok:break
            images[i]=cv2.cvtColor(pic, cv2.COLOR_BGR2GRAY)
            capture.grab()
            capture.grab()
    finally:
        capture.release()
    if frame not in images:
        raise ValueError('Move back a frame and try again.')
    h,w = images[frame].shape
    u=float(np.clip(unit, 22, 160))
    if not (0<=x<w and 0<=y<h):
        raise ValueError('Tap a player on the film.')
    output={frame:[x,y]}
    mask=np.zeros((h,w),np.uint8)
    cv2.rectangle(mask,(int(x-u*.24),int(y-.94*u)),(int(x+.24*u),int(y-.14*u)),255,-1)
    seeds=cv2.goodFeaturesToTrack(images[frame],50,.01,3,mask=mask)
    if seeds is None or len(seeds)<4:
        return output
    for direction in [-1,1]:
        pos=np.array([x,y],float)
        origin=frame
        prev=seeds
        while origin+direction in images:
            f=origin+direction
            a,b=images[origin],images[f]
            now,valid,_=cv2.calcOpticalFlowPyrLK(a,b,prev,None,winSize=(23,23),maxLevel=3)
            back,ok,_=cv2.calcOpticalFlowPyrLK(b,a,now,None,winSize=(23,23),maxLevel=3)
            good=(valid.ravel()>0)&(ok.ravel()>0)&(np.linalg.norm((back-prev).reshape(-1,2),axis=1)<1.6)
            diff=(now-prev).reshape(-1,2)
            if good.sum()<4:break
            good&=np.linalg.norm(diff-np.median(diff[good],axis=0),axis=1)<max(3,.14*u)
            if good.sum()<max(4,len(seeds)*.18):break
            step=np.median(diff[good],axis=0)
            pos+=step
            if np.linalg.norm(step)>u*1.35 or not (0<=pos[0]<w and 0<=pos[1]<h):break
            output[f]=pos.round(2).tolist()
            origin=f
            prev=now[good]
    return output
