#!/usr/bin/env python3
"""Run the seven repository apps with isolated roots and a Codespaces launch page."""
import argparse
import fcntl
import html
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = ROOT / '.local' / 'seven-sites'
STATE = RUNTIME / 'state.json'
APPS = (
    ('emc', 'EMC Storage Insight', 'dist', 1),
    ('hitachi', 'Hitachi Storage Desk', 'web', 2),
    ('ib-portmap', 'IB PortMap', 'ib-portmap', 3),
    ('credly', '자격증 만료 관리', 'credly-expiry-desk', 4),
    ('nmon', 'NMON Analysis Desk', 'nmon-analysis-desk/dist', 5),
    ('san-atlas', 'SAN Atlas', 'san-atlas/dist', 6),
    ('payroll', '급여 데스크', 'payroll-desk/dist', 7),
)
# Local health checks must never pass through the environment's HTTP proxy.
HTTP = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def external_url(port, environ=None):
    env = os.environ if environ is None else environ
    name = env.get('CODESPACE_NAME', '')
    domain = env.get('GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN', 'app.github.dev')
    if name and re.fullmatch(r'[A-Za-z0-9-]+', name) and re.fullmatch(r'[A-Za-z0-9.-]+', domain):
        return f'https://{name}-{port}.{domain}'
    return f'http://localhost:{port}'


def identity(pid):
    """Linux start time distinguishes our supervisor from a reused PID."""
    try:
        text = Path(f'/proc/{pid}/stat').read_text()
        return text.rsplit(')', 1)[1].split()[19]
    except (OSError, IndexError):
        return None


def read_state():
    try:
        value = json.loads(STATE.read_text())
        pid = value['pid']
        if type(pid) is int and pid > 1 and value['identity'] and identity(pid) == value['identity']:
            return value
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return None


def healthy(port):
    try:
        with HTTP.open(f'http://127.0.0.1:{port}/', timeout=1) as response:
            return response.status == 200
    except (OSError, urllib.error.URLError):
        return False


def status():
    state = read_state()
    if not state:
        print('실행 중인 통합 실행기가 없습니다.')
        return 1
    ok = True
    for app in state['apps']:
        good = healthy(app['port'])
        print(f"{'정상' if good else '응답 없음'}  {app['name']}  {app['url']}")
        ok = ok and good
    hub_ok = healthy(state['port'])
    print(f"실행 목록: {state['url']} ({'정상' if hub_ok else '응답 없음'})")
    return 0 if ok and hub_ok else 1


def stop():
    state = read_state()
    if not state:
        print('실행 중인 통합 실행기가 없습니다. 다른 서버는 종료하지 않았습니다.')
        return 0
    # Signal only the recorded supervisor after checking Linux process identity.
    os.kill(state['pid'], signal.SIGTERM)
    for _ in range(100):
        if not read_state():
            print('통합 실행기와 이 실행기가 시작한 7개 서버를 종료했습니다.')
            return 0
        time.sleep(0.1)
    print('종료 대기 시간이 초과되었습니다. 실행 터미널과 로그를 확인하세요.', file=sys.stderr)
    return 1


