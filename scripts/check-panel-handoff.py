"""Exercise reviewed-text actions in the real panel UI; only the Electron bridge is stubbed."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
with sync_playwright() as driver:
    browser = driver.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width': 850, 'height': 518})
    page.set_default_timeout(5000)
    page.add_init_script("""window.__calls=[];
      window.autos={
        boardDraft:async text=>{window.__calls.push(['board',text]);return {};},
        cancelBoardDraft:async()=>({}),
        canvas:async intent=>{window.__calls.push(['canvas',intent]);return {};},
        run:async text=>{window.__calls.push(['run',text]);return {error:'请先授权一份文件'};},
        useSelection:async parts=>{window.__calls.push(['selection',parts]);return {error:'未授权选区'};},
        readWindowSelection:async()=>{throw new Error('unavailable');},
        cancelWindowSelection:async()=>({}),
        clear:async()=>({}),hide:async()=>({}),tasks:async()=>({}),
        onGoals:fn=>{},onShow:fn=>{},onClear:fn=>{}
      };""")
    page.goto((root / 'agentic-os/desktop/panel.html').as_uri())
    field = page.locator('input').first
    field.fill('2026-12-01 灰度范围扩大至 20%。')
    expect(page.locator('#next-actions button')).to_have_text(['查找资料','作为画面线索','送到工作画布'])
    page.locator('#next-actions button').filter(has_text='作为画面线索').click()
    page.locator('#next-actions button').filter(has_text='送到工作画布').click()
    page.locator('#next-actions button').filter(has_text='查找资料').click()
    calls = page.evaluate('window.__calls')
    assert ['canvas','订阅画面：2026-12-01 灰度范围扩大至 20%。'] in calls, calls
    assert ['board','2026-12-01 灰度范围扩大至 20%。'] in calls, calls
    assert ['canvas','2026-12-01 灰度范围扩大至 20%。'] in calls, calls

    field.fill('持续关注星舟项目首条命中率低于90%')
    expect(page.locator('#next-actions [data-next=goal]')).to_be_visible()
    page.locator('#next-actions [data-next=goal]').click()
    assert ['canvas','持续关注星舟项目首条命中率低于90%'] in page.evaluate('window.__calls')

    field.fill('')
    page.click('#selection')
    page.fill('#source-a','树下的灯塔')
    page.click('#visual-query')
    assert ['canvas','订阅画面：树下的灯塔'] in page.evaluate('window.__calls')
    expect(page.locator('#preview')).not_to_be_visible()
    print('Panel handoff PASS: same actions for reviewed text, goals and temporary selections')
    browser.close()
