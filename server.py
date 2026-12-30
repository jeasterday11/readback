"""Readback runs on loopback. Only explicitly paired sets use cloud sync."""
from __future__ import annotations
import atexit
import argparse
import contextlib
import json
import mimetypes
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import sys
import tempfile
import threading
import time
import traceback
import webbrowser
from room import Library, LIMIT as ROOM_LIMIT, fingerprint
from sync_remote import load_team_origin
ROOM=None
TEAM_ORIGIN=''
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from concurrent.futures import ThreadPoolExecutor

BASE=Path(__file__).resolve().parent
WEB=BASE/'web'
TMP=Path(tempfile.mkdtemp(prefix='readback-'))
MAX=180*1024*1024
JOBS={}
LOCK=threading.RLock()
EXEC=ThreadPoolExecutor(max_workers=1)
CLOSING=threading.Event()
LAST_SEEN=time.monotonic()
atexit.register(shutil.rmtree,TMP,ignore_errors=True)

def purge(key):
    with LOCK:
        state=JOBS.pop(key,None)
    if state and not state.get('busy'):
        shutil.rmtree(TMP/key,ignore_errors=True)

def cleanup():
    with LOCK:
        for key,job in list(JOBS.items()):
            if not job.get('busy') and time.monotonic()-job['seen']>3600:purge(key)

def process(key,angle=False,sample=False):
    directory=TMP/key
    def report(value,stage,count=0,total=0):
        with LOCK:
            if key not in JOBS or CLOSING.is_set():raise InterruptedError
            JOBS[key].update(progress=value,stage=stage,count=count,total=total)
    try:
        report(2,'Preparing clip')
        from vision import transcode,extract
        from football import analyze
        if sample:
            import base64
            payload = (WEB/'index.html').read_text().split('id="pitchData">',1)[1].split('</script>',1)[0]
            item = next(i for i in json.loads(payload)['views'] if i['play']['study']['id']=='michigan')
            (directory/'upload').write_bytes(base64.b64decode(item['media']))
        width,height,n=transcode(directory/'upload',directory/'clip.mp4',int(angle) if sample else None)
        digest=fingerprint(directory/'clip.mp4')
        if angle:
            (directory/'upload').unlink(missing_ok=True)
            with LOCK:
                if key in JOBS:
                    JOBS[key].update(result={'w':width,'h':height,'duration':n/24},asset=digest,progress=100,stage='Ready',busy=False)
            return
        (directory/'upload').unlink(missing_ok=True)
        report(5,'Finding players')
        data=extract(directory/'clip.mp4',report)
        report(87,'Following releases')
        from recovery import recover
        recover(data,directory/'clip.mp4')
        report(93,'Reading the snap')
        result=analyze(data)
        report(97,'Building the overlay')
        with LOCK:
            if key in JOBS:
                JOBS[key].update(raw=data,result=result,asset=digest,progress=100,stage='Ready',busy=False)
    except Exception as e:
        if not isinstance(e,(ValueError,InterruptedError)):
            traceback.print_exc()
        message=str(e) if isinstance(e,ValueError) else 'Processing failed. Try a shorter landscape MP4 with one play.'
        with LOCK:
            if key in JOBS:JOBS[key].update(error=message,busy=False)
        shutil.rmtree(directory,ignore_errors=True)
    finally:
        if key not in JOBS:shutil.rmtree(directory,ignore_errors=True)