def page(apps):
    cards = ''.join(
        f'<a class="card" href="{html.escape(a["url"], quote=True)}" target="_blank" rel="noopener noreferrer">'
        f'<strong>{html.escape(a["name"])}</strong><span>포트 {a["port"]} · {html.escape(a["path"])}</span>'
        '<b>화면 열기</b></a>' for a in apps)
    return ('''<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AI Upload · 7개 도구 실행 목록</title><style>
*{box-sizing:border-box}body{margin:0;background:#f2f6f8;color:#18333e;font:16px/1.7 system-ui,sans-serif}main{max-width:1100px;margin:auto;padding:48px 24px}h1{font-size:32px;margin:0 0 10px}.intro{color:#506d79}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:28px 0}.card{display:flex;flex-direction:column;gap:10px;background:white;border:1px solid #cbdce2;border-radius:12px;padding:24px;color:inherit;text-decoration:none}.card:hover,.card:focus{border-color:#087e75;outline:2px solid #087e75}.card span{font-size:14px;color:#5d7580;overflow-wrap:anywhere}.card b{color:#087e75}button{background:#087e75;color:white;border:0;border-radius:7px;padding:12px 22px;font:inherit;cursor:pointer}code{background:#e0ebef;padding:3px 6px}footer{font-size:14px;color:#506d79}</style>
<main><h1>7개 도구 실행 목록</h1><p class="intro">카드를 클릭하면 각 도구가 새 탭에서 열립니다. Codespaces의 Ports 탭에서 포트 공개 범위를 Private로 유지하세요.</p>
<button id="open-all">7개 화면을 새 탭으로 열기</button><p id="message" role="status" class="intro">브라우저가 여러 탭 열기를 차단하면 개별 카드를 사용하거나 이 페이지의 팝업을 허용하세요.</p>
<div class="grid">''' + cards + '''</div><footer>이 페이지는 개발용 실행 목록입니다. 서버 응답 성공이 모든 기능 검증 완료를 뜻하지는 않습니다.<br>상태: <code>bash scripts/codespaces-sites.sh status</code><br>전체 종료: 실행 터미널에서 Ctrl+C 또는 <code>bash scripts/codespaces-sites.sh stop</code><br>브라우저 탭을 닫아도 서버는 종료되지 않습니다. Codespace가 중지되면 접속할 수 없습니다.</footer></main>
<script>document.getElementById('open-all').onclick=()=>{document.querySelectorAll('.card').forEach(a=>window.open(a.href,'_blank','noopener,noreferrer'));document.getElementById('message').textContent='열리지 않은 화면은 각 카드를 클릭하세요. 여러 탭 열기는 브라우저 설정에 따라 제한될 수 있습니다.';};</script></html>''').encode()


def open_page(url):
    # Codespaces supplies a browser helper that opens a URL on the user's client.
    try:
        if os.environ.get('BROWSER'):
            subprocess.run([*shlex.split(os.environ['BROWSER']), url], timeout=15, check=True)
        elif shutil.which('code'):
            subprocess.run(['code', '--open-url', url], timeout=15, check=True)
        else:
            print(f'브라우저에서 다음 주소를 직접 열어 주세요: {url}')
    except (OSError, subprocess.SubprocessError):
        print(f'자동 열기를 사용할 수 없습니다. 다음 주소를 직접 열어 주세요: {url}')


