// The twelve shots. Each returns { html, js, dark }; `v` lays the same shot out for 9:16. Times are seconds into the shot.
import { C, SAID, RATE, STEPS, LOGO, chart, toolset, windows, wave } from './kit.mjs'

const box = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`
const head = (v, lines, { x = v ? 72 : 112, y = v ? 176 : 84, size = v ? 104 : 92 } = {}) => `<div class="k-hl" id="@hl" data-look="标题" style="left:${x}px;top:${y}px;font-size:${size}px">${(v ? lines[1] : lines[0]).map(t => `<span>${t}</span>`).join('')}</div>`
const HL = `show('hl',0,{y:34,d:.4});`
const me = (v, id, text, x, y, size) => `<div class="k-me" id="@${id}" data-look="你说" style="${v ? `left:${x}px` : `right:${x}px`};top:${y}px;font-size:${size}px;padding:${size * .42}px ${size * .8}px">${text}</div>`
const src = (text, size, id = '') => `<span class="k-src"${id ? ` id="@${id}"` : ''} style="font-size:${size}px">${text}</span>`

// One page of the report, by number, in any size.
function page(id, n, w, h, s, small = false) {
  const label = ['趋势', '里程碑', '树林'][n - 1], pad = s * 1.5
  const title = ['首条命中率升至 86.4%，9 月回落至 69.8%', small ? '5 个节点，12 月 10 日交付' : '5 个节点按顺序推进，12 月 10 日完成交付', '“我们明天下午3点在图书馆见面。”'][n - 1]
  const from = ['回归测试.csv:8', '评审纪要.md:7', 'C001.mp4 0:07'][n - 1]
  const top = small ? s * 4.5 : pad + s * 3.7, room = h - top - (small ? s * .7 : s * 3.1)
  const body = n === 1 ? `<div class="k-abs" style="${box(pad, top, w - pad * 2, room)}">${chart(`@${id}c`, w - pad * 2, room, s * .95)}</div>`
    : n === 2 ? STEPS.map(([d, t, k], i) => `<div class="k-row" id="@${id}r${i}" style="${box(pad, top + i * room / 5, w - pad * 2, room / 5)}line-height:${room / 5}px;font-size:${small ? s * .93 : s}px;border-bottom:2px solid #e3e9f2"><b style="color:#0758cf;display:inline-block;width:${s * 4}px">${d}</b>${t}${small ? '' : `<span style="position:absolute;right:0;color:${C.muted};font-size:${s * .8}px">评审纪要.md:${k}</span>`}</div>`).join('')
      : `<div class="k-abs" id="@${id}film" style="${box(pad, top, w - pad * 2, room)}border-radius:16px;overflow:hidden"><img alt="" src="assets/forest.jpg" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover"><div class="k-abs" style="left:0;bottom:0;width:100%;height:10px;background:rgba(255,255,255,.4)"><div id="@${id}play" style="width:100%;height:10px;background:${C.accent};transform-origin:0 50%"></div></div></div>`
  return `<div class="k-abs" style="left:${pad}px;top:${pad * .72}px;font-size:${s * .85}px;font-weight:700;color:#0758cf">${label}</div><div class="k-abs" style="left:${pad}px;top:${pad * .72 + s * 1.25}px;font-size:${s * 1.3}px;font-weight:900;white-space:nowrap">${title}</div>${body}<div class="k-abs" style="${small ? `right:${pad}px;top:${pad * .5}px` : `left:${pad}px;bottom:${s * .7}px`}">${src(from, s * .86, `${id}s`)}</div>${small ? '' : `<div class="k-abs" style="right:${pad}px;bottom:${s * .8}px;font-size:${s * .8}px;color:${C.muted}">${n} / 3</div>`}`
}

const hook = v => {
  const w = windows(v), at = [.6, 1.35, 2.1, 2.85, 3.6]
  const mid = i => [w[i].x + w[i].w / 2 - 90, w[i].y + w[i].h * .62]
  return {
    html: head(v, [['做一次汇报，', '要打开<i>五个软件</i>'], ['做一次汇报，', '要开<i>五个软件</i>']]) + toolset(v)
      + `<div class="k-abs" id="@file" data-decor="1" style="${box(mid(0)[0], mid(0)[1], 180, 64)}background:${C.accent};color:#fff;border-radius:14px;font-size:27px;font-weight:700;line-height:64px;text-align:center;box-shadow:0 14px 34px rgba(10,108,255,.4)">86.4%</div>`,
    js: `for(var i=0;i<5;i++)tl.fromTo($('w'+i),{y:34+i*10},{y:0,duration:.5,ease:'power3.out'},0);show('file',.55,{y:0,s:.4,d:.3,e:'back.out(2)'});
${at.slice(1).map((t, i) => { const a = mid(0), b = mid(i + 1); return `go('file',${t - .32},{x:${b[0] - a[0]}},.5,'power2.inOut');tl.to($('file'),{y:${b[1] - a[1] - 120},duration:.25,ease:'power2.out'},${t - .32});tl.to($('file'),{y:${b[1] - a[1]},duration:.25,ease:'power2.in'},${t - .07});` }).join('')}
${at.map((t, i) => `tl.to($('w${i}'),{borderColor:'${C.accent}',duration:.15},${t + (i ? .1 : 0)});${i < 4 ? `tl.to($('w${i}'),{borderColor:'${C.line}',duration:.2},${at[i + 1]});` : ''}`).join('')}
go('file',4.7,{opacity:0,scale:.5},.25,'power2.in');`,
    cues: at.slice(1).map(t => ({ sfx: 'pop', at: t + .15, gain: 1 })),
  }
}

const say = v => {
  const b = v ? { x: 72, y: 620, w: 936, h: 400 } : { x: 160, y: 430, w: 1600, h: 190 }
  const w = windows(v), chips = [['做汇报', 3.9], ['星舟', 1.9], ['3 页', 4.1], ['加入“树林”', 5.6]]
  return {
    html: toolset(v) + head(v, [['现在，<i>说一句</i>就够'], ['现在，', '<i>说一句</i>就够']])
      + `<div class="k-bar" data-shape="1" id="@bar" data-look="语音条" style="${box(b.x, b.y, b.w, b.h)}border-radius:${v ? 60 : 95}px"><div class="k-orb" data-decor="1" style="${v ? box(56, 56, 76, 76) : box(56, 56, 72, 72)}"></div>${wave('@wv', v ? 40 : 22, v ? 640 : 250, v ? 110 : 110, v ? 210 : 178, v ? 38 : 37)}
<div class="k-abs" id="@tx" style="${v ? `left:56px;top:190px;width:836px;font-size:62px;line-height:1.35` : `left:470px;top:0;line-height:184px;font-size:46px;white-space:nowrap`};font-weight:700"></div></div>`
      + `<div class="k-abs" id="@got" style="left:${v ? 72 : 190}px;top:${v ? 1082 : 696}px;font-size:${v ? 40 : 32}px;color:${C.muted};font-weight:700;line-height:${v ? 60 : 84}px">边听边理解</div>`
      + chips.map(([t], i) => `<div class="k-abs" id="@c${i}" data-look="理解${i}" style="left:${v ? 72 + (i % 2) * 478 : [400, 660, 880, 1090][i]}px;top:${v ? 1160 + (i >> 1) * 132 : 696}px;${v ? 'width:458px;' : ''}height:${v ? 112 : 84}px;line-height:${v ? 106 : 78}px;padding:0 ${v ? 0 : 42}px;text-align:center;border-radius:22px;border:3px solid #9cc3ff;background:#e6f0ff;color:#0758cf;font-weight:900;font-size:${v ? 50 : 40}px;white-space:nowrap">${t}</div>`).join(''),
    js: `tl.set($('hl'),{opacity:0},0);${w.map((q, i) => `tl.fromTo($('w${i}'),{x:0,y:0,scale:1,opacity:1},{x:${b.x + b.w / 2 - q.x - q.w / 2},y:${b.y + b.h / 2 - q.y - q.h / 2},scale:.12,opacity:0,duration:.5,ease:'power3.in'},${(i * .035).toFixed(3)});`).join('')}
show('hl',.32,{y:34,d:.4});show('bar',.46,{y:0,s:.3,d:.55,e:'back.out(1.3)'});type('tx',SAID,1.05,6.75);wave('wv',ENV.make,.9);show('got',1.5,{y:16});
${chips.map(([, t], i) => `show('c${i}',${t},{y:0,s:.6,d:.35,e:'back.out(1.8)'});`).join('')}
hide('hl',7.1);hide('got',7.08);for(var i=0;i<4;i++)hide('c'+i,7.08+i*.02);go('bar',7.05,{scale:${v ? .7 : .5},x:${v ? 0 : 440},y:${v ? -200 : -380},opacity:0},.34,'power3.in');`,
    cues: [{ sfx: 'whoosh', at: .3, gain: 0.9 }, ...chips.map(([, t]) => ({ sfx: 'pop-high', at: t + .05, gain: 0.8 }))],
  }
}

