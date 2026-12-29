"""Create a runtime-only colleague handoff from the verified release, without personal artifacts."""
from datetime import date
import hashlib
import html
import io
import json
from pathlib import Path, PurePosixPath
import re
import tarfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
STAMP = date.today().strftime("%Y%m%d")
BASE = f"dsh-earnings-tracking-{VERSION}-windows-x64"
SOURCE = ROOT / ".artifacts" / f"dsh-plugin-earnings-tracking-{VERSION}.tgz"
TARGET = ROOT / "release" / f"{BASE}-{STAMP}"
ALLOWED = ("package/src/core/", "package/src/application/", "package/src/adapters/", "package/dist/", "package/contracts/", "package/skills/", "package/node_modules/")
EXACT = {"package/package.json", "package/cordis.patch.yml"}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def render(markdown):
    # Deliberately small renderer for this static guide; text is always escaped.
    out, code, table, listing = [], None, False, False
    def inline(text):
        escaped = html.escape(text)
        escaped = re.sub(r"`([^`]+)`", r"<code>\1</code>", escaped)
        return re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", escaped)
    for line in markdown.splitlines():
        if line.startswith("```"):
            if code is None:
                code=[]
            else:
                out.append('<pre><code>'+html.escape('\n'.join(code))+'</code></pre>'); code=None
            continue
        if code is not None:
            code.append(line); continue
        if listing and not line.startswith('- '): out.append('</ul>'); listing=False
        if table and not line.startswith('|'): out.append('</tbody></table></div>'); table=False
        if not line: continue
        if line.startswith('|'):
            cells=[c.strip() for c in line.strip('|').split('|')]
            if all(re.fullmatch(r'[-: ]+',c) for c in cells): continue
            if not table:
                out.append('<div class="table"><table><thead><tr>'+''.join('<th>'+inline(c)+'</th>' for c in cells)+'</tr></thead><tbody>'); table=True
            else: out.append('<tr>'+''.join('<td>'+inline(c)+'</td>' for c in cells)+'</tr>')
        elif line.startswith('#'):
            n=len(line)-len(line.lstrip('#')); out.append(f'<h{n}>'+inline(line[n:].strip())+f'</h{n}>')
        elif line.startswith('- '):
            if not listing: out.append('<ul>'); listing=True
            out.append('<li>'+inline(line[2:])+'</li>')
        else: out.append('<p>'+inline(line)+'</p>')
    if listing: out.append('</ul>')
    if table: out.append('</tbody></table></div>')
    return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DSH 财报研究 · 安装与使用</title><style>body{margin:0;background:#f5f6fa;color:#242936;font:16px/1.8 "Microsoft YaHei",system-ui,sans-serif}main{max-width:900px;margin:36px auto;padding:40px 48px;background:#fff;border-radius:16px;box-shadow:0 4px 24px #20305008}h1{font-size:30px;margin:0 0 10px}h2{font-size:21px;margin:32px 0 12px;color:#454da4}p,li{margin:10px 0}code{background:#f0f2f8;border-radius:4px;padding:2px 5px;font-size:.88em}pre{padding:20px;background:#202536;color:#f0f4ff;overflow:auto;border-radius:10px;line-height:1.7}pre code{background:none;padding:0}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:12px;text-align:left;border-bottom:1px solid #e7eaf2;vertical-align:top}th{background:#f0f2f8}td:first-child{width:110px;font-weight:600}.table{overflow:auto}@media(max-width:700px){main{margin:0;padding:24px 18px;border-radius:0}h1{font-size:25px}}@media print{body{background:white}main{margin:0;padding:0;box-shadow:none}pre{white-space:pre-wrap;word-break:break-all}}</style><main>'+''.join(out)+'</main></html>'

def main():
    source_sha=sha(SOURCE.read_bytes())
    TARGET.mkdir(parents=True,exist_ok=True)
    guide=(ROOT/'docs/quick-start.md').read_text(encoding='utf-8')
    package=TARGET/SOURCE.name
    kept=[]
    with tarfile.open(SOURCE,'r:gz') as original, tarfile.open(package,'w:gz',compresslevel=9) as result:
        for member in original.getmembers():
            if not member.isfile():
                assert not member.issym() and not member.islnk(), 'Unexpected link'
                continue
            path=PurePosixPath(member.name)
            assert not path.is_absolute() and '..' not in path.parts
            if member.name not in EXACT and not member.name.startswith(ALLOWED): continue
            data=original.extractfile(member).read()
            if member.name.startswith(('package/src/','package/dist/','package/contracts/','package/skills/')):
                current=ROOT/str(path.relative_to('package'))
                assert data==current.read_bytes(), f'Current file differs from verified release: {current}'
            info=tarfile.TarInfo(member.name);info.size=len(data);info.mode=member.mode;info.mtime=1793750400
            result.addfile(info,io.BytesIO(data));kept.append(member.name)
        data=guide.encode('utf-8');info=tarfile.TarInfo('package/README.md');info.size=len(data);info.mode=0o644;info.mtime=1793750400
        result.addfile(info,io.BytesIO(data));kept.append(info.name)
    (TARGET/'使用说明.md').write_text(guide,encoding='utf-8-sig')
    (TARGET/'使用说明.html').write_text(render(guide),encoding='utf-8')
    expected={SOURCE.name,'使用说明.md','使用说明.html'}
    for template in sorted((ROOT/'skills').glob('*/SKILL.md')):
        name=f'技能模板/{template.parent.name}/SKILL.md'
        dest=TARGET/name;dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(template.read_bytes());expected.add(name)
    sums=[]
    for name in sorted(expected): sums.append(sha((TARGET/name).read_bytes())+'  '+name)
    (TARGET/'SHA256SUMS.txt').write_text('\n'.join(sums)+'\n',encoding='utf-8')
    archive=TARGET.with_name(TARGET.name+'.zip')
    with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for name in sorted(expected|{'SHA256SUMS.txt'}):z.write(TARGET/name,f'{TARGET.name}/{name}')
    audit={'version':VERSION,'platform':'win32-x64','hostVersion':json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['engines']['dsh'],'sourceSha256':source_sha,'packageSha256':sha(package.read_bytes()),'zipSha256':sha(archive.read_bytes()),'packageFiles':len(kept),'files':sorted(expected|{'SHA256SUMS.txt'}),'archive':str(archive),'package':str(package),'bytes':archive.stat().st_size,'runtimeMatchesVerifiedRelease':True,'containsPersonalArtifacts':False}
    (ROOT/'.artifacts/distribution-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(audit,ensure_ascii=False,indent=2))

if __name__=='__main__':main()
