// Writes the launch film as an UltraDemo project (https://github.com/ultrademo-hq/ultrademo), 16:9 and 9:16.
//   FILM_ONLY=s01,s02,s03,s12 makes the 28 s cut.
//   node scripts/demos/film/make.mjs <project>            then, in ultrademo/scaffold: scene.mjs prepare | build | check | whole
// The project folder holds the voices (production/voice/*.wav), their loudness curves (talk-env.json) and assets/.
import fs from 'node:fs'
import path from 'node:path'
import { C, SAID, tokens, components, runtime } from './kit.mjs'
import { FILM } from './shots.mjs'

const root = path.resolve(process.argv[2]), put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof s === 'string' ? s : JSON.stringify(s, null, 1)) }
const env = JSON.parse(fs.readFileSync(path.join(root, 'talk-env.json'), 'utf8'))
const seconds = f => { const b = fs.readFileSync(path.join(root, 'production/voice', `${f}.wav`)); return (b.length - 44) / b.readUInt32LE(28) }
const r2 = n => Math.round(n * 100) / 100
let at = 0
const only = (process.env.FILM_ONLY || '').split(',').filter(Boolean)
const shots = FILM.map((f, n) => [...f, n]).filter(f => !only.length || only.some(x => f[0].startsWith(x))).map(([id, d, enter, draw, said, n]) => { const s = { id, d, enter, draw, said, n, at: r2(at) }; at += d; return s })
const total = r2(at)

const claims = [
  ['draft-time', '开口 0.9 秒，草稿上屏', 'capability'], ['dip-time', '插话后 0.2 秒声音压低', 'capability'], ['memory', '模型私有内存从 2.3 GB 降到 0.6 GB', 'result'],
  ['first-wait', '第一句话的等待，最慢时从 18 秒降到 1.8 秒', 'result'], ['unseen', '30 句没见过的说法，28 句选对操作', 'result'],
].map(([id, text, kind]) => ({ id, text, kind, tier: 'shown', cite: '本机实测，见项目定位与技术路线.txt 与 eval/intent.mjs' }))
const beats = ['hook', 'reveal', 'proof', 'reveal', 'feature', 'feature', 'feature', 'feature', 'breadth', 'proof', 'punchline', 'close']
const cites = { 's03-draft': [['0.9 秒', 'draft-time']], 's06-talk': [['0.2 秒', 'dip-time']], 's10-local': [['2.3', 'memory'], ['0.6', 'memory'], ['18', 'first-wait'], ['1.8', 'first-wait'], ['28 / 30', 'unseen']] }

