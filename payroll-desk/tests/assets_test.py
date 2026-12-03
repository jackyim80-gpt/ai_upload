"""Validate distributed files without third-party dependencies."""
from pathlib import Path
from zipfile import ZipFile
from html.parser import HTMLParser
import json
import unittest

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'

class Parser(HTMLParser):
    def __init__(self):
        super().__init__(); self.links = []; self.external_assets = []; self.seed = []; self.in_seed = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'a' and 'href' in a: self.links.append(a['href'])
        if tag in ('script', 'link'):
            url = a.get('src', a.get('href', ''))
            if url.startswith(('http:', 'https:', '//')): self.external_assets.append(url)
        if tag == 'script' and a.get('id') == 'seed': self.in_seed = True
    def handle_endtag(self, tag):
        if tag == 'script': self.in_seed = False
    def handle_data(self, data):
        if self.in_seed: self.seed.append(data)

class AssetsTests(unittest.TestCase):
    def test_web_links_and_clean_initial_data(self):
        for path in [DIST / 'index.html', DIST / 'guide.html']:
            parser = Parser(); parser.feed(path.read_text(encoding='utf-8'))
            for link in parser.links:
                if link.startswith('/'):
                    target = DIST / ('index.html' if link == '/' else link.lstrip('/'))
                    self.assertTrue(target.is_file(), str(target))
            self.assertEqual(parser.external_assets, [])
        for path in [DIST / 'index.html', DIST / 'downloads/payroll-offline.html']:
            parser = Parser(); parser.feed(path.read_text(encoding='utf-8'))
            self.assertIsNone(json.loads(''.join(parser.seed)))
            self.assertEqual(parser.external_assets, [])
            self.assertIn("connect-src 'none'", path.read_text(encoding='utf-8'))

    def test_package_integrity_and_matching_downloads(self):
        with ZipFile(DIST / 'downloads/payroll-package.zip') as package:
            self.assertIsNone(package.testzip())
            self.assertEqual(len(package.namelist()), 5)
            self.assertEqual(package.read('월급계산_포터블.html'), (DIST / 'downloads/payroll-offline.html').read_bytes())
            self.assertEqual(package.read('일급계산_시급설정_수정본.xlsx'), (DIST / 'downloads/payroll-workbook.xlsx').read_bytes())
            for name in package.namelist():
                self.assertNotIn('..', Path(name).parts)
                self.assertFalse(name.startswith('/'))

    def test_workbook_has_no_external_links_or_macros(self):
        with ZipFile(DIST / 'downloads/payroll-workbook.xlsx') as workbook:
            self.assertIsNone(workbook.testzip())
            self.assertFalse(any('externalLinks/' in name or 'vbaProject' in name for name in workbook.namelist()))
            for name in workbook.namelist():
                if name.endswith('.rels'):
                    self.assertNotIn('TargetMode="External"', workbook.read(name).decode('utf-8'))

if __name__ == '__main__':
    unittest.main(verbosity=2)
