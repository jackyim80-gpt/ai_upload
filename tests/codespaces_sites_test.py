"""Exercise real launcher processes and HTTP routes without external Credly requests."""
import importlib.util
import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'scripts/codespaces_sites.py'
spec = importlib.util.spec_from_file_location('seven_sites', SCRIPT)
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)
HTTP = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def free_base():
    for base in range(4100, 4900, 10):
        sockets = []
        try:
            for port in range(base, base + 8):
                s = socket.socket(); sockets.append(s); s.bind(('0.0.0.0', port))
            return base
        except OSError:
            pass
        finally:
            for s in sockets: s.close()
    raise RuntimeError('No eight-port range available for test')


class UnitTests(unittest.TestCase):
    def test_forwarded_url_and_local_fallback(self):
        self.assertEqual(launcher.external_url(3007, {}), 'http://localhost:3007')
        self.assertEqual(launcher.external_url(3007, {'CODESPACE_NAME': 'sample-abc'}), 'https://sample-abc-3007.app.github.dev')
        self.assertEqual(launcher.external_url(3007, {'CODESPACE_NAME': 'sample', 'GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN': 'example.test'}), 'https://sample-3007.example.test')
        self.assertEqual(launcher.external_url(3007, {'CODESPACE_NAME': '<invalid>'}), 'http://localhost:3007')

    def test_stale_pid_does_not_stop_unrelated_process(self):
        with tempfile.TemporaryDirectory() as folder:
            state = Path(folder) / 'state.json'
            state.write_text(json.dumps({'pid': os.getpid(), 'identity': 'not-the-current-start-time'}))
            with mock.patch.object(launcher, 'STATE', state), mock.patch.object(launcher.os, 'kill') as kill:
                self.assertIsNone(launcher.read_state())
                self.assertEqual(launcher.stop(), 0)
                kill.assert_not_called()

    def test_port_mapping_and_hub_links(self):
        self.assertEqual([row[3] for row in launcher.APPS], list(range(1, 8)))
        apps = [dict(name=name, path=path, port=3000+offset, url=f'http://localhost:{3000+offset}') for _, name, path, offset in launcher.APPS]
        hub = launcher.page(apps).decode()
        self.assertEqual(hub.count('class="card"'), 7)
        self.assertIn('window.open', hub)
        self.assertIn('팝업', hub)


class IntegrationTests(unittest.TestCase):
    def test_start_routes_duplicate_start_and_stop(self):
        self.assertIsNone(launcher.read_state(), 'Stop your existing launcher before running this integration suite.')
        base = free_base()
        env = os.environ.copy(); env.pop('CODESPACE_NAME', None)
        with tempfile.TemporaryFile(mode='w+') as log:
            proc = subprocess.Popen([sys.executable, str(SCRIPT), '--base-port', str(base)], cwd=ROOT.parent, stdout=log, stderr=subprocess.STDOUT, env=env)
            try:
                deadline = time.monotonic()+40
                while time.monotonic()<deadline:
                    if proc.poll() is not None:
                        log.seek(0); self.fail(log.read())
                    state = launcher.read_state()
                    if state and state['pid']==proc.pid: break
                    time.sleep(.1)
                else: self.fail('Startup timed out')
                self.assertEqual(len(state['apps']), 7)
                for app in state['apps']:
                    with HTTP.open(f'http://127.0.0.1:{app["port"]}/', timeout=3) as response:
                        body = response.read().decode()
                        self.assertEqual(response.status, 200)
                        self.assertIn('<', body)
                with HTTP.open(f'http://127.0.0.1:{base}/', timeout=3) as response:
                    self.assertEqual(response.read().decode().count('class="card"'), 7)
                # Confirm static root-relative downloads and the Node backend route both work.
                with HTTP.open(f'http://127.0.0.1:{base+7}/downloads/payroll-package.zip') as response:
                    self.assertEqual(response.read(2), b'PK')
                request = urllib.request.Request(f'http://127.0.0.1:{base+4}/api/credly', data=b'{"profile":"","page":1}', headers={'Content-Type':'application/json'})
                with self.assertRaises(urllib.error.HTTPError) as invalid:
                    HTTP.open(request)
                self.assertEqual(invalid.exception.code, 400)
                for command in ['status', 'start']:
                    check = subprocess.run([sys.executable, str(SCRIPT), command, '--base-port', str(base)], cwd='/', capture_output=True, text=True, timeout=15)
                    self.assertEqual(check.returncode, 0, check.stdout+check.stderr)
                check = subprocess.run([sys.executable, str(SCRIPT), 'stop'], capture_output=True, text=True, timeout=15)
                self.assertEqual(check.returncode, 0, check.stdout+check.stderr)
                proc.wait(timeout=10)
                self.assertEqual(proc.returncode, 0)
                self.assertIsNone(launcher.read_state())
                for port in range(base, base+8): self.assertFalse(launcher.healthy(port), f'Listener leaked on {port}')
            finally:
                if proc.poll() is None:
                    proc.send_signal(signal.SIGTERM)
                    try: proc.wait(timeout=10)
                    except subprocess.TimeoutExpired: proc.kill(); proc.wait()

    def test_child_failure_cleans_up_started_servers(self):
        self.assertIsNone(launcher.read_state())
        base = free_base()
        with tempfile.TemporaryDirectory() as folder:
            fake = Path(folder) / 'npm'
            fake.write_text('#!/bin/sh\nexit 23\n'); fake.chmod(0o755)
            env = os.environ.copy(); env['PATH'] = folder + os.pathsep + env['PATH']
            check = subprocess.run([sys.executable, str(SCRIPT), '--base-port', str(base)], env=env, capture_output=True, text=True, timeout=15)
            self.assertNotEqual(check.returncode, 0)
            self.assertIn('시작 실패', check.stderr)
            self.assertIsNone(launcher.read_state())
            for port in range(base, base+8): self.assertFalse(launcher.healthy(port), f'Listener leaked on {port}')

    def test_busy_port_is_preserved_and_start_rolls_back(self):
        self.assertIsNone(launcher.read_state())
        base = free_base()
        with socket.socket() as busy:
            busy.bind(('0.0.0.0', base+3)); busy.listen()
            check = subprocess.run([sys.executable, str(SCRIPT), '--base-port', str(base)], capture_output=True, text=True, timeout=15)
            self.assertNotEqual(check.returncode, 0)
            self.assertIn(str(base+3), check.stderr)
            self.assertIsNone(launcher.read_state())
            # The unrelated listener remains owned by this test.
            self.assertEqual(busy.getsockname()[1], base+3)


if __name__ == '__main__':
    unittest.main(verbosity=2)