const draft = v => {
  const a = v ? [72, 556, 936, 440] : [112, 300, 990, 630], b = v ? [72, 1016, 936, 236] : [1130, 300, 678, 305], c = v ? [72, 1272, 936, 212] : [1130, 625, 678, 305]
  const small = v ? 24 : 24
  return {
    html: head(v, [['三页汇报，<i>当场成形</i>'], ['三页汇报，', '<i>当场成形</i>']])
      + (v ? `<div class="k-abs" id="@fast" data-look="用时" style="left:72px;top:444px;font-size:46px;font-weight:700;white-space:nowrap">开口 <b style="color:${C.accent};font-size:66px;font-weight:900">0.9 秒</b>，草稿上屏</div>`
        : `<div class="k-abs" id="@fast" data-look="用时" style="right:112px;top:92px;font-size:38px;font-weight:700;white-space:nowrap;text-align:right">开口 <b style="color:${C.accent};font-size:76px;font-weight:900;letter-spacing:-.02em">0.9 秒</b>，草稿上屏</div>`)
      + `<div class="k-card" id="@p1" data-look="第一页" data-product="1" style="${box(...a)}">${page('a', 1, a[2] - 4, a[3] - 4, v ? 27 : 30)}</div>`
      + `<div class="k-card" id="@p2" data-look="第二页" data-product="1" style="${box(...b)}">${v ? pageRow(2, b, small) : page('b', 2, b[2] - 4, b[3] - 4, 27, true)}</div>`
      + `<div class="k-card" id="@p3" data-look="第三页" data-product="1" style="${box(...c)}">${v ? pageRow(3, c, small) : page('c', 3, c[2] - 4, c[3] - 4, 27, true)}</div>`,
    js: `${HL}show('p1',.05,{y:60,d:.45});show('fast',.75,{y:20});line('ac',.35,1.7);show('p2',.2,{y:60,o:.45});show('p3',.3,{y:60,o:.45});
go('p2',2.3,{opacity:1},.3);${[0, 1, 2, 3, 4].map(i => `show('br${i}',${(2.35 + i * .17).toFixed(2)},{x:40,y:0,d:.35});`).join('')}
go('p3',3.5,{opacity:1},.3);tl.fromTo($('cfilm'),{clipPath:'inset(0% 100% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:.6,ease:'power3.inOut'},3.55);tl.fromTo($('cplay'),{scaleX:0},{scaleX:.62,duration:4.8,ease:'none'},3.8);
${['a', 'b', 'c'].map((k, i) => `tl.fromTo($('p${i + 1}'),{borderColor:'${C.line}'},{borderColor:'${C.accent}',duration:.2,immediateRender:false},${4.45 + i * .72});tl.to($('p${i + 1}'),{borderColor:'${C.line}',duration:.3},${5.15 + i * .72});tl.fromTo($('${k}s'),{scale:1,backgroundColor:'${C.sky}',color:'#0758cf'},{scale:1.22,backgroundColor:'${C.accent}',color:'#ffffff',duration:.3,ease:'back.out(2)',immediateRender:false},${6.6 + i * .16});`).join('')}
tl.set([$('as'),$('bs'),$('cs')],{transformOrigin:'${v ? '0 50%' : '100% 50%'}'},0);tl.set($('as'),{transformOrigin:'0 50%'},0);`,
    cues: [{ sfx: 'pop', at: 2.4, gain: 0.8 }, { sfx: 'pop', at: 3.6, gain: 0.8 }, ...[0, 1, 2].map(i => ({ sfx: 'tick', at: 6.65 + i * .16, gain: 1.2 }))],
  }
}
// The wide, low pages of the vertical layout: text on the left, content on the right.
function pageRow(n, [, , w, h], s) {
  if (n === 2) return `<div class="k-abs" style="left:32px;top:26px;font-size:26px;font-weight:700;color:#0758cf">里程碑</div><div class="k-abs" style="left:32px;top:68px;font-size:36px;font-weight:900;line-height:1.35">5 个节点，<br>按序推进</div><div class="k-abs" style="left:32px;bottom:22px">${src('评审纪要.md:7', 23, 'bs')}</div>`
    + STEPS.map(([d, t], i) => `<div class="k-row" id="@br${i}" style="${box(300, 14 + i * 41, w - 330, 41)}line-height:41px;font-size:28px"><b style="color:#0758cf;display:inline-block;width:110px">${d}</b>${t}</div>`).join('')
  return `<div class="k-abs" style="left:32px;top:26px;font-size:26px;font-weight:700;color:#0758cf">树林</div><div class="k-abs" style="left:32px;top:68px;font-size:36px;font-weight:900">原声影片</div><div class="k-abs" style="left:32px;bottom:22px">${src('C001.mp4 0:07', 23, 'cs')}</div><div class="k-abs" id="@cfilm" style="${box(300, 18, w - 334, h - 40)}border-radius:14px;overflow:hidden"><img alt="" src="assets/forest.jpg" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;object-position:50% 60%"><div class="k-abs" id="@cplay" style="left:0;bottom:0;width:100%;height:10px;background:${C.accent};transform-origin:0 50%"></div></div>`
}

const name = v => {
  const s = v ? 380 : 300, x = (v ? 1080 : 1920) / 2 - s / 2, y = v ? 500 : 150
  const part = (id, inner) => `<svg id="@${id}" data-brand="1" viewBox="0 0 96 96" width="${s}" height="${s}" style="position:absolute;left:${x}px;top:${y}px;overflow:visible">${inner}</svg>`
  const centre = (id, top, size, text, more = '') => `<div class="k-abs" id="@${id}" data-look="${id}" style="left:0;width:${v ? 1080 : 1920}px;top:${top}px;text-align:center;font-size:${size}px;white-space:nowrap;${more}">${text}</div>`
  return {
    dark: true,
    html: part('sq', `${LOGO} fill="#ffffff"/>`) + part('ci', `<circle cx="61" cy="35" r="27" fill="${C.accent}"/>`)
      + part('me', `<clipPath id="@clip">${LOGO}/></clipPath><circle cx="61" cy="35" r="27" fill="${C.navy}" clip-path="url(#@clip)"/>`)
      + centre('n1', v ? 920 : 470, v ? 190 : 170, '灵犀 OS', 'font-weight:900;letter-spacing:-.02em;line-height:1.2') + centre('n2', v ? 1150 : 690, v ? 56 : 46, 'MindLoom OS', 'color:#8fb4e6;font-weight:500')
      + centre('n3', v ? 1262 : 786, v ? 80 : 74, v ? 'AI 原生智能体操作系统' : 'AI 原生智能体操作系统', 'font-weight:700;color:#5fa0ff'),
    js: `tl.fromTo($('sq'),{x:-520,opacity:0},{x:0,opacity:1,duration:.65,ease:'power4.out'},.02);tl.fromTo($('ci'),{x:520,opacity:0},{x:0,opacity:1,duration:.65,ease:'power4.out'},.02);show('me',.5,{y:0,d:.2});
tl.fromTo([$('sq'),$('ci'),$('me')],{scale:1},{scale:1.06,duration:.16,yoyo:true,repeat:1,ease:'power2.out',immediateRender:false,transformOrigin:'50% 50%'},.62);
show('n1',.75,{y:44});show('n2',1.1,{y:24});tl.fromTo($('n3'),{clipPath:'inset(0% 100% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:1.5,ease:'power2.inOut'},2.2);`,
    cues: [{ sfx: 'lock-click', at: .6, gain: 1.4 }], push: 1.04,
  }
}

