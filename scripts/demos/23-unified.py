"""P0: one command language, one visual system and reviewed-text handoffs in real Chrome."""
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import subprocess
import sys
from playwright.sync_api import sync_playwright,expect
from recording import Recording

ROOT=Path(__file__).resolve().parents[2]
DEST=ROOT/'docs/demos/23-unified.gif'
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

def select_text(page, selector):
    page.evaluate("""selector=>{
      const node=document.querySelector(selector);
      const range=document.createRange();
      range.selectNodeContents(node);
      const selection=getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }""",selector)

def run(root,driver):
    source=root/'sources'; source.mkdir()
    csv=source/'检索质量.csv'
    csv.write_text('项目,月份,首条命中率(%)\n'+''.join(
        f'星舟,2026-{i:02},{value}\n' for i,value in enumerate([62,71,69.8,77,81,86.4],7)),encoding='utf8')
    original=csv.read_bytes()
    (source/'发布决策.md').write_text('# 星舟项目\n2026-11-12 确认首条命中率目标为 90%。\n2026-12-01 灰度范围扩大至 20%。',encoding='utf8')
    (source/'实验记录.md').write_text('# 星舟项目\n2026-09-12 长文档检索出现回退。\n2026-10-03 引入重排，复核困难样本。',encoding='utf8')
    (source/'采访提纲.md').write_text('# 城市漫步\n补充林间步道的画面。\n每段同期讲述都要核对来源。',encoding='utf8')
    movie=Recording(root,'23')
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
        page.goto(url)
        expect(page.locator('#autos-dock a')).to_have_count(11)
        labels=page.locator('#autos-dock a').all_inner_texts()
        for name in ['首页','对话','检索资料','工作画布','证据与时间','持续意图','主动发现','创作室','能力中心','闭环进程','控制中心']:
            assert name in labels,(name,labels)
        assert page.evaluate("Array.from(document.querySelectorAll('header a[data-autos-route]:not(.brand)')).every(a=>a.offsetParent===null)")
        hold('One desktop shell: the dock, headers and Ctrl+K share one command language.',1500)
        click('#autos-commands','Ctrl+K lists the same destination names on every page.')
        expect(page.locator('#autos-palette[open]')).to_be_visible()
        hold('One palette: canonical names, plus the aliases people already use.',1150)
        click(page.locator('#autos-palette button').filter(has_text='检索资料').first,'Open Search sources from the shared catalog.')
        page.wait_for_url(url+'/canvas.html')
        query='分析星舟项目进展'
        if CHECK:
            page.fill('#intent',query); page.press('#intent','Enter')
        else: movie.ask(query,'One request opens the same workspace; no tool-specific syntax.')
        expect(page.locator('.metric strong')).to_have_text('86.4',timeout=20000)
        hold('The answer arrives with its evidence rows and page-level actions.',1350)
        click(page.locator('[data-evidence]').filter(has_text='灰度范围').first,'Open one original line before handing it to another tool.')
        expect(page.locator('#detail[open]')).to_be_visible()
        expect(page.locator('#detail pre')).to_contain_text('灰度范围')
        select_text(page,'#detail pre mark')
        expect(page.locator('#autos-handoff')).to_be_visible()
        for name in ['查找资料','作为画面线索','送到工作画布']:
            expect(page.locator('#autos-handoff button').filter(has_text=name)).to_be_visible()
        hold('Select an evidence line or transcript: the same reviewed-text rail appears.',1750)
        click(page.locator('#autos-handoff [data-handoff=board]'),'Hand the reviewed words to the work board.')
        page.wait_for_url(url+'/board.html')
        expect(page.locator('#editor[open]')).to_be_visible()
        expect(page.locator('#body')).to_have_value('2026-12-01 灰度范围扩大至 20%。')
        assert page.evaluate("sessionStorage.getItem('autos.handoff.board')") is None
        expect(page.locator('#notice')).to_contain_text('尚未保存')
        hold('The board opens with an unsaved note. Nothing is saved until you decide.',1550)
        click('#save','Save the note explicitly.')
        note=page.locator('article[data-type=note]')
        expect(note).to_contain_text('2026-12-01 灰度范围扩大至 20%。')
        hold('One local note. The source file stays unchanged.',1250)
        select_text(page,'article[data-type=note] pre')
        expect(page.locator('#autos-handoff')).to_be_visible()
        hold('Select the same words again: speech, selections and transcripts share this rail.',1150)
        click(page.locator('#autos-handoff [data-handoff=clue]'),'Reuse the reviewed words as a visual clue — no retyping.')
        page.wait_for_url(url+'/activity.html')
        expect(page.locator('#setup[open]')).to_be_visible()
        expect(page.locator('#query')).to_have_value('2026-12-01 灰度范围扩大至 20%。')
        rules=page.evaluate("fetch('/api/activity').then(r=>r.json()).then(s=>s.rules.length)")
        assert rules==0,rules
        hold('Discovery is prefilled, not started. Folder, brief and confirmation stay separate.',1900)
        assert csv.read_bytes()==original
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        page.close()
    assert not errors,errors
    print('PASS: shared command catalog, visual chrome, selection rail, board draft and discovery handoff')
    if not CHECK: movie.save(DEST)

if __name__=='__main__':
    with TemporaryDirectory(prefix='autos-23-') as folder,sync_playwright() as driver:
        browser=driver.chromium.launch(channel='chrome')
        run(Path(folder),browser)
        browser.close()
