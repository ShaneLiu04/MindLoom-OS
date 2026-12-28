"""Trace a real A05 video citation through the Chinese editor into an A06 Word file."""
from contextlib import contextmanager
import hashlib
import io
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from PIL import Image
from playwright.sync_api import expect, sync_playwright
from recording import Recording

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / 'agentic-os'
OUT = ROOT / 'docs/demos'


@contextmanager
def service(root):
    env = {k:v for k,v in os.environ.items() if not k.startswith(('AGENTICOS_', 'OPENAI_', 'OLLAMA_'))}
    env.update(PORT='0', AGENTICOS_WORKSPACE=str(root/'sources'), AGENTICOS_DATA=str(root/'state'))
    proc=subprocess.Popen(['node','server/index.js','--studio'],cwd=APP,env=env,
                          stdout=subprocess.PIPE,text=True,encoding='utf8')
    try:
        line=proc.stdout.readline()
        assert 'http://127.0.0.1:' in line,line
        yield line.split()[-1]
    finally:
        proc.terminate()
        proc.wait(timeout=8)


def capture(root,browser,url):
    page=browser.new_page(viewport={'width':1280,'height':666})
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    movie=Recording(root,'06')

    def snap(label):
        page.wait_for_timeout(260)
        with Image.open(io.BytesIO(page.screenshot())) as image:
            shot=image.convert('RGB')
        movie.add_frame(shot,label,1800)

    page.goto(url+'/canvas.html')
    expect(page.locator('#sync')).to_contain_text('媒体 1/1',timeout=120000)
    page.locator('#intent').fill('树林里的视频说了什么')
    snap('Remember the scene, not the filename.')
    page.locator('#intent').press('Enter')
    expect(page.locator('[data-speech]').first).to_contain_text('图书馆',timeout=25000)
    page.locator('[data-speech]').first.click()
    page.wait_for_function("()=>document.querySelector('video').currentTime>8.3")
    snap('Hear the original speech at 0:07–0:14 and verify the match.')
    page.locator('[data-cite]').click()
    expect(page.locator('#clips')).to_have_text('已引用 1')
    snap('Cite the original version and time range, not the whole video.')
    page.locator('#studio').click()
    page.locator('#lang').click()
    page.locator('[data-draft]').filter(has_text='林间的约定').click()
    expect(page.locator('#title')).to_have_text('林间的约定')
    expect(page.locator('#sectionTitle')).to_have_text('留在录音里的话')
    snap('Return to the unfinished section; the clip is in the library.')
    page.locator('#sources [data-action=attach]').click()
    expect(page.locator('#attached')).to_contain_text('7–14s')
    page.wait_for_function("()=>document.querySelector('#attached video')?.currentTime===7")
    snap('Attach the keyframe and source to this section.')
    editor=page.locator('#editor')
    editor.focus()
    page.keyboard.press('Control+End')
    for _ in range(2):
        page.keyboard.press('Shift+ArrowLeft')
    page.keyboard.insert_text('我听清了：明天下午三点，图书馆见。')
    snap('Add the closing line yourself; keep the machine transcript separate.')
    page.keyboard.press('Control+s')
    expect(page.locator('#version')).to_have_text('v3')
    page.locator('#export summary').click()
    snap('Export to Word with the photo, timecode and original transcript.')
    with page.expect_download(timeout=45000) as download:
        page.locator('#docx').click()
    document=download.value.path()
    with ZipFile(document) as archive:
        contents=''.join(ET.fromstring(archive.read('word/document.xml')).itertext())
        assert '我听清了' in contents and '图书馆见面' in contents and '7.00' in contents and '14.00' in contents
        assert hashlib.sha256((root/'sources/C001.mp4').read_bytes()).hexdigest()[:12] in contents
        assert any(name.startswith('word/media/') and name.endswith('.jpg') for name in archive.namelist())
    shutil.copyfile(document,OUT/'06-clip.docx')
    snap('Verify the exported document: editable text and traceable transcript.')
    page.close()
    assert not errors,errors
    return movie


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp)
        shutil.copytree(APP/'studio-examples',root/'sources')
        shutil.copyfile(APP/'media-examples/C001.mp4',root/'sources/C001.mp4')
        with service(root) as url, sync_playwright() as p:
            browser=p.chromium.launch(channel=os.getenv('AUTOS_BROWSER','chrome'),
                                      args=['--disable-gpu','--mute-audio','--renderer-process-limit=1'])
            try:
                movie=capture(root,browser,url)
            finally:
                browser.close()
        assert (APP/'studio-examples/04-山路.md').read_bytes()==(root/'sources/04-山路.md').read_bytes()
        movie.save(OUT/'06-clip.gif')