class Handler(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.0'
    def log_message(self,*a):pass
    def ok_host(self):
        port=self.server.server_port
        allowed=[f'127.0.0.1:{port}',f'localhost:{port}']
        origin=self.headers.get('Origin')
        return self.headers.get('Host') in allowed and (not origin or origin in ['http://'+host for host in allowed])
    def begin(self,code,kind,length):
        self.send_response(code)
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(length))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; base-uri 'none'")
    def reply(self,data,code=200):
        body=json.dumps(data,allow_nan=False,separators=(',',':')).encode()
        self.begin(code,'application/json',len(body))
        self.end_headers()
        if self.command!='HEAD':self.wfile.write(body)
    def file(self,path):
        if not path.is_file():return self.reply({'error':'Clip no longer available. Open the original again.'},404)
        size=path.stat().st_size
        rng=self.headers.get('Range','')
        start,end=0,size-1
        if rng:
            match=re.fullmatch(r'bytes=(\d*)-(\d*)',rng)
            if not match:return self.reply({},416)
            a,b=match.groups()
            if a:start=int(a);end=min(int(b),end) if b else end
            elif b:start=max(0,size-int(b))
            if end<start or start>=size:return self.reply({},416)
        count=end-start+1
        self.begin(206 if rng else 200,mimetypes.guess_type(path.name)[0] or 'application/octet-stream',count)
        self.send_header('Accept-Ranges','bytes')
        if rng:self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
        self.end_headers()
        if self.command=='HEAD':return
        with path.open('rb') as f:
            f.seek(start)
            while count:
                chunk=f.read(min(count,256*1024))
                if not chunk:break
                self.wfile.write(chunk)
                count-=len(chunk)
    def handle_one_request(self):
        try:super().handle_one_request()
        except (ConnectionResetError,BrokenPipeError):self.close_connection=True
    def do_HEAD(self):self.do_GET()
    def do_GET(self):
        global LAST_SEEN
        if not self.ok_host():return self.reply({},403)
        LAST_SEEN=time.monotonic()
        route=urlsplit(self.path).path
        if route=='/':route='/index.html'
        if route in ('/index.html','/app.css','/app.js','/mark.svg','/team.js','/team.css','/athlete.js','/athlete.css','/checks.js'):return self.file(WEB/route[1:])
        if route=='/api/team' or route.startswith('/api/film/'):
            try:return ROOM.serve(self,route,TMP)
            except (ValueError,FileNotFoundError):return self.reply({'error':'Check the local film library.'},404)
        if route=='/health':return self.reply({'app':'readback-v1'})
        if route=='/api/cloud':return self.reply({'origin':TEAM_ORIGIN})
        match=re.fullmatch(r'/api/([a-f0-9]{32})/(status|clip.mp4)',route)
        if not match:return self.reply({},404)
        key,kind=match.groups()
        with LOCK:
            state=JOBS.get(key)
            if not state:return self.reply({'error':'Review expired. Open the clip again.'},404)
            state['seen']=time.monotonic()
            public={k:v for k,v in state.items() if k not in ['raw','seen','busy']}
        if kind=='status':return self.reply(public)
        if not public.get('result'):return self.reply({},404)
        return self.file(TMP/key/'clip.mp4')
    def do_POST(self):
        global LAST_SEEN
        if not self.ok_host() or self.headers.get('X-Readback')!='local':return self.reply({},403)
        LAST_SEEN=time.monotonic()
        self.connection.settimeout(40)
        try:size=int(self.headers.get('Content-Length',0))
        except ValueError:return self.reply({},400)
        if size<0 or size>MAX:return self.reply({'error':'Choose a clip under 180 MB.'},413)
        route=urlsplit(self.path).path
        if route=='/api/remote':
            from sync_remote import relay, LIMIT as REMOTE_LIMIT
            if not 0<size<=REMOTE_LIMIT:return self.reply({'error':'Shorten the clip to under 12 MB per angle.'},413)
            return self.reply(*relay(self.rfile.read(size),TEAM_ORIGIN))
        if route=='/api/team':
            if not 0<size<=ROOM_LIMIT:return self.reply({'error':'Room data limit reached. Export reports and remove unused sets.'},413)
            try:
                obj=json.loads(self.rfile.read(size))
                with LOCK:result,code=ROOM.save(obj,JOBS,TMP)
                return self.reply(result,code)
            except (ValueError,KeyError,AttributeError,TypeError,OverflowError,RecursionError):
                return self.reply({'error':'Check the assignment and saved film. Reopen expired uploads.'},400)
            except OSError:return self.reply({'error':'Could not save the team room. Check permissions and disk space.'},500)
        if route=='/api/trace':
            if size>1024:return self.reply({},400)
            try:
                from trace_player import follow
                arg=json.loads(self.rfile.read(size))
                k=arg['key']
                if re.fullmatch(r'[a-f0-9]{64}',k):path=ROOM.folder/(k+'.mp4')
                elif re.fullmatch(r'[a-f0-9]{32}',k) and k in JOBS:path=TMP/k/'clip.mp4'
                else:raise ValueError()
                frame=int(arg['frame'])
                if not 0<=frame<=144:raise ValueError()
                return self.reply({'points':follow(path,frame,float(arg['x']),float(arg['y']),float(arg['height']))})
            except (KeyError,ValueError,TypeError,OverflowError):return self.reply({'error':'Select the player’s feet on an earlier frame.'},400)
        if route in ('/api/clip','/api/camera','/api/sample/clip','/api/sample/camera'):
            if not size:return self.reply({'error':'This file is empty.'},400)
            cleanup()
            with LOCK:
                if sum(1 for s in JOBS.values() if s.get('busy'))>=3:
                    return self.reply({'error':'Three plays are already queued. Try again shortly.'},429)
                if len(JOBS)>=8:
                    purge(min((k for k,v in JOBS.items() if not v.get('busy')),key=lambda k:JOBS[k]['seen']))
                key=secrets.token_hex(16)
                JOBS[key]=dict(progress=0,stage='Waiting for the engine',seen=time.monotonic(),busy=True)
            folder=TMP/key
            try:
                folder.mkdir()
                with (folder/'upload').open('wb') as f:
                    while size>0:
                        b=self.rfile.read(min(size,256*1024))
                        if not b:raise OSError()
                        f.write(b)
                        size-=len(b)
            except OSError:
                purge(key)
                shutil.rmtree(folder,ignore_errors=True)
                return self.reply({'error':'Could not save this clip locally. Check available disk space.'},400)
            EXEC.submit(process,key,route.endswith('/camera'),route.startswith('/api/sample/'))
            return self.reply({'id':key},202)
        match=re.fullmatch(r'/api/([a-f0-9]{32})/(adjust|delete)',route)
        if not match or size>2048:return self.reply({},404)
        key,action=match.groups()
        if action=='delete':
            purge(key)
            return self.reply({'ok':True})
        with LOCK:
            state=JOBS.get(key)
            if not state or 'raw' not in state:return self.reply({'error':'Open the film again to reanalyze it.'},404)
            state['seen']=time.monotonic()
            raw=state['raw']
        try:
            from football import analyze
            obj=json.loads(self.rfile.read(size))
            assert isinstance(obj,dict) and set(obj).issubset({'snap','post','direction','origin'})
            if 'direction' in obj:assert obj['direction'] in (-1,1)
            for k in ('snap','post'):
                if k in obj:assert type(obj[k])==int and 0<=obj[k]<len(raw['tables'])
            if 'origin' in obj:
                assert len(obj['origin'])==2 and all(isinstance(i,(int,float)) and abs(i)<10000 for i in obj['origin'])
            result=analyze(raw,obj)
        except (ValueError,TypeError,AssertionError):
            return self.reply({'error':'Check the snap and post-snap times.'},400)
        with LOCK:state.update(result=result)
        return self.reply(result)