const edit = v => {
  const m = v ? [72, 590, 936, 560] : [440, 310, 1040, 600], w = m[2], h = m[3], pad = 44, top = 190, row = (h - top - 74) / 6, f = v ? 31 : 32
  const side = (n, x, y, sw, sh) => `<div class="k-card" id="@s${n}" data-look="第${n}页" data-product="1" style="${box(x, y, sw, sh)}">${n === 1 ? `<div class="k-abs" style="${box(20, 56, sw - 44, sh - 120)}">${chart('@mini', sw - 44, sh - 120, 15, { months: false })}</div>` : `<img alt="" src="assets/forest.jpg" style="position:absolute;left:20px;top:64px;width:${sw - 44}px;height:${sh - 136}px;object-fit:cover;border-radius:12px">`}<div class="k-abs" style="left:22px;top:14px;font-size:25px;font-weight:700">第 ${n} 页</div><div class="k-abs" id="@k${n}" style="left:22px;bottom:14px;font-size:25px;color:${C.muted};font-weight:700">保持不变</div></div>`
  const handles = [[0, 0], [.5, 0], [1, 0], [0, .5], [1, .5], [0, 1], [.5, 1], [1, 1]]
  const tx = pad - 8, tw = w - pad * 2 + 12, th = h - top - 58
  return {
    html: head(v, [['想改哪页，<i>直接说</i>'], ['想改哪页，', '<i>直接说</i>']])
      + me(v, 'you', '第二页换成表格', v ? 72 : 112, v ? 446 : 100, v ? 46 : 42)
      + (v ? side(1, 72, 1180, 458, 280) + side(3, 550, 1180, 458, 280) : side(1, 112, 440, 296, 320) + side(3, 1512, 440, 296, 320))
      + `<div class="k-card" id="@main" data-look="第二页" data-product="1" style="${box(...m)}border-width:4px;border-color:${C.accent}"><div class="k-abs" style="left:${pad}px;top:30px;font-size:27px;font-weight:700;color:#0758cf">里程碑</div><div class="k-abs" style="left:${pad}px;top:76px;font-size:${v ? 38 : 40}px;font-weight:900;white-space:nowrap">5 个节点按顺序推进，12 月 10 日完成交付</div>
<div class="k-abs" id="@th" style="${box(pad, top - 14, w - pad * 2 - 8, row)}background:#e9eef6;border-radius:10px;font-size:${f - 3}px;font-weight:700;color:${C.muted};line-height:${row}px"><span class="k-abs" style="left:16px">日期</span><span class="k-abs" style="left:${v ? 240 : 260}px">里程碑</span><span class="k-abs" style="right:16px">来源</span></div>`
      + STEPS.map(([d, t, k], i) => `<div class="k-abs" id="@r${i}" style="${box(pad, top - 14 + i * row, w - pad * 2 - 8, row)}font-size:${f}px;line-height:${row}px;white-space:nowrap;border-bottom:2px solid #e3e9f2"><span class="k-abs" id="@y${i}" style="left:16px">2026-</span><span class="k-abs" id="@d${i}" style="left:${v ? 100 : 104}px;color:#0758cf;font-weight:700">${d}</span><span class="k-abs" id="@t${i}" style="left:${v ? 240 : 260}px">${t}</span><span class="k-abs" style="right:16px;color:${C.muted};font-size:24px">评审纪要.md:${k}</span></div>`).join('')
      + `<div class="k-abs" id="@frame" data-decor="1" style="${box(tx, top - 24, tw, th)}border:3px solid ${C.accent}">${handles.map(([a, b]) => `<i class="k-abs" style="${box(a * (tw - 6) - 10, b * (th - 6) - 10, 20, 20)}background:#fff;border:3px solid ${C.accent}"></i>`).join('')}</div></div>`
      + `<div class="k-abs" id="@ppt" data-look="导出" style="${v ? 'right:72px;top:446px' : 'right:112px;top:92px'};background:#c43e1c;color:#fff;border-radius:22px;font-size:${v ? 42 : 40}px;font-weight:900;padding:${v ? 17 : 19}px 38px;white-space:nowrap">导出 PPT<span style="font-weight:500;margin-left:22px">图表和表格可编辑</span></div>`,
    js: `${HL}show('main',.05,{y:50});show('s1',.12,{y:50});show('s3',.18,{y:50});line('mini',.2,.8);show('you',.6,{y:20,s:.9,d:.35});
tl.set($('th'),{opacity:0},0);tl.set($('frame'),{opacity:0},0);for(var i=0;i<5;i++){tl.set($('y'+i),{opacity:0},0);tl.set($('d'+i),{x:${v ? -84 : -88}},0);tl.set($('t'+i),{x:${v ? -110 : -124}},0)}
for(var i=4;i>=0;i--){go('r'+i,2.55+(4-i)*.05,{y:${row}},.55);go('d'+i,2.7+(4-i)*.05,{x:0},.5);go('t'+i,2.7+(4-i)*.05,{x:0},.5);go('y'+i,3.0+(4-i)*.05,{opacity:1},.3)}
tl.fromTo($('th'),{opacity:0,y:-20},{opacity:1,y:0,duration:.4,ease:'power3.out',immediateRender:false},2.75);
tl.to([$('k1'),$('k3')],{color:'${C.accent}',scale:1.12,transformOrigin:'0 50%',duration:.3,ease:'back.out(2)'},4.2);
hide('you',6.1);show('ppt',6.5,{y:26,s:.9});tl.to($('frame'),{opacity:1,duration:.25},7.0);tl.fromTo($('frame'),{scale:.96},{scale:1,duration:.35,ease:'back.out(2)',immediateRender:false},7.0);
for(var i=0;i<5;i++)tl.fromTo($('r'+i),{backgroundColor:'rgba(10,108,255,0)'},{backgroundColor:'rgba(10,108,255,0.12)',duration:.2,yoyo:true,repeat:1,immediateRender:false},7.5+i*.34);`,
    cues: [{ sfx: 'whoosh', at: 2.6, gain: 0.8 }, { sfx: 'pop', at: 6.55, gain: 1 }, { sfx: 'press', at: 7.02, gain: 1.2 }],
  }
}

