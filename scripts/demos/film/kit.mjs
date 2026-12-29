// The parts every shot reuses: type, colour, windows, the sentence bar, the chart. `v` is true for the 9:16 layout.
export const C = { ground: '#f1f4f9', ink: '#0d1b33', accent: '#0a6cff', navy: '#0b1730', panel: '#13233f', edge: '#2a3f63', line: '#d5dde9', muted: '#5b6b82', sky: '#dce8fb', white: '#ffffff', warm: '#d9480f' }
export const SAID = '把星舟半年进展做成三页汇报，加上树林那段视频'
export const RATE = [58.4, 64.2, 71.5, 69.8, 78.6, 82.1, 86.4]
export const STEPS = [['07-02', '立项，确定检索基线', 3], ['08-12', '首版原型通过验收', 4], ['09-23', '识别长文档召回退化', 5], ['10-16', '引入混合检索与重排', 6], ['12-10', '完成端侧版本交付', 7]]

export const tokens = `@font-face{font-family:"Noto Sans SC";src:url("assets/fonts/noto-sans-sc.woff2") format("woff2");font-weight:100 900;font-display:block}
@font-face{font-family:"JetBrains Mono";src:url("assets/fonts/jetbrains-mono.woff2") format("woff2");font-weight:100 800;font-display:block}
:root{--ground:${C.ground};--ink:${C.ink};--accent:${C.accent};--navy:${C.navy};--line:${C.line};--muted:${C.muted}}
.k-all,.k-all *{box-sizing:border-box;margin:0;padding:0}
.k-all{position:absolute;inset:0;overflow:hidden;font-family:"Noto Sans SC",sans-serif;color:${C.ink};font-weight:500;letter-spacing:0;line-height:1.4}
.k-all.dark{color:#fff}
.ground{position:absolute;inset:0;background-color:${C.ground};background-image:linear-gradient(rgba(13,27,51,.035) 2px,rgba(13,27,51,0) 2px),linear-gradient(90deg,rgba(13,27,51,.035) 2px,rgba(13,27,51,0) 2px);background-size:80px 80px}
.dark>.ground{background-color:${C.navy};background-image:linear-gradient(rgba(143,180,230,.05) 2px,rgba(143,180,230,0) 2px),linear-gradient(90deg,rgba(143,180,230,.05) 2px,rgba(143,180,230,0) 2px)}
.stage{position:absolute;inset:0;transform-origin:50% 55%}`

export const components = `.k-abs{position:absolute}.mono{font-family:"JetBrains Mono","Noto Sans SC",monospace}
.k-hl{position:absolute;font-weight:900;letter-spacing:-.025em;line-height:1.16;white-space:nowrap}.k-hl i{font-style:normal;color:${C.accent}}.dark .k-hl i{color:#5fa0ff}.k-hl span{display:block}
.k-card{position:absolute;background:#fff;border:2px solid ${C.line};border-radius:26px;box-shadow:0 18px 50px rgba(13,27,51,.09);overflow:hidden}
.k-panel{position:absolute;background:${C.panel};border:2px solid ${C.edge};border-radius:26px;overflow:hidden}
.k-top{position:absolute;left:0;right:0;top:0;height:54px;background:#e7ecf4;border-bottom:2px solid ${C.line};font-size:25px;font-weight:700;line-height:52px;padding-left:22px;color:#33435c}
.k-src{display:inline-block;background:${C.sky};color:#0758cf;border-radius:9px;padding:3px 13px;font-weight:700;white-space:nowrap}
.dark .k-src{background:#1b3c70;color:#9cc4ff}
.k-me{position:absolute;background:${C.accent};color:#fff;border-radius:30px 30px 8px 30px;font-weight:700;white-space:nowrap}
.k-bar{position:absolute;background:#fff;border:3px solid ${C.accent};box-shadow:0 26px 80px rgba(10,108,255,.2)}
.k-orb{position:absolute;border-radius:50%;background:${C.accent};box-shadow:0 0 0 14px rgba(10,108,255,.14)}
.k-wave{position:absolute;display:flex;align-items:center}.k-wave b{display:block;border-radius:4px;background:${C.accent};transform:scaleY(.1)}
.k-row{position:absolute;white-space:nowrap}`

