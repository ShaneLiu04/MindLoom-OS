// Settings for the model that understands speech. A saved key is never sent back to this page.
const $ = id => document.getElementById(id), zh = () => document.documentElement.lang.startsWith('zh'), t = (en, cn) => zh() ? cn : en;
const mode = () => document.querySelector('input[name=mind]:checked')?.value || 'local';
const token = () => document.cookie.split(/;\s*/).find(v => v.startsWith('autos_system_csrf='))?.split('=')[1] || '';
async function call(body) {
  const res = await fetch('/api/mind', body ? {method: 'POST', headers: {'content-type': 'application/json', 'x-matrix-csrf': token()}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
function render(s, fill = true) {
  $('mind-state').textContent = s.mode === 'off' || !s.name ? t('Fixed phrases only', '只认固定说法') : `${s.name} · ${s.ready ? s.remote ? t('external', '外部') : t('on this computer', '本机') : t('loading', '正在载入')}`;
  $('mind-state').classList.toggle('active', !!s.ready);
  $('mind-local').textContent = s.local || t('Not installed: run scripts/prepare-planner.py', '尚未安装：运行 scripts/prepare-planner.py');
  document.querySelector('input[name=mind][value=local]').disabled = !s.local;
  $('mind-key').placeholder = s.keySaved ? t('Saved. Leave empty to keep it', '已保存，留空则不变') : s.canSeal ? t('Encrypted for this Windows account', '用当前 Windows 账户加密保存') : t('Kept in memory until exit', '仅保存在内存，退出即清除');
  if (!fill) return;
  document.querySelector(`input[name=mind][value=${s.mode}]`).checked = true;
  $('mind-kind').value = s.kind;
  $('mind-url').value = s.url;
  $('mind-model').value = s.model;
  $('mind-api').hidden = s.mode !== 'api';
}
const names = {show: '查看项目'};
async function save() {
  const button = $('mind-save'), key = $('mind-key').value.trim(), said = $('mind-result');
  button.disabled = true;
  said.textContent = t('Trying “How is the example project?”', '正在试一句“示例项目怎么样了”');
  try {
    render(await call({action: 'save', mode: mode(), kind: $('mind-kind').value, url: $('mind-url').value.trim(), model: $('mind-model').value.trim(), ...key ? {key} : {}}), false);
    $('mind-key').value = '';
    if (mode() === 'off') { said.textContent = t('Saved', '已保存'); return; }
    const result = await call({action: 'test'});
    render(result, false);
    said.textContent = `${t('Understood as', '理解为')}“${result.sample.ops.map(op => names[op.do] || op.do).join(' + ')}” · ${(result.sample.ms / 1000).toFixed(1)} s`;
  } catch (error) { said.textContent = error.message; } finally { button.disabled = false; }
}
$('mind-mode').onchange = () => { $('mind-api').hidden = mode() !== 'api'; };
$('mind-save').onclick = save;
$('mind-forget').onclick = async () => { try { render(await call({action: 'forget'})); $('mind-result').textContent = t('Key and settings removed', '密钥和设置已清除'); } catch (error) { $('mind-result').textContent = error.message; } };
render(await call().catch(() => ({mode: 'off', url: '', model: '', kind: 'openai'})));