const talk = v => {
  const n = 149, tx = v ? 128 : 250, tw = v ? 792 : 1500, py = v ? 1010 : 640, ph = v ? 440 : 290, lane = ph / 2 - 20
  const row = (id, y, c) => Array.from({ length: n }, (_, k) => `<b id="@${id}${k}" style="position:absolute;left:${(tx + k * tw / n).toFixed(1)}px;top:${y}px;width:${(tw / n * .6).toFixed(1)}px;height:${lane}px;border-radius:4px;background:${c};transform:scaleY(.04)"></b>`).join('')
  const f = v ? 44 : 40, one = '比 6 月高 28 个百分点。9 月回落过一次，', two = '9 月是 69.8%，比 8 月低 1.7 个百分点。'
  const sys = (id, y, text, more = '') => `<div class="k-abs" id="@${id}" data-look="${id}" data-product="1" style="left:${v ? 72 : 112}px;top:${y}px;background:#fff;border:2px solid ${C.line};border-radius:30px 30px 30px 8px;font-size:${f}px;padding:${f * .4}px ${f * .75}px;${v ? 'width:830px;line-height:1.45' : 'white-space:nowrap'}"><span id="@${id}a" style="font-weight:700"></span><span id="@${id}b" style="color:#a2afc1"></span>${more}</div>`
  return {
    html: head(v, [['说到一半，<i>也能打断</i>'], ['说到一半，', '<i>也能打断</i>']]) + sys('one', v ? 460 : 268, one)
      + `<div class="k-me" id="@you" data-look="你说" style="right:${v ? 72 : 112}px;top:${v ? 652 : 378}px;font-size:${f}px;padding:${f * .42}px ${f * .8}px">等等，九月为什么降了</div>`
      + sys('two', v ? 766 : 490, two, `<span id="@cite" style="margin-left:${v ? 0 : 22}px;display:inline-block">${src('回归测试.csv:5', f * .7)}</span>`)
      + `<div class="k-abs" id="@pan" data-look="声轨" style="${box(v ? 72 : 112, py, v ? 936 : 1696, ph)}background:${C.navy};border-radius:26px"></div><div id="@bars" data-decor="1" class="k-abs" style="left:0;top:0">${row('s', py + 14, '#5fa0ff')}${row('u', py + ph / 2 + 6, '#ffffff')}</div>`
      + `<div class="k-abs" style="left:${v ? 96 : 146}px;top:${py + lane / 2 - (v ? 14 : 12)}px;color:#8fb4e6;font-size:${v ? 30 : 32}px;font-weight:700;${v ? 'width:32px;line-height:1.1;margin-top:-20px' : ''}">系统</div><div class="k-abs" style="left:${v ? 96 : 146}px;top:${py + ph / 2 + lane / 2 - 20}px;color:#fff;font-size:${v ? 30 : 32}px;font-weight:700">你</div>`
      + `<div class="k-abs" id="@cut" data-decor="1" style="left:${tx + tw * 3.58 / 9.95}px;top:${py}px;width:4px;height:${ph}px;background:#ffb020"></div><div class="k-abs" id="@fast" data-look="响应" style="left:${tx + tw * 3.58 / 9.95 + 26}px;top:${py + (v ? 60 : 38)}px;color:#fff;font-size:${v ? 34 : 34}px;font-weight:700;white-space:nowrap"><b style="color:#ffb020;font-size:${v ? 60 : 62}px;font-weight:900">0.2 秒</b>　声音压低</div>`,
    js: `${HL}show('pan',.02,{y:40});show('one',.2,{y:20,d:.3});show('you',4.05,{y:16,s:.9,d:.3,e:'back.out(1.6)'});show('two',6.3,{y:20,d:.3});
tl.fromTo($('cut'),{scaleY:0},{scaleY:1,duration:.2},4.06);show('fast',4.25,{y:0,x:-30,d:.35});hide('fast',6.4);show('cite',8.2,{y:0,s:.7,e:'back.out(2)'});
function read(i,s,a,b){var x=$(i+'a'),y=$(i+'b');F.push(function(t){var k=Math.round(s.length*Math.min(1,Math.max(0,(t-a)/(b-a))));if(x.textContent.length!==k||x.textContent.length+y.textContent.length!==s.length){x.textContent=s.slice(0,k);y.textContent=s.slice(k)}})}
read('one','${one}',.6,4.1);read('two','${two}',6.5,10.3);
var S=[],U=[];for(var k=0;k<${n};k++){S.push($('s'+k));U.push($('u'+k))}
F.push(function(t){var q=(t-.5)*15;for(var k=0;k<${n};k++){var on=k<=q,j=k*2,a=on?Math.max(.04,Math.min(1,Math.max(ENV.s[j]||0,ENV.s[j+1]||0)*1.25)):.04,b=on?Math.max(.04,Math.min(1,Math.max(ENV.u[j]||0,ENV.u[j+1]||0)*1.25)):.04;S[k].style.transform='scaleY('+a.toFixed(3)+')';U[k].style.transform='scaleY('+b.toFixed(3)+')';S[k].style.opacity=U[k].style.opacity=on?1:.3}});`,
    cues: [], push: 1.012,
  }
}

const check = v => {
  const a = v ? [72, 470, 936, 316] : [112, 300, 760, 610], b = v ? [72, 810, 936, 336] : [920, 300, 888, 296], c = v ? [72, 1170, 936, 304] : [920, 620, 888, 290]
  const f = v ? 38 : 38, rows = [6, 7, 8].map(k => [k, ['2026-10', '2026-11', '2026-12'][k - 6], ['78.6', '82.1', '86.4'][k - 6]]), rh = (c[3] - 66) / 3
  return {
    html: head(v, [['数字对不对，<i>回原文查</i>'], ['数字对不对，', '<i>回原文查</i>']])
      + `<div class="k-card" id="@ed" data-look="编辑器" data-product="1" style="${box(...a)}"><div class="k-top">周报草稿 · 任意软件</div><div class="k-abs" style="left:36px;top:${v ? 76 : 92}px;font-size:${f}px;line-height:${v ? 1.75 : 2.05};white-space:nowrap">${v ? '' : '<b style="font-weight:900">星舟项目周报（草稿）</b><br>'}一、进展<br>端侧版本已在 12 月 10 日交付。<br><span style="position:relative;display:inline-block"><i class="k-abs" id="@sel" style="left:-6px;top:${v ? 6 : 12}px;width:calc(100% + 12px);height:${v ? 56 : 58}px;background:${C.accent};transform-origin:0 50%"></i><span id="@seltx" style="position:relative">星舟首条命中率已经达到 92%。</span></span>${v ? '' : '<br>二、下周计划<br>补充长文档样本，复核召回效果。'}</div></div>`
      + `<div class="k-card" id="@cap" data-look="核对" data-product="1" style="${box(...b)}"><div class="k-abs" style="left:36px;top:24px;font-size:32px;font-weight:900">核对选中的文字</div><div class="k-abs" id="@ask" style="right:32px;top:18px;background:${C.accent};color:#fff;border-radius:24px 24px 6px 24px;font-size:29px;font-weight:700;padding:8px 24px;white-space:nowrap">帮我核对一下选中的这句</div>
${wave('@wv', 40, b[2] - 120, 110, 60, v ? 146 : 132)}<div class="k-abs" id="@res" style="${box(32, 94, b[2] - 68, b[3] - 126)}background:#eef2f8;border-radius:18px"><div class="k-abs" style="left:32px;top:18px;font-size:27px;color:${C.muted}">选中的文字</div><div class="k-abs" id="@old" style="left:32px;top:54px;font-size:${v ? 80 : 74}px;font-weight:900;line-height:1.2;color:#7a879a">92%<i class="k-abs" id="@strike" style="left:-4px;top:${v ? 50 : 46}px;width:calc(100% + 8px);height:7px;background:#7a879a;transform-origin:0 50%"></i></div><div class="k-abs" style="left:${v ? 330 : 320}px;top:18px;font-size:27px;color:${C.muted}">回归测试.csv:8</div><div class="k-abs" id="@new" style="left:${v ? 330 : 320}px;top:54px;font-size:${v ? 80 : 74}px;font-weight:900;line-height:1.2;transform-origin:0 50%">86.4%</div><div class="k-abs" id="@bad" style="right:32px;top:${v ? 66 : 60}px;background:#ffe3d6;color:#c2410c;border-radius:40px;font-size:36px;font-weight:900;padding:10px 30px">不一致</div></div></div>`
      + `<div class="k-card" id="@csv" data-look="原文件" data-product="1" style="${box(...c)}"><div class="k-top">回归测试.csv</div><div class="k-abs" style="${box(0, 54, c[2], c[3] - 56)}overflow:hidden">${rows.map(([k, d, n], i) => `<div class="k-abs mono" id="@l${k}" style="${box(0, 4 + i * rh, c[2], rh)}font-size:${v ? 34 : 33}px;line-height:${rh}px;white-space:nowrap"><span class="k-abs" style="left:32px;color:#93a1b5">${k}</span><span class="k-abs" style="left:110px">星舟,${d},</span><b class="k-abs" style="left:${v ? 430 : 420}px">${n}</b></div>`).join('')}</div></div>`,
    js: `${HL}show('ed',.05,{y:50});tl.fromTo($('sel'),{scaleX:0},{scaleX:1,duration:.5,ease:'power2.inOut'},.45);tl.to($('seltx'),{color:'#ffffff',duration:.2},.65);
show('cap',.3,{y:50,o:1});show('ask',.95,{y:12,s:.9,d:.3});tl.set($('res'),{opacity:0},0);tl.set($('strike'),{scaleX:0},0);wave('wv',ENV.verify,.6);hide('wv',4.2);show('csv',.42,{y:50,o:.5});
tl.fromTo($('res'),{opacity:0,y:20},{opacity:1,y:0,duration:.35,ease:'power3.out',immediateRender:false},4.4);tl.set([$('new'),$('bad')],{opacity:0},0);
go('csv',6.0,{opacity:1},.3);${[6, 7, 8].map((k, i) => `tl.fromTo($('l${k}'),{backgroundColor:'rgba(10,108,255,0)'},{backgroundColor:'rgba(10,108,255,0.16)',duration:.2,immediateRender:false},${6.4 + i * .55});${k < 8 ? `tl.to($('l${k}'),{backgroundColor:'rgba(10,108,255,0)',duration:.2},${6.95 + i * .55});` : ''}`).join('')}
tl.to($('l8'),{color:'#0758cf',duration:.2},7.6);tl.fromTo($('new'),{opacity:0,y:120,scale:.6},{opacity:1,y:0,scale:1,duration:.55,ease:'power3.out',immediateRender:false},8.0);
tl.to($('strike'),{scaleX:1,duration:.3,ease:'power2.inOut'},9.6);tl.fromTo($('bad'),{opacity:0,scale:.4},{opacity:1,scale:1,duration:.35,ease:'back.out(2.2)',immediateRender:false},10.1);tl.to($('cap'),{borderColor:'#f0a27f',duration:.3},10.1);`,
    cues: [{ sfx: 'tick', at: 6.45, gain: 1.2 }, { sfx: 'tick', at: 7, gain: 1.2 }, { sfx: 'press', at: 7.55, gain: 1.4 }, { sfx: 'pop', at: 10.15, gain: 1 }],
  }
}

