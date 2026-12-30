"""Deterministic geometry tests, independent of team footage."""
import json
import unittest
import numpy as np
from football import analyze
from vision import project

def play(spin=0,mirror=False):
    # Observations only, two wide receivers, matching corners, deep defenders.
    spots=[(564,350),(560,291),(561,408),(561,247),(560,451),(440,350),
           (562,110),(544,605),(541,187),(520,534),
           (623,334),(632,272),(625,403),(687,422),(685,304),
           (809,110),(822,605),(884,242),(884,452)]
    observations=[]
    for k in range(34):
        steps=max(0,k-10)
        people=[]
        for j,(x,y) in enumerate(spots):
            if j in (6,7,8,9):
                x+=min(steps,16)*19
                if steps>9:y+=(steps-9)*(4 if j%2==0 else -4)
            if j in (15,16):x+=steps*16
            if j in (17,18):
                if j==18 and spin==1:x-=min(steps,11)*17
                elif j==18 and spin==-1:x-=max(0,11-steps)*17
                else:x+=steps*5
            if j<=4:x-=min(steps,3)*6
            if 10<=j<=14:x-=min(steps,6)*5
            if mirror:x=1280-x
            people.append([x,y,30,62,.88,*([40,66,180] if j<10 else [193,196,200])])
        observations.append(dict(field=np.eye(3).tolist(),people=people))
    return dict(tables=observations,lines=True,w=1280,h=720,rate=8,duration=34/8,cameraMisses=0)

class ReadTests(unittest.TestCase):
    def test_no_football(self):
        sample=play()
        for frame in sample['tables']:frame['people']=[]
        res=analyze(sample)
        self.assertIsNone(res['preShell']['count'])
        self.assertIsNone(res['postShell']['count'])
        self.assertEqual(res['routes'],[])
        self.assertFalse(res['reliable'])
        json.dumps(res,allow_nan=False)
    def test_spins_and_releases(self):
        for spin,counts in ((0,[2,2]),(1,[2,1]),(-1,[1,2])):
            for mirror in (False,True):
                with self.subTest(spin=spin,mirror=mirror):
                    res=analyze(play(spin,mirror))
                    self.assertLessEqual(abs(res['snap']-10),2)
                    self.assertEqual(res['direction'],-1 if mirror else 1)
                    self.assertEqual([res[k]['count'] for k in ('preShell','postShell')],counts)
                    self.assertEqual(set(res['routes']),{7,8,9,10})
                    json.dumps(res,allow_nan=False)
    def test_controls(self):
        res=analyze(play(),dict(snap=10,post=24,direction=1,origin=[590,356]))
        self.assertEqual((res['snap'],res['post'],res['origin']),(10,24,[590,356]))
    def test_missing_evidence(self):
        res=analyze(play(),dict(snap=0,post=2))
        self.assertIsNone(res['preShell']['count'])
        self.assertIsNone(res['postShell']['count'])
    def test_projective_roundtrip(self):
        M=np.array([[1,0.18,50],[0,1,20],[0,.0004,1]])
        xy=[[200,542],[35,409],[753,431]]
        np.testing.assert_allclose(project(np.linalg.inv(M),project(M,xy)),xy)
    def test_ui_has_unique_ids(self):
        from pathlib import Path
        import re
        text=(Path(__file__).parent/'web'/'index.html').read_text()
        ids=re.findall(r'\sid="([^"]+)"',text)
        self.assertEqual(len(ids),len(set(ids)))

if __name__=='__main__':unittest.main()
