"""API 2 capability bus: explicit boundaries, grouped summary, pin and revocation cascade."""
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import shutil
import subprocess
import sys
from playwright.sync_api import sync_playwright,expect
from recording import Recording

ROOT=Path(__file__).resolve().parents[2]
DEST=ROOT/'docs/demos/25-capabilities.gif'
CHECK='--check' in sys.argv
SERVER="""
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
    env={k:v for k,v in os.environ.items() if not k.startswith(('AGENTICOS_','AUTOS_','OPENAI_','OLLAMA_'))}
    child=subprocess.Popen(['node','--input-type=module','-e',SERVER,str(root/'sources'),str(root/'db')],
                           cwd=ROOT,env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
    try:
        yield f'http://127.0.0.1:{int(child.stdout.readline())}'
    finally:
        if child.poll() is None:
            child.stdin.write('close\n'); child.stdin.flush()
            try: child.wait(timeout=8)
            except subprocess.TimeoutExpired:
                child.terminate(); child.wait(timeout=5)

def run(root,driver):
    source=root/'sources'; source.mkdir()
    csv=source/'回归测试.csv'
    shutil.copyfile(ROOT/'agentic-os/canvas-examples/实验室/回归测试.csv',csv)
    original=csv.read_bytes()
    movie=Recording(root,'25')
    page=driver.new_context(viewport={'width':1280,'height':666}).new_page()
    page.set_default_timeout(12000)
    movie.attach(page)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    def click(locator,caption):
        if isinstance(locator,str): locator=page.locator(locator)
        if CHECK: locator.click()
        else: movie.click(locator,caption)
    def hold(caption,ms=1400):
        if not CHECK: movie.hold(caption,ms)
    with service(root) as url:
        page.goto(url+'/extensions.html')
        expect(page.locator('#catalog')).to_contain_text('暂无')
        hold('API 2 capability packages declare explicit permissions and no side effects.',1900)
        page.set_input_files('#file',ROOT/'sdk/examples/quality-groups.autos.json')
        expect(page.locator('#scope')).to_contain_text('example.quality-groups')
        expect(page.locator('#scope')).to_contain_text('API 2')
        expect(page.locator('#scope')).to_contain_text('snapshot.read')
        expect(page.locator('#scope')).to_contain_text('sideEffect: none')
        expect(page.locator('#scope')).to_contain_text('分组：按 项目 聚合 count')
        hold('Review the declaration: snapshot.read only, no side effect, grouped summary.',2100)
        click('#accept','Install the declaration. No file access is granted yet.')
        expect(page.locator('#run')).to_have_count(0)
        page.select_option('#source',label='回归测试.csv')
        click('#grant','Grant one indexed file version, not a folder.')
        expect(page.locator('#scope')).to_contain_text('SHA-256')
        click('#accept','Confirm the file hash and read-only scope.')
        click('#run','Run the grouped summary locally.')
        output=page.locator('#output')
        expect(output).to_contain_text('匹配 7 行 · 2 组')
        expect(output).to_contain_text('星舟')
        expect(output).to_contain_text('云帆')
        expect(output).to_contain_text('5条')
        expect(output).to_contain_text('2条')
        expect(output).to_contain_text('第 2、3、4、5、6 行')
        hold('Seven low rows become two groups; the evidence lines stay attached.',2800)
        click('#pin','Pin the reviewed result as a reference, not a copy.')
        click('#accept','Confirm the pinned reference.')
        expect(page.locator('#surface a')).to_be_visible()
        click('#surface a','Open the work board.')
        expect(page.locator('.extension-view')).to_contain_text('星舟')
        expect(page.locator('.extension-view')).to_contain_text('云帆')
        hold('The same declaration and evidence are now a live board card.',2400)
        page.goto(url+'/extensions.html')
        expect(page.locator('#revoke')).to_be_visible()
        click('#revoke','Revoke the file grant.')
        expect(page.locator('#run')).to_have_count(0)
        hold('The grant is gone; the old pinned result must stop participating.',1200)
        page.goto(url+'/board.html')
        expect(page.locator('article[data-type=unavailable]')).to_be_visible()
        hold('The pinned card is unavailable. The source file is untouched.',2300)
        assert csv.read_bytes()==original
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        page.close()
    assert not errors,errors
    print('PASS: API 2 declaration, read-only boundaries, grouped summary, pin and revocation cascade')
    if not CHECK: movie.save(DEST)

if __name__=='__main__':
    with TemporaryDirectory(prefix='autos-25-') as folder,sync_playwright() as driver:
        browser=driver.chromium.launch(channel='chrome')
        run(Path(folder),browser)
        browser.close()