for (const v of [false, true]) {
  const dir = v ? path.join(root, 'vertical') : root, W = v ? 1080 : 1920, H = v ? 1920 : 1080
  const plan = {
    version: 1,
    video: {
      product: '灵犀 OS', url: '', template: 'explainer', viewer: '关注操作系统与智能体的工程师、产品人和设备厂商', claim: 'AI 原生智能体操作系统：说一句话，系统组织内容、执行和界面', pain_point: '做一次汇报，要在五个软件之间来回搬运', proof_moment: '话还没说完，草稿已经在屏幕上', cta: '跟电脑，说事情就好',
      length_s: total, narration: 'voice', autonomy: 'director', copy: { register: 'balanced' }, sources: [{ id: 'forest', kind: 'footage', path: 'assets/forest.jpg', what: '示例影片 C001.mp4 第 7 秒' }], claims, format: `${W}x${H}`, fps: 30, captions: 'enabled', intake: { site_read: 'none', caption_style: 'none', ...(v ? { vertical_of: path.basename(root) } : {}) },
    },
    direction: {
      chosen: 'A', name: '一句话贯穿全片', mood: '正式 清晰 有力', canvas: 'light', palette: { ground: C.ground, ink: C.ink, accent: C.accent, navy: C.navy, panel: C.panel, line: C.line, muted: C.muted, sky: C.sky },
      type: { display: { family: 'Noto Sans SC', weight: '100 900', file: 'assets/fonts/noto-sans-sc.woff2' }, text: { family: 'Noto Sans SC', weight: '100 900', file: 'assets/fonts/noto-sans-sc.woff2' }, mono: { family: 'JetBrains Mono', weight: '100 800', file: 'assets/fonts/jetbrains-mono.woff2' } },
      energy: 'steady', pace_band: { shots_per_min: [5, 14], motion_per_s_min: .2, still_time_max: 40 }, camera: '缓慢推近，不超过 1.04', signature_move: '五个软件收成一个语音条，语音条展开成成果', music: { track: process.env.FILM_MUSIC || 'angelorizzo-220vpop.mp3', switches_at: [] }, voice: { tier: 'standard', voice: 'local:kokoro-33' }, close: 'both', hook: { angle: 'pain', route: 'visual' }, banned: ['粒子', '发光大脑', '紫色渐变', '无来源的数字'],
      thumbnail: { layout: 'headline', intro: false, title: '跟电脑，说事情就好', line: '灵犀 OS · AI 原生智能体操作系统' },
      dials: { energy: 'steady', density: 'balanced', ground: 'textured', depth: 'layered', camera: 'one-move-per-shot', type: 'display-led', texture: 'none', colour: 'one-accent', product_presence: 'product-led', sound: 'music-led', voice: 'narrated' },
    },
    scenes: [],
  }
  for (const [i, s] of shots.entries()) {
    const shot = s.draw(v), p = s.id.replace(/-/g, ''), own = t => t.replaceAll('@', `${p}-`)
    const words = (shot.html.match(/id="@hl"[^>]*>([\s\S]*?)<\/div>/) || shot.html.match(/id="@n1"[^>]*>([\s\S]*?)<\/div>/))[1].replace(/<\/span><span>/g, '').replace(/<[^>]+>/g, '')
    const bits = shot.html.match(/id="@(?:hl|n1)"[^>]*>([\s\S]*?)<\/div>/)[1].split(/<[^>]+>/).filter(Boolean)
    put(path.join(dir, 'production/scenes', `${s.id}.html`), `<style>#root{position:absolute;inset:0;overflow:hidden;background:${shot.dark ? C.navy : C.ground}}</style>
<div id="root" data-composition-id="${s.id}" data-width="${W}" data-height="${H}" data-duration="${s.d}"><div class="k-all${shot.dark ? ' dark' : ''}"><div class="ground" data-decor="1"></div><div class="stage" id="${p}-stage">${['s01-hook', 's04-name', 's10-local', 's11-value'].includes(s.id) ? `<div data-product="1" style="position:absolute;inset:0">${own(shot.html)}</div>` : own(shot.html)}</div></div></div>
<script>(function(){var P='${p}',ID='${s.id}',SAID='${SAID}',ENV=${JSON.stringify(Object.fromEntries(Object.entries({ ...env, end: env.make }).filter(([k]) => shot.js.includes(`ENV.${k}`))))};
${runtime.replace('__timelines[ID]', `__timelines["${s.id}"]`)}
${shot.js}
finish(${s.d}${shot.push ? `,${shot.push}` : ''});})();</script>`)
    put(path.join(dir, 'production/scenes', `${s.id}.cues.json`), shot.cues.map(c => ({ ...c, at: r2(c.at) })))
    plan.scenes.push({
      id: s.id, name: words, beat: beats[s.n], role: beats[s.n], goal: words, start_s: s.at, duration_s: s.d, transition_in: s.enter, layout: s.n === 11 ? 'centred: logo, name and the sentence bar in the middle, a small note at the bottom' : '标题在上，内容在下，字幕留在底部', content: [words], copy: { headline: bits[0], words_max: 20 },
      numbers: (cites[s.id] || []).map(([value, cite]) => ({ value, cite })), voice: s.said.map(x => x[2]).filter(Boolean).join(' '), sources: ['forest'], claims: [], visuals: [{ ref: `ui-${s.id}`, kind: 'rebuilt', focal: true }], blueprint: 'composed', rules: ['asr-keyword-glow'], mood: '清晰', camera: '缓慢推近',
      motion: [{ from_s: 0, to_s: s.d, what: words }], hold_s: .6, ...(i < shots.length - 1 ? { carry: { element: '同一句话', action: '进入下一个环节' } } : {}), reads: [{ from_s: .4, to_s: s.id === 's02-say' ? 7 : s.d, what: words }], status: 'planned',
    })
  }
  put(path.join(dir, 'plan.json'), plan)
  put(path.join(dir, 'kit/tokens.css'), tokens); put(path.join(dir, 'kit/components.css'), components)
  put(path.join(dir, 'kit/components.html'), '<!-- part: see scripts/demos/film/kit.mjs -->\n'); put(path.join(dir, 'kit/README.md'), '组件与用法见 scripts/demos/film/kit.mjs。\n')

  // Captions: one line of narration at a time. What the user and the system say is already on screen.
  const lines = shots.flatMap(s => s.said.filter(x => x[2]).flatMap(([f, t, text]) => {
    const long = seconds(f), parts = text.length > (v ? 17 : 34) ? text.split(/(?<=[，。])/).reduce((a, x) => { if (a.length && (a.at(-1) + x).length <= (v ? 17 : 26)) a[a.length - 1] += x; else a.push(x); return a }, []) : [text]
    let from = s.at + t
    return parts.map(x => { const d = long * x.length / text.length, one = { a: r2(from), b: r2(from + d), text: x.replace(/[，。]$/, '') }; from += d; return one })
  }))
  put(path.join(dir, 'production/captions.html'), `<template><style>${tokens.split('\n')[0]}
#capbox{position:absolute;left:0;width:${W}px;top:${v ? 1524 : 978}px;text-align:center;font-family:"Noto Sans SC",sans-serif}#captext{display:inline-block;background:rgba(6,14,30,.82);color:#fff;border-radius:16px;font-size:${v ? 46 : 36}px;font-weight:700;line-height:1.3;padding:${v ? 14 : 10}px ${v ? 34 : 30}px;white-space:nowrap}</style>
<div id="root" data-composition-id="captions" data-width="${W}" data-height="${H}" data-duration="${total}" style="position:absolute;inset:0;width:${W}px;height:${H}px;background:rgba(0,0,0,0)"><div id="capbox" data-decor="1"><span id="captext"></span></div></div>
<script>(function(){var L=${JSON.stringify(lines)},n=document.getElementById('captext'),tl=gsap.timeline({paused:true});function r(t){var s='';for(var i=0;i<L.length;i++)if(t>=L[i].a-.05&&t<L[i].b+.12)s=L[i].text;if(n.textContent!==s)n.textContent=s;n.style.opacity=s?1:0}
r(0);tl.to({k:0},{k:1,duration:${total},ease:'none',onUpdate:function(){r(tl.time())}},0);var q=tl.render;tl.render=function(){var z=q.apply(tl,arguments);r(tl.time());return z};window.__timelines['captions']=tl})();</script></template>`)
  const stamp = t => new Date(Math.max(0, t) * 1000).toISOString().slice(11, 23).replace('.', ',')
  put(path.join(dir, 'out/字幕.srt'), lines.map((l, i) => `${i + 1}\n${stamp(l.a)} --> ${stamp(l.b)}\n${l.text}\n`).join('\n'))
  if (!v) {
    put(path.join(root, 'production/voice/voices.json'), { voice: 'local', lines: shots.flatMap(s => s.said.map(([f, t, text]) => ({ id: f, scene: s.id, text: text || f, path: `production/voice/${f}.n.wav`, start_s: r2(s.at + t), secs: r2(seconds(f)), scene_end_s: r2(s.at + s.d) }))) })
    put(path.join(root, 'production/narration.json'), shots.flatMap(s => s.said.filter(x => x[2]).map(([, t, text]) => ({ scene: s.id, at: t, text }))))
    for (const s of shots) for (const [f, t] of s.said) if (t + seconds(f) > s.d + .05) console.log(`${s.id}: ${f} runs ${r2(t + seconds(f) - s.d)} s over`)
  }
}
console.log(`${shots.length} shots, ${total} s`)
