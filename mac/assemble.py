"""Assemble the local macOS bundle from the project binaries and vendor notices."""
from pathlib import Path
import struct,shutil,sys,sysconfig,importlib.metadata as metadata
src=Path(__file__).resolve().parent
assets=Path(sys.argv[1])
engine=Path(sys.argv[2])
contents=Path(sys.argv[3])/'Contents'
res=contents/'Resources'
bin_dir=contents/'MacOS'
licenses=res/'ThirdParty'
for f in [res,bin_dir,licenses]:f.mkdir(parents=True,exist_ok=True)
shutil.copy2(src/'Info.plist',contents/'Info.plist')
shutil.copy2(assets/'ReadbackMac',bin_dir/'Readback')
shutil.copytree(engine,res/'ReadbackEngine',symlinks=True,dirs_exist_ok=True)
icons=[]
for key,size,scale in [('icp4',16,1),('icp5',32,1),('icp6',32,2),('ic07',128,1),('ic08',256,1),('ic09',512,1),('ic10',512,2),('ic11',16,2),('ic12',32,2),('ic13',128,2),('ic14',256,2)]:
    icon=assets/'Readback.iconset'/('icon_%dx%d%s.png'%(size,size,'@2x' if scale==2 else ''))
    data=icon.read_bytes()
    icons.append(key.encode()+struct.pack('>I',len(data)+8)+data)
(res/'Readback.icns').write_bytes(b'icns'+struct.pack('>I',8+sum(map(len,icons)))+b''.join(icons))
for package in ['numpy','scipy','opencv-python-headless','onnxruntime','imageio-ffmpeg','pyinstaller','protobuf','packaging','flatbuffers']:
    dist=metadata.distribution(package)
    for item in dist.files or []:
        if not any(word in str(item).lower() for word in ['license','notice','copying']):continue
        if '..' in item.parts:continue
        file=Path(dist.locate_file(item))
        if not file.is_file():continue
        dest=licenses/package/str(item)
        dest.parent.mkdir(exist_ok=True,parents=True)
        shutil.copy2(file,dest)
for folder in [Path(sys.base_prefix),Path(sysconfig.get_path('stdlib')),*Path(sys.base_prefix).parents]:
    if (folder/'LICENSE').is_file():
        shutil.copy2(folder/'LICENSE',licenses/'Python-LICENSE.txt')
        break
for doc in ['README.md','THIRD_PARTY.md']:
    if (src.parent/doc).exists():shutil.copy2(src.parent/doc,res/doc)
