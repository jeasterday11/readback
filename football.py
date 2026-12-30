"""Association and alignment estimates for a single wide sideline play.

The detector observes people. Identity, snap, offense, and shell are estimates
from track geometry. A route denotes visible movement, never a playbook call.
"""
import numpy as np
from scipy.optimize import linear_sum_assignment
from vision import project,RATE

def track(raw):
    samples=raw['tables']
    all_tracks=[]
    heights=[p[3] for s in samples[:16] for p in s['people'] if p[4]>.43]
    unit=float(np.clip(np.median(heights) if heights else raw['h']*.083,raw['h']*.04,raw['h']*.17))
    for i,s in enumerate(samples):
        pts=[]
        for det in sorted(s['people'],key=lambda p:-p[4]):
            x,y,w,h,score,*col=det
            if not .40*unit<h<1.96*unit:continue
            if any(abs(x-q[0])<.32*max(q[2],w) and abs(y-q[1])<.34*max(h,q[3]) for q in pts): continue
            pts.append(det)
        if not pts:continue
        dets=np.array(pts)
        xy=project(s['field'],dets[:,:2])
        active=[t for t in all_tracks if i-t['last']<=5]
        used=set()
        if active:
            gap=np.array([i-t['last'] for t in active])[:,None]
            pred=np.array([t['p']+t['v']*(i-t['last'])**.84 for t in active])
            distances=np.linalg.norm((pred[:,None,:]-xy)*[1.,1.25],axis=2)/unit
            color=np.linalg.norm(np.array([t['color'] for t in active])[:,None,:]-dets[:,5:],axis=2)
            scale=np.abs(np.log(np.array([t['height'] for t in active])[:,None]/dets[:,3]))
            cost=distances+np.minimum(color*.0019,.47)+scale*.35+.09*(1-dets[:,4])+.067*(gap-1)
            cost[distances>(.71+.292*(gap-1))]=100
            # Dummy columns allow a missed observation without forcing an ID swap.
            rows,cols=linear_sum_assignment(np.hstack([cost,np.full((len(active),len(active)),1.05)+.185*(gap-1)]))
            for r,j in zip(rows,cols):
                if j>=len(xy):continue
                used.add(j)
                t=active[r]
                dt=i-t['last']
                t['v']=t['v']*.38+.62*(xy[j]-t['p'])/dt
                t['p']=xy[j]
                t['last']=i
                t['color']=.72*t['color']+.28*dets[j,5:]
                t['height']=.65*t['height']+.35*dets[j,3]
                t['data'][i]=np.r_[xy[j],dets[j,2:]]
        for j,(p,d) in enumerate(zip(xy,dets)):
            if j not in used and d[4]>.205:
                all_tracks.append(dict(id=len(all_tracks)+1,p=p,v=np.zeros(2),last=i,
                    color=d[5:],height=d[3],data={i:np.r_[p,d[2:]]}))
    good=[]
    # Join fragments split by overlapping duplicate detections or a short occlusion.
    for t in all_tracks:
        if len(t['data'])<3: continue
        goal=t['last']
        best=None
        limit=.6
        for other in all_tracks:
            if len(other['data'])<3 or other['last']<=goal+2: continue
            start=min(other['data'])
            if not -1<=start-goal<=3:continue
            q=other['data'][start]
            dist=np.linalg.norm(q[:2]-t['p']-t['v']*max(0,start-goal))/unit
            cost=dist+.0013*np.linalg.norm(t['color']-q[5:])+.055*abs(start-goal)
            if cost<limit:best=other;limit=cost
        if best:
            t['data'].update(best['data'])
            t['last']=best['last']
            best['data'].clear()
        if len(t['data'])<3:continue
        a=np.array(sorted(t['data']))
        obs=np.stack([t['data'][i] for i in a])
        if np.max(obs[:,4])<.32:continue
        xy=np.array([np.interp(np.arange(len(samples)),a,c) for c in obs.T[:2]]).T
        smooth=xy.copy()
        smooth[1:-1]=.23*xy[:-2]+.54*xy[1:-1]+.23*xy[2:]
        good.append(dict(id=t['id'],a=int(a[0]),b=int(a[-1]),obs=a,xy=smooth,
            strength=np.median(obs[:,4]),h=np.median(obs[:,3]),color=np.median(obs[:,5:],axis=0)))
    return good,unit