// A window per tool, each with something of its own inside.
export function tool(i, w, h) {
  const names = ['文件夹', '表格', '会议纪要', '播放器', '演示文稿'], bar = (x, y, l, c = '#c9d3e2', t = 12) => `<div class="k-abs" data-shape="1" style="left:${x}px;top:${y}px;width:${l}px;height:${t}px;border-radius:6px;background:${c}"></div>`
  const inner = [
    () => [0, 1, 2, 3].map(k => `<div class="k-abs" data-shape="1" style="left:${w * .1 + (k % 2) * w * .43}px;top:${78 + (k >> 1) * (h - 90) * .48}px;width:${w * .36}px;height:${(h - 90) * .36}px;border-radius:10px;background:${k ? '#dfe7f3' : C.sky};border-top:14px solid ${k ? '#c3cfe0' : C.accent}"></div>`).join(''),
    () => [0, 1, 2, 3, 4].map(r => [0, 1, 2].map(c => `<div class="k-abs" data-shape="1" style="left:${w * .08 + c * w * .285}px;top:${80 + r * (h - 104) / 5}px;width:${w * .27}px;height:${(h - 104) / 5 - 6}px;background:${r ? (r === 3 && c === 2 ? '#bcd6ff' : '#edf1f7') : '#c9d5e6'}"></div>`).join('')).join(''),
    () => [.8, .62, .74, .5, .7, .4].map((k, r) => bar(w * .1, 88 + r * (h - 110) / 6, w * k, r === 2 ? '#9fc3ff' : '#c9d3e2')).join(''),
    () => `<img alt="" src="assets/forest.jpg" style="position:absolute;left:0;top:54px;width:100%;height:${h - 54}px;object-fit:cover"><div class="k-abs" style="left:${w / 2 - 34}px;top:${h / 2 - 10}px;width:0;height:0;border-left:58px solid #fff;border-top:34px solid rgba(255,255,255,0);border-bottom:34px solid rgba(255,255,255,0)"></div>`,
    () => `<div class="k-abs" data-shape="1" style="left:${w * .08}px;top:80px;width:${w * .84}px;height:${h - 108}px;border:3px dashed #b3c0d3;border-radius:10px"></div>${bar(w * .18, 80 + (h - 108) * .4, w * .64, '#c9d3e2', 20)}${bar(w * .3, 80 + (h - 108) * .6, w * .4)}`,
  ][i]()
  return `<div class="k-top">${names[i]}</div>${inner}`
}

export const windows = v => v
  ? [[72, 500], [552, 500], [72, 830], [552, 830], [312, 1160]].map(([x, y]) => ({ x, y, w: 456, h: 300 }))
  : [0, 1, 2, 3, 4].map(i => ({ x: 112 + i * 345, y: i % 2 ? 480 : 420, w: 316, h: 400 }))

export const toolset = v => windows(v).map((b, i) => `<div class="k-card" id="@w${i}" data-look="窗口${i + 1}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px">${tool(i, b.w, b.h)}</div>`).join('')

// The hit-rate line. `id` gets -p (path), -d0..6 (dots), -t0..6 (values).
export function chart(id, w, h, size, { months = true } = {}) {
  const l = size * 1.6, r = w - size * 1.7, top = size * 1.9, low = h - (months ? size * 2 : 8)
  const pt = RATE.map((y, i) => [l + (r - l) * i / 6, low - (y - 52) / 37 * (low - top)])
  let long = 0
  for (let i = 1; i < 7; i++) long += Math.hypot(pt[i][0] - pt[i - 1][0], pt[i][1] - pt[i - 1][1])
  return `<svg id="${id}" data-len="${long.toFixed(1)}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;left:0;top:0;overflow:visible" font-family="Noto Sans SC">
${[0, 1, 2, 3].map(k => `<line x1="0" x2="${w}" y1="${low - k * (low - top) / 3}" y2="${low - k * (low - top) / 3}" stroke="#dfe5ee" stroke-width="2"/>`).join('')}
<path id="${id}-p" d="M${pt.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${C.accent}" stroke-width="${Math.max(4, size / 5)}" stroke-linejoin="round" stroke-dasharray="${long.toFixed(1)}" stroke-dashoffset="${long.toFixed(1)}"/>
${pt.map(([x, y], i) => `<g id="${id}-d${i}"><circle cx="${x}" cy="${y}" r="${size * .3}" fill="${i === 6 ? C.accent : '#fff'}" stroke="${C.accent}" stroke-width="${Math.max(3, size / 7)}"/><text x="${x}" y="${y - size * .75}" text-anchor="middle" font-size="${i === 6 ? size * 1.3 : size}" font-weight="700" fill="${C.ink}">${RATE[i]}</text></g>${months ? `<text x="${x}" y="${h - size * .35}" text-anchor="middle" font-size="${size * .9}" fill="${C.muted}">${i + 6}月</text>` : ''}`).join('')}</svg>`
}