def main():
    global ROOM, TEAM_ORIGIN
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=8765,type=int)
    parser.add_argument('--headless',action='store_true')
    parser.add_argument('--data-dir',type=Path)
    args=parser.parse_args()
    default_dir=(Path.home()/'Library'/'Application Support'/'Readback' if sys.platform=='darwin' else BASE/'local-data')
    ROOM=Library(args.data_dir or default_dir)
    TEAM_ORIGIN=load_team_origin(ROOM.folder)
    try:server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
    except OSError:server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    addr='http://127.0.0.1:'+str(server.server_port)+'/'
    print('Readback is ready at '+addr,flush=True)
    print('Leave this window open while using Readback. Press Control-C to stop.',flush=True)
    if not args.headless:webbrowser.open(addr)
    server.timeout=2
    signal.signal(signal.SIGTERM,lambda *args: CLOSING.set())
    try:
        while not CLOSING.is_set():
            server.handle_request()
            cleanup()
            if not args.headless and time.monotonic()-LAST_SEEN>3*3600:break
    except KeyboardInterrupt:pass
    finally:
        CLOSING.set()
        server.server_close()
        EXEC.shutdown(wait=True,cancel_futures=True)
        shutil.rmtree(TMP,ignore_errors=True)

if __name__=='__main__':main()
