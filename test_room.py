"""Local persistence and media lifecycle. Run with python test_room.py."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from room import Library, fingerprint
from football import analyze
from test_reads import play


class LocalRoomTests(unittest.TestCase):
    def test_cut_frame(self):
        p=analyze(play(1))
        self.assertEqual(len(p['depthSeries']),len(p['transforms']))
        self.assertEqual(p['depthSeries'][p['post']],p['postShell'])
        self.assertTrue(all('seen' in t for t in p['tracks']))

    def test_persistence_revision_and_removal(self):
        with TemporaryDirectory() as tmp:
            path=Path(tmp)
            room=Library(path/'db')
            doc=room.read()
            source=path/'source'
            source.mkdir()
            (source/'clip.mp4').write_bytes(b'normalized test placeholder')
            key=fingerprint(source/'clip.mp4')
            doc['plays']=[{'id':'primary','a':key}]
            jobs={'source':{'result':{'duration':2},'asset':key}}
            _,status=room.save({'data':doc},jobs,path)
            self.assertEqual(status,200)
            self.assertEqual(room.read()['rev'],1)
            self.assertTrue((path/'db'/(key+'.mp4')).is_file())
            second=Library(path/'db')
            old=second.read()
            room.save({'data':room.read()}, {},path)
            self.assertEqual(second.save({'data':old},{},path)[1],409)
            data=room.read()
            data['plays']=[]
            data['sets']=[{'items':[{'play':'primary'}]}]
            with self.assertRaises(ValueError):room.save({'data':data},{},path)
            data['sets']=[]
            room.save({'data':data},{},path)
            self.assertFalse((path/'db'/(key+'.mp4')).exists())
            self.assertFalse((path/'db'/(key+'.json')).exists())

    def test_invalid_references(self):
        with TemporaryDirectory() as tmp:
            room=Library(Path(tmp))
            for ref in ['bad', '0'*64]:
                doc=room.read()
                doc['plays']=[{'id':1,'a':ref}]
                with self.assertRaises(ValueError):
                    room.save({'data':doc},{},Path(tmp))
                self.assertEqual(room.read()['rev'],0)


if __name__=='__main__':
    unittest.main()