def start(args):
    if not sys.platform.startswith('linux'):
        raise RuntimeError('이 실행기는 Linux/Codespaces용입니다. Windows에서는 Codespaces 또는 WSL을 사용하세요.')
    RUNTIME.mkdir(parents=True, exist_ok=True, mode=0o700)
    lock = (RUNTIME / 'launcher.lock').open('a')
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        print('이미 통합 실행기가 실행 중입니다.')
        return status()
    node = shutil.which('node')
    npm = shutil.which('npm')
    if not node or not npm:
        raise RuntimeError('Node.js 22 이상과 npm이 필요합니다. Codespaces 컨테이너를 다시 빌드하세요.')
    major = int(subprocess.check_output([node, '-p', 'process.versions.node.split(".")[0]'], text=True))
    if major < 22:
        raise RuntimeError(f'Node.js 22 이상이 필요합니다. 현재 버전: {major}')
    apps = [dict(key=key, name=name, path=path, port=args.base_port + offset,
                 url=external_url(args.base_port + offset)) for key, name, path, offset in APPS]
    for app in apps:
        entry = 'package.json' if app['key'] == 'credly' else 'index.html'
        if not (ROOT / app['path'] / entry).is_file():
            raise RuntimeError(f"실행 파일이 없습니다: {app['path']}/{entry}. 최신 main을 받아 주세요.")
    # Check all ports before launching anything; never kill a pre-existing listener.
    reserved = []
    try:
        for port in range(args.base_port, args.base_port + 8):
            s = socket.socket()
            try:
                s.bind(('0.0.0.0', port))
            except OSError:
                s.close()
                raise RuntimeError(f'포트 {port}가 사용 중입니다. 기존 서버를 확인하거나 --base-port 4000을 사용하세요.')
            reserved.append(s)
    finally:
        for s in reserved:
            s.close()
    shutdown = threading.Event()
    previous = {}
    for sig in (signal.SIGINT, signal.SIGTERM):
        previous[sig] = signal.signal(sig, lambda *_: shutdown.set())
    children, logs = [], []
    hub = None
    my_identity = identity(os.getpid())
    try:
        for app in apps:
            logfile = (RUNTIME / (app['key'] + '.log')).open('w')
            logs.append(logfile)
            cmd = ([npm, 'run', 'dev', '--', '--host', '0.0.0.0', '--port', str(app['port'])]
                   if app['key'] == 'credly' else
                   [sys.executable, '-m', 'http.server', str(app['port']), '--bind', '0.0.0.0', '--directory', '.'])
            proc = subprocess.Popen(cmd, cwd=ROOT / app['path'], stdin=subprocess.DEVNULL,
                                    stdout=logfile, stderr=subprocess.STDOUT, start_new_session=True)
            children.append((app, proc))
        deadline = time.monotonic() + 30
        pending = list(children)
        while pending and not shutdown.is_set():
            for app, proc in list(pending):
                if proc.poll() is not None:
                    raise RuntimeError(f"{app['name']} 시작 실패. 로그: {RUNTIME / (app['key'] + '.log')}")
                if healthy(app['port']):
                    pending.remove((app, proc))
            if time.monotonic() > deadline:
                raise RuntimeError('시작 시간이 초과되었습니다. .local/seven-sites의 로그를 확인하세요.')
            shutdown.wait(0.1)
        if shutdown.is_set():
            return 0
        body = page(apps)

        class Hub(BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path.split('?', 1)[0] not in ('/', '/index.html'):
                    self.send_error(404)
                    return
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Content-Length', str(len(body)))
                self.send_header('Cache-Control', 'no-store')
                self.send_header('X-Content-Type-Options', 'nosniff')
                self.end_headers()
                self.wfile.write(body)
            def log_message(self, *_):
                pass

        hub = ThreadingHTTPServer(('0.0.0.0', args.base_port), Hub)
        threading.Thread(target=hub.serve_forever, daemon=True).start()
        state = dict(pid=os.getpid(), identity=my_identity, port=args.base_port,
                     url=external_url(args.base_port), apps=apps)
        temp = STATE.with_suffix('.tmp')
        temp.write_text(json.dumps(state, ensure_ascii=False, indent=2))
        temp.chmod(0o600)
        temp.replace(STATE)
        print(f"\n실행 목록: {state['url']}\n", flush=True)
        for app in apps:
            print(f"{app['name']}: {app['url']}", flush=True)
        print('\n7개 서버가 실행 중입니다. 종료하려면 이 터미널에서 Ctrl+C를 누르세요.', flush=True)
        print(f'로그 폴더: {RUNTIME}', flush=True)
        if args.open:
            open_page(state['url'])
        while not shutdown.wait(0.5):
            for app, proc in children:
                if proc.poll() is not None:
                    raise RuntimeError(f"{app['name']} 서버가 종료됐습니다. 로그를 확인하세요.")
        return 0
    finally:
        if hub:
            hub.shutdown()
            hub.server_close()
        for _, proc in children:
            if proc.poll() is None:
                try:
                    os.killpg(proc.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
        deadline = time.monotonic() + 5
        for _, proc in children:
            try:
                proc.wait(timeout=max(0.1, deadline - time.monotonic()))
            except subprocess.TimeoutExpired:
                try:
                    os.killpg(proc.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                proc.wait()
        for logfile in logs:
            logfile.close()
        if read_state() and read_state()['identity'] == my_identity:
            STATE.unlink(missing_ok=True)
        for sig, handler in previous.items():
            signal.signal(sig, handler)
        lock.close()
        print('통합 실행기가 종료되었습니다.', flush=True)


def main():
    parser = argparse.ArgumentParser(description='Codespaces에서 7개 도구를 함께 실행합니다.')
    parser.add_argument('command', nargs='?', default='start', choices=('start', 'status', 'stop'))
    parser.add_argument('--base-port', type=int, default=3000, help='실행 목록 포트. 앱은 이 포트+1~7 (기본 3000~3007)')
    parser.add_argument('--open', action='store_true', help='실행 목록을 클라이언트 브라우저에서 열기 시도')
    args = parser.parse_args()
    if not 1024 <= args.base_port <= 65528:
        parser.error('--base-port는 1024~65528 사이여야 합니다.')
    try:
        return {'start': lambda: start(args), 'status': status, 'stop': stop}[args.command]()
    except (RuntimeError, OSError, ValueError) as e:
        print(f'오류: {e}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
