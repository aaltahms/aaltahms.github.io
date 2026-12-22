"""Validate the portfolio and package only public files for a local preview."""
from html.parser import HTMLParser
from pathlib import Path
import re
import shutil
import subprocess
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'build'
DEMO_DIRS = ['signal-forge', 'reverse-lab']
REQUIRED = {'work', 'water-leak', 'water-leak-intro', 'fpga', 'stm32', 'voiceprep',
            'signal-forge', 'reverse-lab', 'about', 'resumes', 'cpu', 'board',
            'experience', 'coursework', 'cruise', 'resolveai', 'refrigeration', 'acquisition'}


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.ids = set()
        self.links = []
        self.feed(path.read_text(encoding='utf-8'))
        self.close()

    def handle_starttag(self, tag, attrs):
        props = dict(attrs)
        if 'id' in props:
            if props['id'] in self.ids:
                raise ValueError(f"Duplicate id {props['id']} in {self.path.name}")
            self.ids.add(props['id'])
        if tag == 'img' and 'alt' not in props:
            raise ValueError(f'Missing image alt text in {self.path}')
        for key in ('href', 'src', 'poster'):
            if props.get(key):
                self.links.append(props[key])
        if props.get('property') == 'og:image':
            self.links.append(urlsplit(props['content']).path)


def require(path):
    path = path.resolve()
    if ROOT not in path.parents or not path.is_file() or OUTPUT in path.parents:
        raise ValueError(f'Missing or invalid local file: {path}')
    return path


def main():
    page = Page(ROOT / 'index.html')
    if REQUIRED - page.ids:
        raise ValueError(f'Missing public anchors: {REQUIRED - page.ids}')
    files = {page.path, ROOT / '.nojekyll'}
    for href in page.links:
        link = urlsplit(href)
        if link.scheme or link.netloc:
            continue
        if not link.path:
            if link.fragment and link.fragment not in page.ids:
                raise ValueError(f'Broken link: {href}')
            continue
        target = ROOT / unquote(link.path).lstrip('/')
        files.add(require(target / 'index.html' if target.is_dir() else target))
    for path in list(files):
        if path.suffix == '.css':
            for item in re.findall(r'url\(([^)]+)\)', path.read_text()):
                files.add(require(path.parent / item.strip(' \x27"')))
    files.update((ROOT / 'fonts').glob('*-LICENSE.txt'))
    # Keep the demos' dynamic imports and fixture data, excluding untracked files.
    tracked = subprocess.check_output(['git', 'ls-files', '-z', '--', *DEMO_DIRS], cwd=ROOT)
    files.update(require(ROOT / name) for name in tracked.decode().split('\0') if name)
    for pdf in ROOT.glob('*-resume.pdf'):
        if pdf in files and not pdf.read_bytes().startswith(b'%PDF-'):
            raise ValueError(f'Corrupt PDF: {pdf}')
    if OUTPUT.is_symlink():
        raise ValueError('Refusing to replace a symlink')
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    for path in sorted(files):
        dest = OUTPUT / path.relative_to(ROOT)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, dest)
    print(f'Built {len(files)} files in build/. Checked {len(page.ids)} IDs and {len(page.links)} references.')


if __name__ == '__main__':
    main()
