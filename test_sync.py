"""Relay tests without external internet or credentials."""
import json
import subprocess
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import sync_remote as sync


class RelayTests(unittest.TestCase):
    def test_local_configuration(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            self.assertEqual(sync.load_team_origin(folder), '')
            (folder/'cloud-origin.txt').write_text('https://team.example.test:443/\n')
            self.assertEqual(sync.load_team_origin(folder), 'https://team.example.test')
            (folder/'cloud-origin.txt').write_text('https://team.example.test/private')
            self.assertEqual(sync.load_team_origin(folder), '')

    @patch.dict(sync.os.environ, {'READBACK_TEST_ORIGIN': ''})
    def test_unconfigured_relay_is_local_only(self):
        self.assertEqual(sync.relay(b'{"action":"sync"}')[1], 503)

    def test_constraints(self):
        for body in [b'{}',b'[]',b'bad',b'{"action":"list"}',b'{"action":"invite"}']:
            self.assertEqual(sync.relay(body)[1],400)
        self.assertEqual(sync.relay(b'')[1],413)

    @patch.object(sync.sys,'platform','darwin')
    @patch.object(sync.sys,'frozen',True,create=True)
    @patch.dict(sync.os.environ,{'READBACK_TEST_ORIGIN':'http://127.0.0.1:1234'})
    @patch.object(sync.subprocess,'run')
    def test_only_to_fixed_service(self, run):
        request=json.dumps(dict(action='sync',mac='test-secret',url='https://example.invalid')).encode()
        run.return_value.stdout=b'{"active":1}'
        site='https://team.example.test'
        self.assertEqual(sync.relay(request,site),({'active':1},200))
        args=run.call_args.args[0]
        self.assertEqual(args[-1],site+'/api/read')
        self.assertNotIn('test-secret',str(args))
        self.assertEqual(run.call_args.kwargs['input'],request)
        self.assertIn('=https',args)
        self.assertNotIn('--location',args)

    @patch.object(sync.sys,'platform','darwin')
    @patch.object(sync.subprocess,'run')
    def test_error_redaction(self, run):
        request=b'{"action":"sync"}'
        run.return_value.stdout=b'{"error":"This set is disconnected."}'
        site='https://team.example.test'
        self.assertEqual(sync.relay(request,site)[1],400)
        run.return_value.stdout=b'<html>Access required</html>'
        self.assertEqual(sync.relay(request,site)[1],502)
        run.side_effect=subprocess.TimeoutExpired(['curl'],60)
        self.assertEqual(sync.relay(request,site)[1],502)


if __name__=='__main__':
    unittest.main()
