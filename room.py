"""A coach-controlled local library. Only normalized silent film is retained.

The revision check prevents two open tabs from replacing each other's work.
Save media first and remove abandoned files after the manifest commits.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import threading

import imageio_ffmpeg

KEY = r'[a-f0-9]{32}'
DIGEST = r'[a-f0-9]{64}'
LIMIT = 20 * 1024 * 1024


def fingerprint(path):
    with path.open('rb') as src:
        return hashlib.file_digest(src, 'sha256').hexdigest()


def write_atomic(path, value):
    temporary = path.with_name('.' + secrets.token_hex(12))
    try:
        with temporary.open('x', encoding='utf-8') as out:
            json.dump(value, out, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
            out.flush()
            os.fsync(out.fileno())
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


class Library:
    def __init__(self, folder):
        self.folder = folder
        self.manifest = folder / 'room.json'
        self.guard = threading.RLock()
        self.encoder = threading.BoundedSemaphore(2)

    def read(self):
        if not self.manifest.exists():
            return {'rev': 0, 'installs': [], 'plays': [], 'sets': [], 'roster': []}
        return json.loads(self.manifest.read_text(encoding='utf-8'))

    def save(self, obj, jobs, tmp):
        if not isinstance(obj, dict) or not isinstance(obj.get('data'), dict):
            raise ValueError('Invalid room state.')
        data = obj['data']
        if not all(isinstance(data.get(k), list) for k in ('installs','plays','sets','roster')):
            raise ValueError('Incomplete room state.')
        if type(data.get('rev')) is not int:
            raise ValueError('Invalid workspace revision.')
        wanted = set()
        for p in data['plays']:
            if not isinstance(p, dict) or not p.get('id'):
                raise ValueError('Missing play ID.')
            if p.get('board') is not None:
                continue
            for k in ([p['a'], p['b']] if p.get('b') else [p['a']]):
                if not isinstance(k,str) or not re.fullmatch(DIGEST, k):
                    raise ValueError('Invalid film reference.')
                wanted.add(k)
        ids = {p['id'] for p in data['plays']}
        for s in data['sets']:
            if not s.get('items') or any(item['play'] not in ids for item in s['items']):
                raise ValueError('Remove the assignment before deleting a play in use.')
        self.folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        with self.guard, (self.folder / 'write.lock').open('a') as lock:
            if os.name=='nt':
                import msvcrt
                lock.seek(0)
                msvcrt.locking(lock.fileno(),msvcrt.LK_LOCK,1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX)
            if self.read()['rev'] != data['rev']:
                return {'error':'This room changed in another window. Reopen Team room before saving.'}, 409
            for k in wanted:
                film = self.folder / (k+'.mp4')
                meta = self.folder / (k+'.json')
                if film.exists() and meta.exists():
                    primary = next((job['result'] for job in jobs.values() if job.get('asset')==k and job.get('result',{}).get('transforms')), None)
                    if primary and 'transforms' not in json.loads(meta.read_text(encoding='utf-8')):
                        write_atomic(meta,primary)
                    continue
                source = next((i for i, job in jobs.items() if job.get('asset') == k and job.get('result')), None)
                if not source:
                    raise ValueError('Temporary clip expired. Open the film again.')
                stage = self.folder / ('.'+k+'.tmp')
                try:
                    shutil.copyfile(tmp/source/'clip.mp4', stage)
                    stage.replace(film)
                finally:
                    stage.unlink(missing_ok=True)
                write_atomic(meta, jobs[source]['result'])
            data['rev'] += 1
            write_atomic(self.manifest, data)
            for file in self.folder.iterdir():
                if re.fullmatch(DIGEST+r'\.(mp4|json)', file.name) and file.stem not in wanted:
                    try:
                        file.unlink()
                    except OSError:
                        pass
            return {'rev': data['rev']}, 200

    def serve(self, handler, route, temp):
        if route == '/api/team':
            return handler.reply(self.read())
        match = re.fullmatch(r'/api/film/('+DIGEST+r')/(clip.mp4|analysis|cut/(\d{1,3}).mp4)',route)
        if not match:
            return handler.reply({},404)
        key, action, number = match.groups()
        film = self.folder/(key+'.mp4')
        if action=='analysis':
            return handler.file(self.folder/(key+'.json'))
        if action=='clip.mp4':
            return handler.file(film)
        last = int(number)
        if not film.exists() or last > 432:
            return handler.reply({'error':'Missing film or invalid cutoff.'},404)
        # The athlete package never contains frames after the shared decision.
        import tempfile
        with self.encoder, tempfile.TemporaryDirectory(dir=temp) as path:
            out = Path(path)/'until.mp4'
            args = [imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-nostdin',
                    '-i',str(film),'-map','0:v:0','-an','-map_metadata','-1',
                    '-frames:v', str(last+1),'-c:v','libx264','-preset','veryfast',
                    '-threads','3','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(out)]
            try:
                subprocess.run(args,check=True,timeout=75)
            except subprocess.SubprocessError:
                return handler.reply({'error':'Could not isolate the decision frames.'},422)
            return handler.file(out)
