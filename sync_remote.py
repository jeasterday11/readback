"""Relay explicitly paired assignments to the team room configured on this Mac."""
import json
import os
import re
import subprocess
import sys
import urllib.request
import urllib.error

LIMIT = 16_500_000


def load_team_origin(folder):
    path = folder / 'cloud-origin.txt'
    try:
        origin = path.read_text(encoding='utf-8').strip()
    except FileNotFoundError:
        return ''
    except (OSError, UnicodeError):
        print('Readback could not read cloud-origin.txt. Cloud sync is disabled.', file=sys.stderr)
        return ''
    match = re.fullmatch(r'https://([a-z0-9.-]+)(?::(\d{1,5}))?/?', origin, re.IGNORECASE | re.ASCII)
    if match:
        host, port = match.groups()
        if all(part and not part.startswith('-') and not part.endswith('-') for part in host.split('.')):
            if port is None or 0 < int(port) <= 65535:
                suffix = ':' + str(int(port)) if port and int(port) != 443 else ''
                return 'https://' + host.lower() + suffix
    print('cloud-origin.txt must contain one HTTPS origin. Cloud sync is disabled.', file=sys.stderr)
    return ''


def relay(raw, site=''):
    if not 0 < len(raw) <= LIMIT:
        return {'error': 'Shorten this clip to under 12 MB per angle.'}, 413
    try:
        data = json.loads(raw)
        if not isinstance(data, dict) or data.get('action') not in ('stage', 'clip', 'finish', 'sync'):
            return {'error': 'Unsupported sync command.'}, 400
    except (ValueError, RecursionError):
        return {'error': 'Invalid sync request.'}, 400
    base = site
    if not getattr(sys, 'frozen', False):
        # Only an unfrozen test process may use a mock server on its own machine.
        local = os.getenv('READBACK_TEST_ORIGIN', '')
        if re.fullmatch(r'http://127\.0\.0\.1:\d{2,5}', local):
            base = local
    if not base:
        return {'error': 'Cloud sync is not configured on this Mac.'}, 503
    url = base + '/api/read'
    try:
        if sys.platform == 'darwin':
            protocol = '=https' if base == site else '=http'
            proc = subprocess.run(['/usr/bin/curl', '--disable', '--proto', protocol,
                '--silent', '--max-time', '60', '--connect-timeout', '12',
                '-H', 'Content-Type: application/json', '--data-binary', '@-', url],
                input=raw, capture_output=True, check=True, timeout=65)
            result = proc.stdout
        else:
            req = urllib.request.Request(url, data=raw, headers={'Content-Type': 'application/json'})
            try:
                with urllib.request.urlopen(req, timeout=60) as stream:
                    result = stream.read(1024 * 1024)
            except urllib.error.HTTPError as e:
                result = e.read(2048)
        response = json.loads(result)
        if not isinstance(response, dict):
            raise ValueError()
        if response.get('error'):
            return {'error': str(response['error'])[:240]}, 400
        return response, 200
    except (OSError, ValueError, subprocess.SubprocessError):
        return {'error': 'Cloud unavailable. Check your connection and team room access, then retry.'}, 502