const day = v => {
  const b = v ? [72, 580, 936, 690] : [112, 280, 1130, 650], rh = (b[3] - 84) / 7, col = v ? [300, 560, 780] : [360, 660, 930], now = [58.4, 64.2, 71.5, 70.4, 78.6, 82.1, 88.9]
  const cards = v ? [[72, 1296, 458, 176], [550, 1296, 458, 176]] : [[1282, 280, 526, 310], [1282, 620, 526, 310]]
  return {
    dark: true,
    html: head(v, [['昨天停在哪，<i>今天接着做</i>'], ['昨天停在哪，', '<i>今天接着做</i>']]) + me(v, 'you', '和昨天那版比一下', v ? 72 : 112, v ? 452 : 100, v ? 46 : 42)
      + `<div class="k-panel" id="@tb" data-look="对比表" data-product="1" style="${box(...b)}"><div class="k-abs" style="left:36px;top:22px;font-size:30px;font-weight:900">首条命中率</div><div class="k-abs" style="left:${col[0]}px;top:24px;font-size:28px;color:#9fb2cc">昨天 15:12</div><div class="k-abs" id="@nh" style="left:${col[1]}px;top:24px;font-size:28px;font-weight:700">现在</div><div class="k-abs" id="@dh" style="left:${col[2]}px;top:24px;font-size:28px;color:#9fb2cc">变化</div>`
      + RATE.map((r, i) => `<div class="k-abs" id="@r${i}" style="${box(0, 80 + i * rh, b[2] - 4, rh)}border-top:2px solid ${C.edge};font-size:${v ? 40 : 37}px;line-height:${rh}px"><span class="k-abs" style="left:36px">${i + 6} 月</span><span class="k-abs" id="@o${i}" style="left:${col[0]}px;color:#9fb2cc">${r}%</span><b class="k-abs" id="@n${i}" style="left:${col[1]}px">${now[i]}%</b>${i === 3 || i === 6 ? `<b class="k-abs" id="@c${i}" style="left:${col[2]}px;color:${i === 3 ? '#8cbcff' : '#ffc861'}">+${(now[i] - r).toFixed(1)}</b>` : ''}</div>`).join('') + '</div>'
      + cards.map((c, k) => `<div class="k-panel" id="@k${k}" data-look="更正${k}" data-product="1" style="${box(...c)}border-color:${k ? '#8a6a1f' : '#2f6fc4'}"><div class="k-abs" style="left:36px;top:${v ? 20 : 34}px;font-size:${v ? 32 : 34}px;font-weight:700;color:#b9c8dd">${k ? '12' : '9'} 月有更正</div><div class="k-abs" style="left:36px;top:${v ? 72 : 104}px;font-size:${v ? 58 : 76}px;font-weight:900;line-height:1.25;color:${k ? '#ffc861' : '#8cbcff'};white-space:nowrap">${k ? 88.9 : 70.4}%</div>${v ? '' : `<div class="k-abs" style="left:36px;top:226px">${src(`回归测试.csv:${k ? 8 : 5}`, 28)}</div>`}</div>`).join('') + `<div class="k-panel" id="@was" data-look="昨天" style="${v ? box(72, 1296, 936, 176) : box(1282, 280, 526, 650)}"><div class="k-abs" style="left:36px;top:${v ? 22 : 34}px;font-size:${v ? 32 : 34}px;color:#9fb2cc;font-weight:700">昨天做到这里</div>${[['项目汇报', '停在第 2 页'], ['一条笔记', '等你确认']].map(([a, b], i) => `<div class="k-abs" id="@q${i}" style="left:${v ? 36 + i * 450 : 36}px;top:${v ? 74 : 112 + i * 250}px;white-space:nowrap;line-height:1.35"><div style="font-size:${v ? 28 : 38}px;color:#8cbcff;font-weight:700">${a}</div><div style="font-size:${v ? 38 : 62}px;font-weight:900">${b}</div></div>`).join('')}</div>`,
    js: `${HL}show('was',.1,{y:50});tl.fromTo($('q0'),{opacity:.35},{opacity:1,duration:.3},4.6);tl.fromTo($('q1'),{opacity:.35},{opacity:1,duration:.3},5.2);hide('was',6.6);show('tb',.05,{y:50});show('you',.5,{y:16,s:.9,d:.35});tl.set([$('nh'),$('dh'),$('c3'),$('c6'),$('k0'),$('k1')],{opacity:0},0);
show('nh',2.7,{y:0,x:50});${RATE.map((_, i) => `show('n${i}',${(2.75 + i * .12).toFixed(2)},{y:0,x:60,d:.4});`).join('')}
${[3, 6].map((i, k) => `tl.fromTo($('r${i}'),{backgroundColor:'rgba(10,108,255,0)'},{backgroundColor:'${k ? 'rgba(200,140,20,0.32)' : 'rgba(10,108,255,0.38)'}',duration:.3,immediateRender:false},${6.7 + k * .75});tl.fromTo($('c${i}'),{opacity:0,scale:.4},{opacity:1,scale:1,duration:.35,ease:'back.out(2)',immediateRender:false},${6.85 + k * .75});tl.fromTo($('k${k}'),{opacity:0,x:${v ? 0 : 60},y:${v ? 40 : 0}},{opacity:1,x:0,y:0,duration:.4,ease:'power3.out',immediateRender:false},${6.9 + k * .75});`).join('')}show('dh',6.7,{y:0});
${RATE.map((_, i) => `tl.fromTo($('o${i}'),{color:'#9fb2cc'},{color:'#ffffff',duration:.2,yoyo:true,repeat:1,immediateRender:false},${(4.7 + i * .16).toFixed(2)});`).join('')}`,
    cues: [{ sfx: 'pop', at: 6.8, gain: 1 }, { sfx: 'pop', at: 7.55, gain: 1 }],
  }
}

