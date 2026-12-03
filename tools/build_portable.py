"""Build on an online machine; the generated Windows app runs offline."""
import argparse
import hashlib
import shutil
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://www.python.org/ftp/python/3.13.9/python-3.13.9-embed-amd64.zip'
SHA256 = '91d828c2da3a029b41699e918674a0cb379c02cf20dab9c501306885f837402a'

def build(runtime_zip):
    data = runtime_zip.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError('Python runtime SHA-256 mismatch')
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / 'Hitachi_Storage_Desk'
        app = root / 'app'
        runtime = root / 'runtime'
        app.mkdir(parents=True)
        with zipfile.ZipFile(runtime_zip) as z:
            z.extractall(runtime)
        (runtime / 'python313._pth').write_text('python313.zip\n.\n../app\n', encoding='utf-8')
        shutil.copy2(ROOT / 'desktop/app.py', app / 'app.py')
        shutil.copy2(ROOT / 'desktop/Start.bat', root / 'Start.bat')
        shutil.copy2(ROOT / 'web/analyzer.js', app / 'analyzer.js')
        html = (ROOT / 'web/index.html').read_text(encoding='utf-8')
        html = html.replace('<a class="file" href="Hitachi_Storage_Desk_Windows_x64_Portable.zip" download>Windows 포터블 ↓</a>', '')
        (app / 'index.html').write_text(html, encoding='utf-8')
        shutil.copy2(ROOT / 'README.md', root / 'README.md')
        shutil.copy2(ROOT / 'THIRD_PARTY.md', root / 'THIRD_PARTY.md')
        output = ROOT / 'web/Hitachi_Storage_Desk_Windows_x64_Portable.zip'
        with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as z:
            for p in sorted(root.rglob('*')):
                if p.is_file(): z.write(p, p.relative_to(root.parent))
        return output

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--runtime-zip', type=Path, help='Use a previously downloaded official runtime archive')
    args = parser.parse_args()
    if args.runtime_zip:
        print(build(args.runtime_zip))
    else:
        with tempfile.TemporaryDirectory() as tmp:
            runtime_zip = Path(tmp) / 'python.zip'
            urllib.request.urlretrieve(URL, runtime_zip)
            print(build(runtime_zip))
