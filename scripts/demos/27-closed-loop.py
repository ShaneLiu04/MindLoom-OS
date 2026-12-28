"""Closed-loop ledger: one intent process, multiple runtimes, revocation cascade."""
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import os
import shutil
import subprocess
import sys
from playwright.sync_api import sync_playwright, expect
from recording import Recording

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / 'docs/demos/27-closed-loop.gif'
CHECK = '--check' in sys.argv
SERVER = """
import {createAppServer} from './agentic-os/server/index.js';
const app=createAppServer({system:true,isolated:true,desktop:true,craft:false,
  workspaceDir:process.argv[1],dataDir:process.argv[2],llmOptions:{offline:true}});
app.server.listen(0,'127.0.0.1',async()=>{
  await app.space.scanning;
  console.log(app.server.address().port);
});
process.stdin.once('data',()=>{app.server.close(()=>app.kernel.db.close());app.server.closeAllConnections();});
"""

@contextmanager
def service(root):
    env = {k: v for k, v in os.environ.items()
           if not k.startswith(('AGENTICOS_', 'AUTOS_', 'OPENAI_', 'OLLAMA_'))}
    child = subprocess.Popen(['node', '--input-type=module', '-e', SERVER,
                              str(root / 'sources'), str(root / 'db')],
                             cwd=ROOT, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    try:
        yield f'http://127.0.0.1:{int(child.stdout.readline())}'
    finally:
        if child.poll() is None:
            child.stdin.write('close\n')
            child.stdin.flush()
            try:
                child.wait(timeout=8)
            except subprocess.TimeoutExpired:
                child.terminate()
                child.wait(timeout=5)

SEED = """async (manifest)=>{
  const csrf=document.cookie.split(/;\\s*/).find(c=>c.startsWith('autos_system_csrf='))?.split('=')[1]||'';
  const call=async(route,body)=>{
    const res=await fetch('/api/'+route,{method:body?'POST':'GET',cache:'no-store',
      headers:body?{'content-type':'application/json','x-matrix-csrf':csrf}:{},
      ...(body?{body:JSON.stringify(body)}:{})});
    const data=await res.json();
    if(!res.ok) throw Error(route+': '+data.error);
    return data;
  };
  const s1=await call('extensions',{action:'install',manifest,confirm:true});
  const entry=s1.extensions.find(e=>e.id===manifest.id);
  const source=s1.sources.find(s=>s.name==='检索质量.csv');
  await call('extensions',{action:'grant',id:entry.id,revision:entry.revision,source:source.id,hash:source.hash,confirm:true});
  const s2=await call('extensions');
  const current=s2.extensions.find(e=>e.id===manifest.id);
  await call('extensions',{action:'run',id:current.id,revision:current.revision});
  const goals=await call('goals');
  const series=goals.series.find(s=>s.metric.includes('首条命中率'));
  await call('goals',{action:'create',key:series.key,sourceHash:series.hash,op:'gt',limit:5,days:7,budget:2,confirm:true});
  const history=await call('history');
  const fact=history.facts.find(f=>f.sourceId===source.id)||history.facts[0];
  await call('history',{action:'checkpoint',keys:[fact.key],decision:'确认当前版本并继续',confirm:true});
  const activity=await call('activity');
  const doc=activity.documents.find(d=>d.name==='检索质量.csv');
  await call('activity',{action:'watch',id:doc.id,hash:doc.hash,folder:activity.folders[0],
    query:'树林里的灯塔',confirm:true});
  return {source:source.id};
}"""

def run(root, driver):
    source = root / 'sources'
    source.mkdir()
    csv = source / '检索质量.csv'
    csv.write_text('项目,日期,首条命中率(%)\n'+''.join(
        f'星舟,2026-{i:02},{value}\n' for i, value in enumerate([62, 71, 69.8, 77, 81, 86.4], 7)), encoding='utf8')
    original = csv.read_bytes()
    manifest = json.loads((ROOT / 'agentic-os/public/quality.autos.json').read_text(encoding='utf8'))
    movie = Recording(root, '27')
    page = driver.new_context(viewport={'width': 1280, 'height': 666}).new_page()
    page.set_default_timeout(15000)
    movie.attach(page)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    def click(locator, caption):
        if isinstance(locator, str):
            locator = page.locator(locator)
        if CHECK:
            locator.click()
        else:
            movie.click(locator, caption)
    def hold(caption, ms=1400):
        if not CHECK:
            movie.hold(caption, ms)
    with service(root) as url:
        page.goto(url + '/loop.html')
        seeded = page.evaluate(SEED, manifest)
        assert seeded['source']
        page.goto(url + '/canvas.html')
        query = '分析星舟项目进展'
        if CHECK:
            page.fill('#intent', query)
            page.press('#intent', 'Enter')
        else:
            movie.ask(query, 'One query opens one closed-loop process, not a detached answer.')
        expect(page.locator('.metric strong')).to_have_text('86.4', timeout=20000)
        hold('Each answer stays bound to the evidence versions and source it used.', 3200)
        click('#autos-dock a[href="/loop.html"]', 'Open the closed-loop ledger for the same workspace.')
        page.wait_for_url(url + '/loop.html')
        expect(page.locator('#detail h2')).to_contain_text('分析星舟项目进展')
        expect(page.locator('#detail .ref').first).to_contain_text('检索质量.csv')
        expect(page.locator('#detail .event').first).to_contain_text('started')
        expect(page.locator('#detail .event').filter(has_text='completed')).to_be_visible()
        hold('The process keeps its goal, evidence hashes and lifecycle events.', 3600)
        capability = page.locator('#list .process').filter(has_text='运行能力')
        click(capability.first, 'Capability runs are processes too, tied to one source version.')
        expect(page.locator('#detail h2')).to_contain_text('运行能力：检索质量复核')
        expect(page.locator('#detail .ref.target').first).to_contain_text('能力')
        expect(page.locator('#detail .ref').filter(has_text='检索质量.csv').first).to_be_visible()
        hold('A capability process records the capability and the exact file it read.', 3100)
        click('#autos-dock a[href="/canvas.html"]', 'Return to the canvas; source grants stay explicit.')
        page.wait_for_url(url + '/canvas.html')
        expect(page.locator('#surface')).to_be_visible()
        click('#sources', 'Open authorized sources; nothing is revoked implicitly.')
        expect(page.locator('#access[open]')).to_be_visible()
        switch = page.locator('#files button[data-source]').filter(has_text='检索质量.csv').first
        expect(switch).to_have_attribute('aria-checked', 'true')
        click(switch, 'I revoke this one source; the original file is untouched.')
        expect(page.locator('#files button[data-source]').filter(has_text='检索质量.csv').first).to_have_attribute('aria-checked', 'false')
        hold('Revocation is one explicit switch; source bytes are never modified.', 2500)
        click('#access .heading button', 'Close the source panel and return to the ledger.')
        click('#autos-dock a[href="/loop.html"]', 'Open the ledger again to see the cascade.')
        page.wait_for_url(url + '/loop.html')
        expect(page.locator('#detail h2')).to_contain_text('分析星舟项目进展')
        expect(page.locator('#detail')).to_contain_text('source_revoked')
        expect(page.locator('#resume')).to_be_disabled()
        expect(page.locator('.stat.invalidated b')).to_have_text('5')
        hold('Every dependent process is invalidated with its reason; resume stays disabled.', 4000)
        assert csv.read_bytes() == original
        page.set_viewport_size({'width': 390, 'height': 844})
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        page.close()
    assert not errors, errors
    print('PASS: query, capability, goal, history and watch processes invalidated by one source revocation')
    if not CHECK:
        movie.save(DEST)

if __name__ == '__main__':
    with TemporaryDirectory(prefix='autos-27-') as folder, sync_playwright() as driver:
        browser = driver.chromium.launch(channel='chrome')
        run(Path(folder), browser)
        browser.close()