const arch = v => {
  const names = [['意图', '边听边理解'], ['内容', '先读懂资料'], ['执行', '确认后写入'], ['界面', '按任务装配']], on = [3.55, 5.75, 8.45, 11]
  const cell = i => v ? [72, 606 + i * 193, 936, 177] : [112 + i * 432, 392, 400, 396]
  const f = v ? 28 : 28, inner = v ? [390, 24] : [30, 164]
  const chip = (id, x, y, w, text, more = '') => `<div class="k-abs" id="@${id}" style="left:${x}px;top:${y}px;width:${w}px;height:${v ? 38 : 58}px;line-height:${v ? 36 : 55}px;border-radius:12px;background:#0b1730;border:2px solid ${C.edge};font-size:${v ? 26 : 27}px;padding:0 16px;white-space:nowrap;${more}">${text}</div>`
  const iw = v ? 510 : 336, gap = v ? 44 : 70
  const demo = [
    `<div class="k-abs mono" id="@op" style="left:${inner[0]}px;top:${inner[1]}px;width:${iw}px;font-size:${v ? 28 : 28}px;line-height:1.5;color:#9cc4ff;font-weight:700"></div>` + chip('ok', inner[0], inner[1] + (v ? 88 : 142), v ? 330 : 336, '操作与参数已校验', 'color:#8ee0b0;border-color:#2c7a52;'),
    ['回归测试.csv:8', '评审纪要.md:7', 'C001.mp4 0:07'].map((t, i) => chip(`f${i}`, inner[0], inner[1] + i * gap, iw, t)).join(''),
    chip('e0', inner[0], inner[1], iw, '读取资料<b class="k-abs" style="right:16px;color:#8ee0b0">已授权</b>') + chip('e1', inner[0], inner[1] + gap, iw, '写入画布<b class="k-abs" id="@wait" style="right:16px;color:#ffc861">等你确认</b>') + chip('e2', inner[0], inner[1] + gap * 2, iw, '随时撤销<b class="k-abs" style="right:16px;color:#8ee0b0">可用</b>'),
    [0, 1, 2].map(i => { const w = v ? 158 : 336, h = v ? 126 : 62; return `<div class="k-abs" data-shape="1" id="@u${i}" style="${box(inner[0] + (v ? i * 176 : 0), inner[1] + (v ? 0 : i * 70), w, h)}background:#fff;border-radius:12px;overflow:hidden">${i === 0 ? `<svg class="k-abs" style="left:0;top:0" width="${w}" height="${h}" viewBox="0 0 100 50" preserveAspectRatio="none"><path d="M8 40L24 32L40 23L56 26L72 14L92 8" fill="none" stroke="${C.accent}" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>` : i === 1 ? [0, 1, 2].map(k => `<i class="k-abs" style="left:8%;top:${16 + k * 26}%;width:${[84, 66, 76][k]}%;height:12%;background:${k ? '#cfd9e8' : '#9fc3ff'};border-radius:4px"></i>`).join('') : `<img alt="" src="assets/forest.jpg" style="position:absolute;width:100%;height:100%;object-fit:cover">`}</div>` }).join(''),
  ]
  const by = v ? 1386 : 812, base = ['授权', '来源', '确认', '撤销']
  return {
    dark: true,
    html: head(v, [['一句话，走过<i>四个运行时</i>'], ['一句话，走过', '<i>四个运行时</i>']])
      + `<div class="k-abs" id="@said" data-look="原话" style="${v ? box(72, 456, 936, 112) : box(112, 254, 1696, 84)}border:3px solid ${C.accent};border-radius:56px;background:#12284d;font-size:${v ? 37 : 36}px;font-weight:700;line-height:${v ? 104 : 77}px;text-align:center;white-space:nowrap">${SAID}</div><div class="k-abs" id="@dot" data-decor="1" style="${v ? box(60, 594, 24, 24) : box(300, 362, 24, 24)}border-radius:50%;background:#5fa0ff;box-shadow:0 0 0 10px rgba(95,160,255,.25)"></div>`
      + names.map(([a, b], i) => { const c = cell(i); return `<div class="k-panel" id="@p${i}" data-look="${a}" style="${box(...c)}"><div class="k-abs" style="left:30px;top:${v ? 28 : 22}px;font-size:${v ? 62 : 58}px;font-weight:900;line-height:1.2">${a}</div><div class="k-abs" style="left:32px;top:${v ? 108 : 98}px;font-size:${v ? 30 : 29}px;color:#9fb2cc">${b}</div>${demo[i]}</div>` }).join('')
      + `<div class="k-abs" id="@rail" data-decor="1" style="${v ? box(72, by, 936, 96) : box(112, by, 1696, 112)}border:3px dashed #35507d;border-radius:22px;text-align:center;color:#6f8bb5;font-size:${v ? 34 : 34}px;font-weight:700;line-height:${v ? 88 : 104}px">系统始终掌管</div><div class="k-abs" id="@base" data-look="底座" style="${v ? box(72, by, 936, 96) : box(112, by, 1696, 112)}background:${C.accent};border-radius:22px;transform-origin:0 50%"></div>` + base.map((t, i) => `<div class="k-abs" id="@b${i}" data-decor="1" style="left:${v ? 72 + i * 234 : 112 + i * 424}px;top:${by}px;width:${v ? 234 : 424}px;text-align:center;font-size:${v ? 46 : 50}px;font-weight:900;line-height:${v ? 94 : 110}px">${t}</div>`).join(''),
    js: `${HL}show('said',.12,{y:20});show('rail',.3,{y:40});hide('rail',14.2);for(var i=0;i<4;i++)show('p'+i,.2+i*.08,{y:50,o:.42});show('dot',3.0,{y:0,s:.2});
${on.map((t, i) => { const a = cell(0), b = cell(i); return `${i ? `go('dot',${t - .3},{${v ? `y:${b[1] - a[1]}` : `x:${b[0] - a[0]}`}},.45);` : ''}go('p${i}',${t},{opacity:1},.25);tl.to($('p${i}'),{borderColor:'#5fa0ff',backgroundColor:'#193358',duration:.25},${t});${i < 3 ? `tl.to($('p${i}'),{borderColor:'${C.edge}',backgroundColor:'${C.panel}',duration:.3},${on[i + 1]});` : `tl.to($('p3'),{borderColor:'${C.edge}',backgroundColor:'${C.panel}',duration:.3},13.8);`}` }).join('')}
type('op','report 星舟 3 trend,timeline,media 树林',3.7,5.0);show('ok',5.05,{y:0,s:.8,d:.3,e:'back.out(2)'});
for(var i=0;i<3;i++){show('f'+i,.4,{y:0});tl.to($('f'+i),{borderColor:'#5fa0ff',color:'#ffffff',backgroundColor:'#1b4a8f',duration:.22},6.2+i*.5);show('e'+i,.45,{y:0})}
F.push(function(t){var n=$('wait'),s=t<10.1?'等你确认':'已确认';if(n.textContent!==s){n.textContent=s;n.style.color=t<10.1?'#ffc861':'#8ee0b0'}});tl.to($('e1'),{borderColor:'#ffc861',duration:.2},9.1);tl.to($('e1'),{borderColor:'#2c7a52',duration:.2},10.1);
for(var i=0;i<3;i++)show('u'+i,11.5+i*.38,{y:-50,s:.7,d:.4,e:'back.out(1.6)'});
hide('dot',13.6);tl.fromTo($('base'),{scaleX:0},{scaleX:1,duration:.6,ease:'power3.inOut'},13.75);for(var i=0;i<4;i++)show('b'+i,14.1+i*.3,{y:20,d:.35});`,
    cues: [{ sfx: 'typing', at: 3.7, gain: 0.7, dur: 1.3 }, ...[0, 1, 2].map(i => ({ sfx: 'tick', at: 6.25 + i * .5, gain: 1.2 })), { sfx: 'press', at: 10.1, gain: 1.4 }, ...[0, 1, 2].map(i => ({ sfx: 'pop', at: 11.6 + i * .38, gain: 0.8 })), { sfx: 'whoosh', at: 13.8, gain: 0.8 }], push: 1.01,
  }
}