export const wave = (id, n, w, h, x, y) => `<div class="k-wave" id="${id}" data-decor="1" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;gap:${(w / n * .42).toFixed(1)}px">${'<b style="width:' + (w / n * .58).toFixed(1) + 'px;height:' + h + 'px"></b>'.repeat(1)}</div>`.replace(/<b [^>]*><\/b>/, m => m.repeat(n))

export const LOGO = `<path d="M36 32C58.500 32 64 37.500 64 60S58.500 88 36 88 8 82.500 8 60 13.500 32 36 32Z"`

// Runs in every shot. One paused timeline; anything computed per frame goes through frame().
export const runtime = `var tl=gsap.timeline({paused:true}),F=[];
function $(i){return document.getElementById(P+'-'+i)}
function show(i,t,o){o=o||{};if(t<.32&&!o.e){o={x:o.x,y:o.y,s:o.s,o:o.o,d:.34,e:'expo.out'};t*=.35}tl.fromTo($(i),{opacity:0,x:o.x||0,y:o.y===undefined?30:o.y,scale:o.s||1},{opacity:o.o===undefined?1:o.o,x:0,y:0,scale:1,duration:o.d||.45,ease:o.e||'power3.out'},t)}
function go(i,t,to,d,e){to.duration=d||.5;to.ease=e||'power3.inOut';tl.to($(i),to,t)}
function hide(i,t,d){tl.to($(i),{opacity:0,duration:d||.25,ease:'power2.in'},t)}
function line(i,t,d){var s=$(i),n=+s.dataset.len;tl.fromTo($(i+'-p'),{strokeDashoffset:n},{strokeDashoffset:0,duration:d,ease:'power1.inOut'},t);for(var k=0;k<7;k++)tl.fromTo($(i+'-d'+k),{opacity:0},{opacity:1,duration:.2},t+d*k/6.4)}
function type(i,text,a,b){var n=$(i);F.push(function(t){var k=Math.round(text.length*Math.min(1,Math.max(0,(t-a)/(b-a))));var s=text.slice(0,k);if(n.textContent!==s)n.textContent=s})}
function count(i,a,b,t0,t1,p,s){var n=$(i);F.push(function(t){var k=Math.min(1,Math.max(0,(t-t0)/(t1-t0)));k=1-Math.pow(1-k,3);var q=(a+(b-a)*k).toFixed(p)+(s||'');if(n.textContent!==q)n.textContent=q})}
function wave(i,env,at,idle){var b=$(i).children,n=b.length;F.push(function(t){var f=(t-at)*30;for(var k=0;k<n;k++){var e=0,j=Math.round(f-Math.abs(k-n/2)*.9);if(j>=0&&j<env.length)e=env[j];var a=Math.max(idle===undefined?.07:idle,Math.min(1,e*(.62+.38*Math.sin(k*1.7+t*9))));b[k].style.transform='scaleY('+a.toFixed(3)+')'}})}
function finish(d,push){tl.fromTo($('stage'),{scale:1},{scale:push||1.022,duration:d,ease:'none'},0);
function r(t){for(var i=0;i<F.length;i++)F[i](t)}r(0);tl.to({k:0},{k:1,duration:d,ease:'none',onUpdate:function(){r(tl.time())}},0);
var draw=tl.render;tl.render=function(){var q=draw.apply(tl,arguments);r(tl.time());return q};window.__timelines[ID]=tl}`
