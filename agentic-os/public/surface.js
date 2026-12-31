// The dynamic surface: a fixed set of trusted components arranged by a data-only description.
const el = (tag, text = '', cls = '') => { const node = document.createElement(tag); node.textContent = text; if (cls) node.className = cls; return node; };
const NS = 'http://www.w3.org/2000/svg';
export const place = ref => `${ref.source.split('/').at(-1)}${ref.media ? ref.at && ' ' + ref.at : ':' + ref.line}`;
const mediaUrl = ({id, hash}) => '/api/canvas/media?' + new URLSearchParams({id, hash});
const basisName = {vision: '画面相符', speech: '说到了', subtitle: '字幕', similar: '画面相似', filename: '文件名'};

export class Surface {
  #host; #onPoint; #refs = new Map();
  #film = null; #sheets = new Map(); #spec = null;
  constructor(host, onPoint) {
    this.#host = host;
    this.#onPoint = onPoint;
    // Pointing is hovering or clicking a piece of data, never a screen coordinate.
    // The surface may rearrange under a resting hand while its owner is still speaking. That is not
    // a new gesture, so only real movement counts, and never over a surface that is still a guess.
    host.addEventListener('pointermove', event => { if (event.movementX || event.movementY) this.#touch(event, false); }, {passive: true});
    host.addEventListener('click', event => this.#touch(event, true));
  }
  #touch(event, held) {
    const node = event.target.closest('[data-key]');
    if (node && !this.#host.hasAttribute('data-draft')) this.#onPoint(this.#refs.get(node.dataset.key), held);
  }
  #item(node, ref) {
    node.dataset.key = ref.key;
    node.title = ref.media ? place(ref) : `${ref.source} · 第 ${ref.line} 行`;
    this.#refs.set(node.dataset.key, ref);
    return node;
  }

  #trend({series, unit}) {
    const all = series.flatMap(s => s.points), months = [...new Set(all.map(p => p.month))].sort();
    const low = Math.min(...all.map(p => p.value)), range = Math.max(...all.map(p => p.value)) - low || 1;
    const x = p => (months.indexOf(p.month) + .5) / months.length * 100, y = p => 86 - (p.value - low) / range * 68;
    const box = el('div', '', 'plot'), svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    box.append(svg);
    series.forEach(({name, points}, n) => {
      const line = document.createElementNS(NS, 'polyline');
      line.setAttribute('points', points.map(p => `${x(p)},${y(p)}`).join(' '));
      line.style.stroke = `var(--c${n * 2 + 1})`;
      svg.append(line);
      for (const p of points) {
        const dot = this.#item(el('button', '', 'dot'), p);
        dot.type = 'button';
        dot.setAttribute('aria-label', `${name} ${p.name} ${p.value}${unit}`);
        dot.style.cssText = `left:${x(p)}%;top:${y(p)}%;--tone:var(--c${n * 2 + 1})`;
        dot.append(el('b', String(p.value)));
        box.append(dot);
      }
    });
    const axis = el('div', '', 'axis');
    for (const m of months) axis.append(el('span', `${Number(m.slice(5))}月`));
    const out = [box, axis];
    if (series.length > 1) {
      const legend = el('div', '', 'legend');
      series.forEach(({name}, n) => { const item = el('span', name); item.style.setProperty('--tone', `var(--c${n * 2 + 1})`); legend.append(item); });
      out.unshift(legend);
    }
    box.classList.toggle('many', series.length > 1);
    return out;
  }
  #list({items}) {
    return items.map(item => {
      const row = this.#item(el('button', '', 'item'), item);
      row.type = 'button';
      if (item.when) row.append(el('time', item.when));
      row.append(el('span', item.label));
      if (item.tag) row.append(el('em', item.tag));
      row.append(el('small', `${item.source.split('/').at(-1)}:${item.line}`));
      return row;
    });
  }
  // Finished reading. Every sentence carries the lines it rests on; a judgement never looks like a fact.
  #brief({goal, changes, stale, lines, revised, writing}) {
    const head = el('p', [goal, ...changes].join('　·　'), 'asked'), list = el('ol', '', 'lines');
    for (const [i, {text, sure, refs}] of lines.entries()) {
      const row = el('li'), body = el('div');
      if (i === 0) row.className = 'lead';
      body.append(el('span', text), ...sure ? [] : [el('em', '推断')]);
      const from = el('div', '', 'from');
      for (const ref of refs) { const chip = this.#item(el('button', `${ref.source.split('/').at(-1)}:${ref.line}`), ref); chip.type = 'button'; from.append(chip); }
      row.append(body, from);
      list.append(row);
    }
    return [...stale ? [el('p', `${stale.map(n => n.split('/').at(-1)).join('、')} 已经改过，这份结果是按旧内容写的。说「重做」就更新。`, 'stale')] : [], head, list, el('p', writing ? '还在写。每一句都先核对过原文才出现。' : `${lines.filter(l => !l.sure).length ? '标「推断」的是模型的判断，不是原文。' : '每一句都能对上原文。'}${revised ? '说「撤销」回到上一稿。' : ''}`, 'fine')];
  }
  #changes({items, stale, waiting}) {
    const names = {new: '新资料', changed: '改过', gone: '不在了'};
    return [...items.map(item => {
      const row = el('div', '', 'moved'), head = el('div', '', 'row');
      head.append(el('em', names[item.kind]), el('strong', item.name.split('/').at(-1)));
      row.append(head, ...item.lines.map(line => {
        const node = this.#item(el('button', '', 'item'), line.refs[0]);
        node.type = 'button';
        if (line.before) node.append(el('s', line.before));
        node.append(el('span', line.text));
        return node;
      }));
      return row;
    }), ...stale.map(({title, names: from}) => el('p', `“${title}”用到的 ${from.map(n => n.split('/').at(-1)).join('、')} 有变化，说「重做」就更新。`, 'stale')), ...waiting ? [el('p', `还有 ${waiting} 份复核等你看，说「有什么要我看的」。`)] : []];
  }
  #compare({items: [a, b]}) {
    const delta = Number((b.value - a.value).toFixed(2)), side = item => {
      const node = this.#item(el('button', '', 'side'), item);
      node.type = 'button';
      node.append(el('small', item.name), el('strong', `${item.value}${item.unit}`));
      return node;
    };
    return [side(a), el('div', `${delta > 0 ? '+' : ''}${delta}`, 'delta'), side(b)];
  }

  // One player per file. A new question moves its playhead; it is not loaded again.
  #cinema({file, active, segments}) {
    const key = file.id + file.hash;
    if (this.#film?.key !== key) {
      const video = el('video');
      Object.assign(video, {src: mediaUrl(file), playsInline: true, preload: 'auto', muted: true});
      video.setAttribute('aria-label', file.source);
      this.#film = {key, video, active: null};
      video.addEventListener('timeupdate', () => { if (this.#film?.video === video) this.#tick(); });
      video.addEventListener('loadedmetadata', () => { if (this.#film?.video === video) this.#seek(); });
    }
    const film = this.#film, stage = el('div', '', 'screen'), strip = el('div', '', 'strip');
    film.segments = segments;
    film.words = el('p', '', 'words');
    film.badge = el('span', '', 'badge');
    film.head = el('i', '', 'head');
    stage.append(film.video, film.badge, film.words);
    for (const segment of segments) {
      const shot = this.#item(el('button', '', 'shot'), segment), still = el('video');
      shot.type = 'button';
      shot.style.flexGrow = segment.end - segment.start;
      shot.toggleAttribute('data-hit', segment.hit);
      shot.toggleAttribute('data-active', segment.key === active);
      shot.setAttribute('aria-label', `${segment.at} ${segment.label}`);
      Object.assign(still, {src: `${mediaUrl(file)}#t=${segment.start + .6}`, muted: true, preload: 'metadata', tabIndex: -1});
      shot.append(still, el('time', segment.at), el('span', segment.label));
      strip.append(shot);
    }
    strip.append(film.head);
    const next = segments.find(s => s.key === active) || segments[0];
    if (film.active !== next.key) { film.active = next.key; film.segment = next; this.#seek(); }
    else film.segment = next;
    return [stage, strip];
  }
  #seek() {
    const {video, segment, clip} = this.#film;
    if (clip || video.readyState < 1) return;
    video.currentTime = segment.start + .05;
    void video.play().catch(() => {});
  }
  #tick() {
    if (!this.#film) return;
    const {video, segment, segments, words, badge, head, clip} = this.#film, now = video.currentTime;
    if (!clip && (now >= segment.end - .08 || now < segment.start - .3)) this.#seek();
    const cue = segments.flatMap(s => s.cues).find(c => c.start - .1 <= now && now <= c.end + .2);
    words.textContent = cue?.text || '';
    words.toggleAttribute('data-live', !!clip);
    badge.textContent = `${segment.at}　${basisName[segment.basis] || '片段'}`;
    head.style.left = `${(now - segments[0].start) / (segments.at(-1).end - segments[0].start) * 100}%`;
  }
  // The recording itself answers. The caller owns volume, so speech and film duck and stop alike.
  clip({start, end}, connect) {
    const film = this.#film;
    if (!film) return {done: Promise.resolve(), stop() {}};
    const {video} = film, token = film.clip = {};
    let finish;
    const done = new Promise(resolve => { finish = resolve; });
    const stop = () => {
      if (film.clip !== token) return finish();
      film.clip = null;
      video.pause();
      video.muted = true;
      clearInterval(watch);
      finish();
    };
    connect(video);
    const watch = setInterval(() => { this.#tick(); if (video.currentTime >= end || video.ended) stop(); }, 40);
    video.pause();
    video.currentTime = start;
    video.muted = false;
    video.play().catch(stop);
    return {done, stop};
  }
  holds(ref) { return !!ref?.media && this.#film?.key === ref.id + ref.hash; }

  #gallery({items, lead}) {
    const grid = el('div', '', lead ? 'frames lead' : 'frames');
    for (const item of items) {
      const frame = this.#item(el('button', '', 'frame'), item), view = el(item.media === 'image' ? 'img' : 'video');
      frame.type = 'button';
      if (item.media === 'image') view.alt = item.label;
      else Object.assign(view, {muted: true, preload: 'metadata', tabIndex: -1});
      view.src = mediaUrl(item) + (item.media === 'image' ? '' : `#t=${item.start + .6}`);
      frame.append(view, el('span', place(item)));
      grid.append(frame);
    }
    return [grid];
  }

  #board({cards}) {
    const grid = el('div', '', 'cards');
    for (const card of cards) {
      const node = el('div', '', `card ${card.type}`);
      if (card.type === 'trend' && card.points?.length) {
        const low = Math.min(...card.points), range = Math.max(...card.points) - low || 1, svg = document.createElementNS(NS, 'svg'), line = document.createElementNS(NS, 'polyline');
        svg.setAttribute('viewBox', '0 0 100 40');
        svg.setAttribute('preserveAspectRatio', 'none');
        line.setAttribute('points', card.points.map((v, i) => `${i / (card.points.length - 1 || 1) * 100},${36 - (v - low) / range * 32}`).join(' '));
        svg.append(line);
        node.append(el('small', card.title), el('strong', `${card.points.at(-1)}${card.unit}`), svg);
      } else if (card.type === 'media') {
        const view = el(card.kind === 'image' ? 'img' : 'video');
        if (card.kind === 'image') view.alt = card.title; else Object.assign(view, {muted: true, preload: 'metadata', tabIndex: -1});
        view.src = mediaUrl(card) + (card.kind === 'image' ? '' : `#t=${card.start + .6}`);
        node.append(view, el('p', card.speech || card.title));
      } else node.append(el('small', card.title || (card.type === 'note' ? '笔记' : '')), el('p', card.text || ''));
      grid.append(node);
    }
    return [grid];
  }
  #review({metric, before, value, unit, op, limit, source, text}) {
    const now = el('strong', `${value}${unit}`), row = el('div', '', 'change');
    if (before !== undefined) row.append(el('s', `${before}${unit}`));
    row.append(now, el('span', `${op === 'lt' ? '低于' : '高于'}门槛 ${limit}${unit}`));
    return [el('h2', metric), row, el('pre', text), el('small', source)];
  }

  // A page is drawn once and shown twice: on the stage and, scaled by its own width, in the strip.
  #sheet(page, total, live) {
    const {body} = page, sheet = el('article', '', `sheet ${body.type}`), head = el('header', '', ''), line = el('h3', page.line), foot = el('footer');
    const [first] = page.refs;
    if (first) this.#item(line, first);
    head.append(el('span', page.title), ...page.edited ? [el('em', '已改写')] : []);
    const view = el('div', '', 'body');
    if (body.type === 'trend') view.append(...this.#trend(body));
    else if (body.type === 'list') view.append(...this.#list(body));
    else if (body.type === 'table') {
      const table = el('table'), row = el('tr');
      row.append(...body.columns.map((c, i) => { const cell = el('th', c); if (body.numeric?.includes(i)) cell.className = 'n'; return cell; }));
      table.append(row, ...body.rows.map(r => {
        const line = this.#item(el('tr'), r);
        line.append(...r.cells.map((c, i) => el('td', c, `${body.numeric?.includes(i) ? 'n' : ''}${r.down && i === 2 ? ' down' : ''}`.trim())));
        return line;
      }));
      view.append(table);
    } else {
      const {item} = body, shot = this.#item(el('figure'), item), media = el(item.media === 'image' ? 'img' : 'video');
      if (item.media === 'image') media.alt = item.label;
      else Object.assign(media, {muted: true, playsInline: true, preload: live ? 'auto' : 'metadata', tabIndex: -1});
      media.src = mediaUrl(item) + (item.media === 'image' ? '' : `#t=${item.start + .6}`);
      if (live && item.media !== 'image') media.addEventListener('timeupdate', () => { if (media.currentTime >= item.end - .1) media.currentTime = item.start; });
      if (live && item.media !== 'image') void media.play().catch(() => {});
      shot.append(media);
      view.append(shot);
    }
    foot.append(el('span', [...new Set(page.refs.map(place))].join(' · ')), el('span', `${page.n} / ${total}`));
    sheet.append(head, line, view, foot);
    return sheet;
  }
  #report({pages, at}) {
    const stage = el('div', '', 'stage'), strip = el('div', '', 'pages'), now = pages[at] || pages[0], seen = this.#sheets;
    const look = page => JSON.stringify([page.look, page.line, page.body]);
    stage.append(this.#sheet(now, pages.length, true));
    if (seen.size && seen.has(now.id) && seen.get(now.id) !== look(now)) stage.classList.add('changed');
    let fresh = 0;
    for (const page of pages) {
      const thumb = el('button', '', 'thumb'), small = this.#sheet(page, pages.length, false);
      thumb.type = 'button';
      small.inert = true;
      thumb.setAttribute('aria-label', `第 ${page.n} 页 ${page.title}`);
      thumb.toggleAttribute('data-active', page === now);
      if (!seen.has(page.id)) { thumb.classList.add('new'); thumb.style.animationDelay = `${fresh++ * 130}ms`; }
      thumb.onclick = event => { event.stopPropagation(); this.page(page.n - 1); this.onPage?.(page.n - 1); };
      thumb.append(small, el('small', String(page.n)));
      strip.append(thumb);
    }
    this.#sheets = new Map(pages.map(page => [page.id, look(page)]));
    return [stage, strip];
  }
  page(at) {
    const block = this.#spec?.blocks.find(b => b.type === 'report');
    if (!block || block.at === at || !block.pages[at]) return;
    block.at = at;
    this.render(this.#spec, this.#host.hasAttribute('data-draft'));
  }
  #diff({unit, before, after, rows}) {
    const table = el('table'), head = el('tr');
    head.append(el('th'), el('th', before, 'n'), el('th', after, 'n'), el('th', '变化', 'n'));
    table.append(head, ...rows.map(r => {
      const row = this.#item(el('tr', '', r.changed ? 'moved' : ''), r), delta = r.before === null ? '新增' : r.changed ? `${r.after > r.before ? '+' : ''}${Number((r.after - r.before).toFixed(2))}` : '';
      row.append(el('td', r.name), el('td', r.before === null ? '—' : `${r.before}${unit}`, 'n was'), el('td', `${r.after}${unit}`, 'n'), el('td', delta, 'n'));
      return row;
    }));
    return [table];
  }
  #check({text, rows}) {
    const quote = el('blockquote', text), out = [quote];
    for (const r of rows) {
      const row = el('button', '', `claim ${r.ok ? 'ok' : 'bad'}`);
      row.type = 'button';
      if (r.key) this.#item(row, r);
      const said = el('div'), real = el('div');
      said.append(el('small', '选中的文字'), el('strong', r.said));
      real.append(el('small', r.key ? place(r) : '资料'), el('strong', r.actual));
      row.append(el('span', r.name), said, real, el('b', r.verdict));
      out.push(row);
    }
    return out;
  }

  // Blocks keep their identity, so a changed request moves the surface instead of replacing it.
  render(spec, draft = false) {
    const before = new Map([...this.#host.querySelectorAll('.block')].map(node => [node.dataset.id, node.getBoundingClientRect()]));
    this.#host.toggleAttribute('data-draft', draft);
    this.#refs.clear();
    this.#spec = spec;
    if (!spec.blocks.some(b => b.type === 'report')) this.#sheets.clear();
    const title = el('h1', spec.title);
    const blocks = spec.blocks.map(block => {
      const node = el('section', '', `block ${block.type}${block.span < 6 ? ' narrow' : ''}`);
      node.dataset.id = block.id;
      node.style.setProperty('--span', block.span);
      if (block.title) node.append(el('h2', block.title));
      node.append(...{trend: b => this.#trend(b), list: b => this.#list(b), compare: b => this.#compare(b), film: b => this.#cinema(b), gallery: b => this.#gallery(b), board: b => this.#board(b), review: b => this.#review(b), report: b => this.#report(b), diff: b => this.#diff(b), check: b => this.#check(b), brief: b => this.#brief(b), changes: b => this.#changes(b)}[block.type](block));
      return node;
    });
    const film = this.#film;
    if (film && !spec.blocks.some(b => b.type === 'film')) { film.video.pause(); this.#film = null; }
    this.#host.replaceChildren(title, ...blocks);
    // Moving a playing element pauses it.
    if (this.#film?.video.paused && !this.#film.clip) void this.#film.video.play().catch(() => {});
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const node of blocks) {
      const old = before.get(node.dataset.id), now = node.getBoundingClientRect();
      const from = old ? {transform: `translate(${old.x - now.x}px, ${old.y - now.y}px) scale(${old.width / now.width}, ${old.height / now.height})`, transformOrigin: '0 0'} :
        {opacity: 0, transform: 'translateY(14px) scale(.985)'};
      if (!old || Math.abs(old.width - now.width) + Math.abs(old.x - now.x) + Math.abs(old.y - now.y) > 2)
        node.animate([from, {opacity: 1, transform: 'none', transformOrigin: '0 0'}], {duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)'});
    }
  }
  mark(name, ref) {
    const key = ref?.key;
    for (const node of this.#host.querySelectorAll('[data-key]')) node.toggleAttribute(name, !!key && node.dataset.key === key);
  }
}