const local = v => {
  const c = i => v ? [72, 480 + i * 336, 936, 312] : [112 + i * 576, 300, 544, 610]
  const cell = (i, title, note, big, foot) => { const b = c(i); return `<div class="k-panel" id="@p${i}" data-look="${title}" style="${box(...b)}"><div class="k-abs" style="left:40px;top:${v ? 28 : 38}px;font-size:${v ? 40 : 38}px;font-weight:900;white-space:nowrap">${title}</div><div class="k-abs" style="left:40px;top:${v ? 88 : 96}px;font-size:${v ? 28 : 27}px;color:#9fb2cc;white-space:nowrap">${note}</div>${big}${foot}</div>` }
  const pair = (i, old, id) => {
    const w = v ? 856 : 460, y = v ? 236 : 420
    return [`<div class="k-abs" id="@${id}" style="left:${v ? 'auto' : '36px'};${v ? 'right:40px;' : ''}top:${v ? 60 : 170}px;font-size:${v ? 132 : 128}px;font-weight:900;letter-spacing:-.04em;color:#5fa0ff;white-space:nowrap;line-height:1.3"></div>`,
      `<div class="k-abs" style="${box(40, y, w, v ? 30 : 44)}background:#25395c;border-radius:10px" data-shape="1"></div><div class="k-abs" id="@${id}b" data-shape="1" style="${box(40, y, w, v ? 30 : 44)}background:${C.accent};border-radius:10px;transform-origin:0 50%"></div><div class="k-abs" style="${v ? 'left:40px;top:150px' : `left:40px;top:${y + 64}px`};font-size:${v ? 40 : 34}px;color:#9fb2cc;white-space:nowrap">原来 ${old}</div>`]
  }
  const a = pair(0, '2.3 GB', 'm'), b = pair(1, '18 秒', 's')
  const dots = Array.from({ length: 30 }, (_, k) => { const g = v ? 15 : 10, d = v ? 30 : 34, sx = v ? 57 : 46; return `<i class="k-abs" id="@q${k}" style="${box(40 + (k % g) * sx, (v ? 196 : 410) + Math.floor(k / g) * (v ? 48 : 52), d, d)}border-radius:50%;background:${k < 28 ? C.accent : '#3a4f74'}"></i>` }).join('')
  return {
    dark: true,
    html: head(v, [['只用一台<i>普通电脑</i>'], ['只用一台', '<i>普通电脑</i>']])
      + `<div class="k-abs" id="@cpu" data-look="条件" style="${v ? 'right:72px;top:330px' : 'right:112px;top:112px'};border:3px solid #5fa0ff;color:#9cc4ff;border-radius:18px;font-size:${v ? 42 : 40}px;font-weight:900;padding:8px 32px;white-space:nowrap">仅 CPU 运行</div>`
      + cell(0, '模型私有内存', '更换量化格式，免去权重复制', a[0], a[1]) + cell(1, '第一句话的等待', '最慢情况，预热让权重提前就位', b[0], b[1])
      + cell(2, '没见过的说法，选对操作', 'Qwen3 4B，中文小规模测试', `<div class="k-abs" id="@r" style="${v ? 'right:40px;top:60px' : 'left:36px;top:170px'};font-size:${v ? 112 : 128}px;font-weight:900;letter-spacing:-.04em;color:#5fa0ff;white-space:nowrap;line-height:1.3"></div>`, dots),
    js: `${HL}show('cpu',.5,{y:0,s:.8,e:'back.out(1.8)'});for(var i=0;i<3;i++)show('p'+i,.08+i*.09,{y:60,o:.5});
count('m',2.3,.6,4.0,5.3,1,' GB');tl.set($('mb'),{scaleX:1},0);go('p0',3.6,{opacity:1},.3);tl.to($('mb'),{scaleX:.26,duration:1.3,ease:'power3.out'},4.0);
count('s',18,1.8,7.9,9.5,1,' 秒');tl.set($('sb'),{scaleX:1},0);go('p1',6.3,{opacity:1},.3);tl.to($('sb'),{scaleX:.1,duration:1.6,ease:'power3.out'},7.9);
F.push(function(t){var n=$('r'),k=Math.round(28*Math.min(1,Math.max(0,(t-9.1)/1)));var s=t<8.95?'':k+' / 30';if(n.textContent!==s)n.textContent=s;for(var i=0;i<30;i++){$('q'+i).style.opacity=i<28?(i<k?1:.22):(k===28?1:.22)}});go('p2',8.9,{opacity:1},.3);
tl.to($('p0'),{borderColor:'#5fa0ff',duration:.2},3.6);tl.to($('p0'),{borderColor:'${C.edge}',duration:.3},6.3);tl.to($('p1'),{borderColor:'#5fa0ff',duration:.2},6.3);tl.to($('p1'),{borderColor:'${C.edge}',duration:.3},9);tl.to($('p2'),{borderColor:'#5fa0ff',duration:.2},9);`,
    cues: [{ sfx: 'tick', at: 5.2, gain: 1.2 }, { sfx: 'tick', at: 9.4, gain: 1.2 }],
  }
}

const value = v => {
  const c = i => v ? [72, 480 + i * 336, 936, 312] : [112 + i * 576, 300, 544, 610], on = [.35, 2.85, 6.15]
  const mini = (id, x, y, w, h, more = '', text = '') => `<div class="k-abs" data-shape="1" id="@${id}" style="${box(x, y, w, h)}border-radius:12px;${more}">${text}</div>`
  const oy = v ? 40 : 300, ox = v ? 520 : 40, W = v ? 376 : 460
  const art = [
    [0, 1, 2, 3, 4].map(i => mini(`a${i}`, ox + i * W / 5, oy + 20 + (i % 2) * 30, W / 5 - 10, 100, `background:#e4eaf3;border:3px solid #b9c6d9;border-top-width:16px`)).join('') + `<div class="k-abs" id="@ab" data-shape="1" style="${box(ox, oy + 40, W, 92)}border-radius:46px;border:4px solid ${C.accent};background:#fff"><i class="k-abs" style="${box(24, 22, 40, 40)}border-radius:50%;background:${C.accent}"></i><i class="k-abs" style="${box(88, 34, W - 150, 16)}border-radius:8px;background:#b7d3ff"></i></div>`,
    mini('b0', ox, oy + 70, 110, 90, `background:${C.accent};color:#fff;font-size:32px;font-weight:900;text-align:center;line-height:88px`, '能力') + [0, 1, 2].map(i => mini(`b${i + 1}`, ox + W - 170, oy + i * 80, 170, 66, 'background:#fff;border:3px solid #7db1ff;color:#0758cf;font-size:28px;font-weight:900;text-align:center;line-height:58px', ['图表', '表格', '影片'][i])).join('') + `<svg class="k-abs" id="@bl" data-decor="1" style="left:0;top:0" width="${v ? 936 : 540}" height="${v ? 300 : 600}"><path d="M${ox + 110} ${oy + 115}H${ox + W - 230}M${ox + W - 230} ${oy + 33}V${oy + 193}M${ox + W - 230} ${oy + 33}H${ox + W - 170}M${ox + W - 230} ${oy + 113}H${ox + W - 170}M${ox + W - 230} ${oy + 193}H${ox + W - 170}" fill="none" stroke="#7db1ff" stroke-width="5"/></svg>`,
    `<div class="k-abs" id="@c0" data-shape="1" style="${box(ox + W / 2 - 150, oy, 300, 186)}border:8px solid ${C.ink};border-radius:18px;background:#fff"></div><div class="k-abs" id="@c1" data-shape="1" style="${box(ox + W / 2 - 190, oy + 186, 380, 20)}border-radius:0 0 18px 18px;background:${C.ink}"></div><div class="k-abs" id="@c2" style="${box(ox + W / 2 - 110, oy + 62, 220, 62)}border-radius:31px;border:4px solid ${C.accent};background:#e6f0ff;color:#0758cf;font-size:30px;font-weight:900;text-align:center;line-height:52px">意图入口</div>`,
  ]
  const words = [['用户', '少做搬运，专注判断'], ['开发者', '一项能力，多种界面'], ['设备厂商', '入口与数据留在端侧']]
  return {
    html: head(v, [['从来回搬运，到<i>专注判断</i>'], ['从来回搬运，', '到<i>专注判断</i>']])
      + words.map(([a, b], i) => `<div class="k-card" id="@p${i}" data-look="${a}" style="${box(...c(i))}"><div class="k-abs" style="left:40px;top:${v ? 62 : 42}px;font-size:${v ? 72 : 72}px;font-weight:900;line-height:1.2;white-space:nowrap">${a}</div><div class="k-abs" style="left:42px;top:${v ? 172 : 152}px;font-size:${v ? 40 : 40}px;font-weight:700;color:${C.muted};${v ? 'width:440px;line-height:1.4' : 'white-space:nowrap'}">${v ? b.replace('，', '，<br>') : b}</div>${art[i]}</div>`).join(''),
    js: `${HL}for(var i=0;i<3;i++)show('p'+i,.06+i*.08,{y:60,o:.5});${on.map((t, i) => `go('p${i}',${t},{opacity:1},.3);tl.to($('p${i}'),{borderColor:'${C.accent}',y:-10,duration:.3,ease:'power2.out'},${t});${i < 2 ? `tl.to($('p${i}'),{borderColor:'${C.line}',y:0,duration:.3},${on[i + 1]});` : ''}`).join('')}
tl.set($('ab'),{opacity:0},0);for(var i=0;i<5;i++)tl.to($('a'+i),{x:${W / 2}-${W / 5}*(i+.5),scale:.2,opacity:0,duration:.45,ease:'power3.in'},.95+i*.04);tl.fromTo($('ab'),{opacity:0,scale:.5},{opacity:1,scale:1,duration:.45,ease:'back.out(1.6)',immediateRender:false},1.4);
show('b0',.3,{y:0});tl.fromTo($('bl'),{clipPath:'inset(0% 100% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:.6,ease:'power2.inOut'},3.7);for(var i=1;i<4;i++)show('b'+i,4.2+i*.16,{y:0,s:.5,e:'back.out(1.8)',d:.35});
tl.set($('c2'),{opacity:0},0);tl.fromTo($('c2'),{opacity:0,y:-150},{opacity:1,y:0,duration:.55,ease:'power3.out',immediateRender:false},7.3);tl.fromTo($('c0'),{borderColor:'${C.ink}'},{borderColor:'${C.accent}',duration:.3,immediateRender:false},7.75);`,
    cues: [{ sfx: 'whoosh', at: 1, gain: 0.8 }, { sfx: 'pop', at: 4.4, gain: 0.8 }, { sfx: 'lock-click', at: 7.75, gain: 1.2 }],
  }
}