def find_snap(tracks,u,n):
    """Find onset of sustained simultaneous motion relative to the field."""
    activity=[]
    counts=[]
    for frame in range(n-2):
        velocity=np.array([np.linalg.norm((t['xy'][frame+2]-t['xy'][frame])*[1,1.28])/u
            for t in tracks if t['a']<=frame and t['b']>=frame+2])
        activity.append(float(np.clip((velocity-.11)/.23,0,1).sum()))
        counts.append(len(velocity))
    if not activity or max(activity)<2.3:return 0,False
    a=np.array(activity)
    limit=max(1,n-6)
    for i in range(limit):
        baseline=np.median(a[max(0,i-5):i]) if i else 0
        target=max(2.2,min(4.6,.255*counts[i]))
        if a[i]>=target and np.mean(a[i:i+3])>=1.1*target and (i<3 or a[i]>baseline+1.1):
            return max(0,i-1), bool(i>=2 and a[i:i+4].max()>3.1)
    jump=[np.mean(a[i:i+3])-np.mean(a[max(i-5,0):i]) for i in range(1,limit)]
    return (int(np.argmax(jump))+1 if jump else 0),False

def lineup(tracks,snap,u,n):
    players=[]
    for t in tracks:
        if t['a']>snap+1 or t['b']<snap-2 or t['h']<.49*u:continue
        start=max(t['a'],snap-4)
        at=max(start,min(t['b'],snap))
        xy=np.median(t['xy'][start:at+1],axis=0)
        end=min(n-1,t['b'],snap+11)
        if end<at:end=at
        move=t['xy'][end]-xy
        p=dict(t=t,x=xy[0],y=xy[1],dx=move[0],dy=move[1],end=end,
            reliability=min(1.,len(t['obs'])/6)*np.clip(t['strength']*1.6,.3,1))
        players.append(p)
    players.sort(key=lambda p:-p['reliability'])
    unique=[]
    for p in players:
        if not any(abs(p['x']-q['x'])<u*.33 and abs(p['y']-q['y'])<u*.43 for q in unique):
            unique.append(p)
    return unique

def alignment(team,u):
    if not team:return 0,0
    xy=np.array([[p['x'],p['y']] for p in team])
    weights=np.array([.5+.5*p['reliability'] for p in team])
    diff=(xy[:,None,:]-xy[None,:,:])/u
    close=np.exp(-.5*((diff/np.array([.92,1.13]))**2).sum(2))
    center=xy[(close@weights).argmax()].copy()
    center[1]=.6*np.median(xy[:,1])+.4*center[1]
    for _ in range(4):
        d=(xy-center)/u
        weight=weights*np.exp(-.5*((d/[1.03,1.23])**2).sum(1))
        center=(xy*weight[:,None]).sum(0)/weight.sum()
    center[1]=.5*center[1]+.5*np.median(xy[:,1])
    return center

def direction_score(team,x,y,u,d):
    depths=[(d*(p['x']-x)/u,(p['y']-y)/u,p) for p in team]
    score=0.
    for a,l,p in depths:
        # Multiple deep players on one side and fast releases from the other.
        if 1.35<a<9.2:
            score+=min(2.7,(a-1)*.71)*(.55+.45*p['reliability'])
        if -2.55<a<.52 and abs(l)>1.03:
            score+=np.clip((d*p['dx']/u-.3)*1.09,0,2.3)
        if -5.5<a<-1.45 and abs(l)<.8:score+=1.35
        if 1.6<a<5.5 and abs(l)<.8:score-=.25
    return float(score)

def shell(team,x,y,u,d,snap,at,receivers,full_view):
    flank=[p['y'] for p in receivers if abs(p['y']-y)>u*1.05]
    # Ignore matched outside corners when an outside receiver is visible.
    lo=min([y-2.54*u]+flank)+.54*u
    hi=max([y+2.54*u]+flank)-.54*u
    if flank and min(flank)<y-1.25*u:lo=min(flank)+.51*u
    if flank and max(flank)>y+1.25*u:hi=max(flank)-.51*u
    deep=[]
    for p in team:
        t=p['t']
        initial=d*(p['x']-x)/u
        if not (initial>1.05 and lo<p['y']<hi):continue
        if t['a']>at+1 or t['b']<at-1:continue
        xx,yy=t['xy'][at]
        depth=d*(xx-x)/u
        if depth<3.02 or depth>10.9:continue
        if initial>8.4 and abs(p['dx'])<.15*u:continue
        if at>snap and initial-depth>1.35:continue
        if at>snap and initial<2.52 and depth<4.28:
            # A second safety can enter from the box. Require a clear gain in depth.
            if depth<3.62 or depth-initial<1.8:continue
        if initial<4.7 and abs(p['y']-y)>1.78*u and any(abs(p['y']-r['y'])<.38*u for r in receivers):continue
        deep.append((depth,yy,t))
    deep.sort(key=lambda p:-p[0])
    chosen=[]
    for z,yy,t in deep:
        if z<deep[0][0]*.63 or deep[0][0]-z>3:continue
        if all(abs(yy-pos)>u*1.02 for pos,_ in chosen):
            chosen.append((yy,t))
        if len(chosen)==3:break
    ids=[t['id'] for _,t in sorted(chosen,key=lambda o:o[0])]
    if len(ids)==1 and abs(chosen[0][0]-y)>2.35*u and not full_view:ids=[]
    return {'count':len(ids) or None,'ids':ids,'frame':at,
            'review':not full_view or not ids or len(ids)>2 or any(t['b']<at or t['a']>at for _,t in chosen)}

def analyze(raw,override=None,debug=False):
    override=override or {}
    n=len(raw['tables'])
    tracks,u=track(raw)
    guess,clear=find_snap(tracks,u,n)
    recovered=raw.get('recovered',{})
    for t in tracks:
        extra=recovered.get(t['id'])
        if not extra:continue
        a=t['b']+1
        t['xy'][a:a+len(extra)]=extra
        t['b']+=len(extra)
        t['xy'][t['b']+1:]=t['xy'][t['b']]
    snap=int(np.clip(override.get('snap',guess),0,n-3))
    team=lineup(tracks,snap,u,n)
    x,y=alignment(team,u)
    left=direction_score(team,x,y,u,-1)
    right=direction_score(team,x,y,u,1)
    d=override.get('direction',1 if right>left else -1)
    if 'origin' in override:x,y=override['origin']
    post=int(np.clip(override.get('post',snap+12),snap+2,n-1))
    pre=max(0,snap-2)
    wide=[]
    candidates=[]
    for p in team:
        t=p['t']
        a=d*(p['x']-x)/u
        l=abs(p['y']-y)/u
        advance=d*p['dx']/u
        lateral=abs(p['dy'])/u
        if debug:print('id%2d %2d-%2d (%4d,%4d) depth %5.2f lat %5.2f move %+5.2f,%+5.2f'%(
            t['id'],t['a'],t['b'],p['x'],p['y'],a,(p['y']-y)/u,advance,p['dy']/u))
        if a<.59 and a>-2.8 and l>1.0:wide.append(p)
        if not (-4.3<a<.58 and t['b']>=snap+4 and t['a']<=snap+1):continue
        if l<1.24 and not (l>.58 and (advance>1.62 or lateral>1.12)) and not (a<-.86 and lateral>1.1):continue
        if advance<.46 and lateral<.72:continue
        if l<1.65 and advance<1.5 and lateral<.9:continue
        if advance<-.85:continue
        if a<-2.6 and (l<.95 or advance<.82):continue
        if a>.13 and advance<.65:continue
        score=advance*.68+lateral*.46+min(l,2.5)*.36+p['reliability']-(max(0,a)*1.4)
        candidates.append((score,p))
    reliable=len(team)>=9 and len([t for t in tracks if t['b']-t['a']>=5])>=7
    chosen=sorted(candidates,key=lambda s:-s[0])[:5] if reliable else []
    routes=[p['t']['id'] for _,p in sorted(chosen,key=lambda s:s[1]['y'])]
    full=len(team)>=17 and (max(p['y'] for p in team)-min(p['y'] for p in team))>5.55*u
    # Keep the read clock separate from the ordinary +1.5 second snapshot.
    timeline = [shell(team if reliable else [],x,y,u,d,snap,f,wide,full) for f in range(n)]
    before=timeline[pre].copy()
    after=timeline[post].copy()
    if snap==0:before.update(count=None,ids=[],review=True)
    if post-snap<5:after.update(count=None,ids=[],review=True)
    warnings=[]
    if not reliable:warnings.append('Too few players to read this play. Use the drawing tools or try a wider sideline clip.')
    elif not full:warnings.append('Partial view. Check for a safety outside the frame.')
    if (not clear or snap<2) and 'snap' not in override:warnings.append('Check the snap time before reviewing routes.')
    if abs(right-left)<1.65 and 'direction' not in override:warnings.append('Confirm which way the offense is going.')
    if raw['cameraMisses']>n*.19 or not raw['lines']:warnings.append('Field markings are unclear. Paths may drift.')
    if not routes and reliable:warnings.append('No clear releases. Select a tracked player or draw a route.')
    if any(i in recovered for i in routes):warnings.append('A short trace uses jersey motion. Verify its endpoint.')
    if not before['count'] or not after['count']:warnings.append('No reliable deep count in one or both frames.')
    if debug:print('snap',guess,clear,'scores',left,right,'unit',u,'LOS',x,y,'routes',routes,'shell',before,after)
    # Output positions in one coordinate system plus a projection for each frame.
    return dict(w=raw['w'],h=raw['h'],duration=raw['duration'],rate=RATE,snap=snap,post=post,
        direction=int(d),origin=[round(float(x),2),round(float(y),2)],unit=round(u,2),routes=routes,
        preShell=before,postShell=after,depthSeries=timeline,warnings=warnings,reliable=reliable,
        transforms=[np.linalg.inv(s['field']).round(9).flatten().tolist() for s in raw['tables']],
        tracks=[dict(id=t['id'],start=t['a'],end=t['b'],partial=t['id'] in recovered,height=round(float(t['h']),1),seen=t['obs'].tolist(),points=t['xy'][t['a']:t['b']+1].round(1).tolist())
                for t in tracks])