const end = v => {
  const b = v ? [72, 1010, 936, 180] : [410, 660, 1100, 150], W = v ? 1080 : 1920, s = v ? 260 : 190
  return {
    html: `<div class="k-abs" id="@lg" data-brand="1" style="${box(v ? W / 2 - s / 2 : 560, v ? 400 : 200, s, s)}"><svg viewBox="0 0 96 96" width="${s}" height="${s}">${LOGO} fill="${C.ink}"/><circle cx="61" cy="35" r="27" fill="${C.accent}"/><clipPath id="@clip">${LOGO}/></clipPath><circle cx="61" cy="35" r="27" fill="#ffffff" clip-path="url(#@clip)"/></svg></div>`
      + `<div class="k-hl" id="@hl" data-look="标题" style="${v ? `left:0;width:${W}px;top:690px;text-align:center;font-size:170px` : 'left:790px;top:196px;font-size:160px'}">灵犀 OS</div><div class="k-abs" id="@tag" data-look="定位" style="left:0;width:${W}px;top:${v ? 898 : 452}px;text-align:center;font-size:${v ? 62 : 66}px;font-weight:700;color:#0758cf">AI 原生智能体操作系统</div>`
      + `<div class="k-bar" data-shape="1" id="@bar" data-look="语音条" style="${box(...b)}border-radius:${b[3] / 2}px"><div class="k-orb" data-decor="1" style="${box(46, b[3] / 2 - 37, 68, 68)}"></div><div class="k-abs" id="@tx" style="left:${v ? 146 : 170}px;top:0;line-height:${b[3] - 8}px;font-size:${v ? 68 : 70}px;font-weight:900;white-space:nowrap"></div>${wave('@wv', 14, v ? 100 : 170, 80, b[2] - (v ? 140 : 230), b[3] / 2 - 43)}</div>`
      + `<div class="k-abs" id="@note" data-look="说明" style="left:0;width:${W}px;top:${v ? 1262 : 884}px;text-align:center;font-size:${v ? 27 : 24}px;color:${C.muted};line-height:1.6">界面按产品实际画面制作，示例数据。${v ? '<br>' : ''}对话片段取自真实运行录音，等待有剪辑；人声均为合成。</div>`,
    js: `show('lg',0,{y:0,s:.7,d:.45,e:'back.out(1.5)'});show('hl',.05,{y:34,d:.4});show('tag',.3,{y:20});show('bar',.5,{y:40,s:.9,d:.5});type('tx','跟电脑，说事情就好',2.0,3.7);wave('wv',ENV.end,.6);show('note',3.9,{y:0});
F.push(function(t){var a=Math.max(0,t-4);$('bar').style.boxShadow='0 26px '+(80+20*Math.sin(a*2.4)).toFixed(1)+'px rgba(10,108,255,'+(.2+.12*Math.sin(a*2.4)).toFixed(3)+')'});`,
    cues: [{ sfx: 'chime', at: 3.8, gain: 1 }], push: 1.035,
  }
}

// id, seconds, transition in, what is said [file, at, text shown as a caption]
export const FILM = [
  ['s01-hook', 5.2, 'cut', hook, [['n-hook', .25, '每做一次汇报，你都在几个软件之间来回搬运']]],
  ['s02-say', 7.4, 'cut', say, [['u-make', .9]]],
  ['s03-draft', 8.6, 'match', draft, [['n-draft', .4, '话还没说完，草稿已经出现在屏幕上'], ['n-draft2', 4.4, '曲线、节点、影片，都取自你自己的文件']]],
  ['s04-name', 5.8, 'cut', name, [['n-name', .5, '这就是灵犀 OS，AI 原生的智能体操作系统']]],
  ['s05-edit', 10.2, 'cut', edit, [['u-table', .6], ['n-edit', 2.9, '说改哪一页，就只动哪一页'], ['n-edit2', 6.4, '满意了，导出成还能继续编辑的 PPT']]],
  ['s06-talk', 10.6, 'cut', talk, [['talk-s', .5], ['talk-u', .5]]],
  ['s07-check', 12, 'cut', check, [['u-verify', .6], ['n-check', 4.5, '在任何软件里选中一句话，它会翻到原文件的那一行，指出哪里不一致']]],
  ['s08-day', 9.6, 'cut', day, [['u-compare', .5], ['n-day', 2.9, '隔了一夜，资料有更新。它记得昨天那一版，也指得出哪两处变了']]],
  ['s09-arch', 18.2, 'cut', arch, [['n-a0', .3, '一句话的背后，是四个运行时'], ['n-a1', 3.6, '意图，听懂你要什么'], ['n-a2', 5.8, '内容，提前读透你的资料'], ['n-a3', 8.5, '执行，等你点头才动手'], ['n-a4', 11.05, '界面，按照任务现场组装'], ['n-a5', 13.9, '授权、来源和撤销，一直由系统来管']]],
  ['s10-local', 10.8, 'cut', local, [['n-l0', .3, '整套系统，只用一台普通电脑的处理器'], ['n-l1', 3.7, '模型内存，压到 0.6 GB'], ['n-l2', 6.4, '第一句话的等待，从 18 秒降到 1.8 秒']]],
  ['s11-value', 10.2, 'cut', value, [['n-v1', .4, '用户，把时间留给判断'], ['n-v2', 2.9, '开发者写一次能力，到处可用'], ['n-v3', 6.2, '设备厂商，把入口和数据留在自己的终端上']]],
  ['s12-end', 6.4, 'cut', end, [['n-end', .6, '灵犀 OS。跟电脑，说事情就好']]],
]
