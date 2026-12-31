import {matchMedia, mediaIntent, mediaTimeline} from './media.js';

// Pictures, film and speech answer in kind: a moment is shown, and its own sound does the talking.
const HEAR = /说了?什么|说的(?:是)?什么|讲了?什么|声音|放一下|放给我|播放|听一?听|听一下/;
const LIKE = /像|相似|类似|出现在|哪[一]?段|哪个视频/;
const SAID = /(?:提到|提过|说到|说过|讲到|讲过|聊到|聊过)(?:了|过)?\s*/;
const pad = n => String(Math.floor(n)).padStart(2, '0');
export const clock = s => `${Math.floor(s / 60)}:${pad(s % 60)}`;
const spoken = s => s < 1 ? '开头' : s < 60 ? `第 ${Math.round(s)} 秒` : `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒`;
const base = item => item.source.split('/').at(-1).replace(/\.\w+$/, '');
const topic = text => text.replace(/[\s\p{P}]/gu, '').replace(/^(?:有没有|帮我|请|找一?下|找到|找|我想看|想看|看看)+/, '')
  .replace(/的?(?:视频|照片|图片|画面|片段|镜头|录音).*$|(?:里|中)?(?:都)?说了什么.*$/, '').slice(0, 24);

export const mediaKey = item => `${item.id}:@${item.start}`;
export function mediaReference(item) {
  const cue = item.speech?.map(c => c.text).join(' ') || '';
  return {key: mediaKey(item), id: item.id, hash: item.hash, source: item.source, media: item.kind, start: item.start, end: item.end,
    at: item.kind === 'image' ? '' : clock(item.start), label: cue || item.label, basis: item.basis};
}

export class MediaSearch {
  #turn = Promise.resolve();
  constructor(space) { this.space = space; }
  get docs() { return [...this.space.docs.values()].filter(d => !d.media || this.space.catalog.get(d.id)?.allowed); }
  get ready() { return !!this.space.media && this.docs.some(d => d.media); }

  // One text encoding at a time: a guess made mid-sentence must not starve the final question.
  find(query) {
    const run = () => matchMedia(query, this.docs, this.space.media);
    return this.#turn = this.#turn.then(run, run).then(hits => hits.length || /[:：]/.test(query) ? this.settle(hits) : this.described(query));
  }
  // The picture model is released after 30 idle seconds. An open conversation keeps it, so a question never waits for a load.
  #warmed = 0;
  warm() {
    if (!this.ready || Date.now() - this.#warmed < 15_000) return;
    this.#warmed = Date.now();
    void this.find(`风光${this.#warmed % 9973}`).catch(() => {});
  }
  timeline(item) { return item.kind === 'image' ? [] : mediaTimeline(item, this.docs); }
  // People remember the gist of a line, not its wording. The longest shared run has to be most of what was asked.
  nearly(words) {
    const shared = text => { for (let n = words.length; n >= 2; n--) for (let i = 0; i + n <= words.length; i++) if (text.includes(words.slice(i, i + n))) return n; return 0; };
    const out = this.docs.filter(d => d.media && d.media.kind !== 'image').flatMap(d => this.timeline({id: d.id, hash: d.hash, kind: d.media.kind}))
      .map(shot => ({shot, n: Math.max(0, ...(shot.speech || []).map(c => shared(c.text.replace(/[\s\p{P}]/gu, ''))))})).filter(x => x.n >= Math.max(2, words.length * .6)).sort((a, b) => b.n - a.n);
    return out.slice(0, 5).map(({shot}) => ({...shot, basis: 'speech'}));
  }
  // A moment kept from an earlier conversation, if the file is still the same one and still allowed.
  locate({id, hash, start}) {
    const doc = this.docs.find(d => d.media && d.id === id && d.hash === hash);
    if (!doc) return null;
    const base = {id, hash, source: doc.name, kind: doc.media.kind, duration: doc.media.duration};
    if (base.kind === 'image') return {...base, start: 0, end: 0, label: doc.media.scenes[0]?.label || doc.name, speech: [], basis: 'vision'};
    const shot = this.timeline(base).find(s => s.start === start);
    return shot ? {...shot, basis: 'vision'} : null;
  }
  // A match by voice and a match by picture meet on the same shot.
  settle(hits) {
    const out = new Map();
    for (const hit of hits) {
      const shot = this.timeline(hit).find(s => s.start <= hit.start + .05 && hit.start < s.end);
      const item = shot ? {...shot, basis: hit.basis, score: hit.score} : hit;
      if (!out.has(mediaKey(item))) out.set(mediaKey(item), item);
    }
    return [...out.values()];
  }
  // What the picture model wrote down while the computer was idle, for scenes the search vector missed.
  described(query) {
    const wanted = topic(query), notes = wanted.length > 1 && this.space.insight?.captions() || [];
    const mine = [...new Set(wanted.replace(/[的了在有个张段幅]/g, ''))];
    return notes.map(n => ({n, hit: mine.filter(c => n.text.includes(c)).length / (mine.length || 1)})).filter(x => mine.length > 1 && x.hit >= .7).sort((a, b) => b.hit - a.hit).slice(0, 6)
      .map(({n}) => this.locate(n)).filter(Boolean);
  }
  similar(item) {
    const vectorOf = (doc, start) => doc?.media?.scenes.find(s => s.start === start)?.vector;
    const from = vectorOf(this.space.docs.get(item.id), item.start);
    if (!from) return [];
    return this.docs.filter(d => d.media && d.id !== item.id).flatMap(doc => doc.media.scenes.map(scene => ({doc, scene,
      score: scene.vector.reduce((sum, v, i) => sum + v * from[i], 0)}))).filter(x => x.score >= .8).sort((a, b) => b.score - a.score).slice(0, 5)
      .map(({doc, scene, score}) => {
        const shot = doc.media.kind === 'image' ? {id: doc.id, hash: doc.hash, source: doc.name, kind: 'image', duration: 0, start: scene.start, end: scene.end, label: scene.label, speech: []} :
          this.timeline({id: doc.id, hash: doc.hash, kind: doc.media.kind}).find(s => s.start === scene.start);
        return {...shot, basis: 'similar', score};
      });
  }
}

const quote = item => item.speech?.length ? [{text: `“${item.speech.map(c => c.text).join(' ')}”`, media: item,
  clip: {start: Math.max(0, item.speech[0].start - .12), end: item.speech.at(-1).end + .2}}] : [{text: '这一段没有人说话。', media: item}];
const where = item => item.kind === 'image' ? `照片 ${base(item)}` : `${base(item)} 的${spoken(item.start)}`;

// Returns {say, media, persist} or null when the sentence is not about pictures or sound.
export async function mediaStep(text, {search, target, scene, deictic}) {
  if (!search?.ready) return null;
  // Without a hand on the screen, "this" is the shot being shown.
  const pointed = !deictic ? null : target?.basis !== undefined ? target : target ? null : scene?.media?.active || null;
  const turn = scene?.media && /(下|后|上|前)一?(?:段|个镜头|个画面|处)/.exec(text);
  if (turn) {
    const shots = search.timeline(scene.media.active), at = shots.findIndex(s => mediaKey(s) === mediaKey(scene.media.active));
    const next = shots[at + (/[下后]/.test(turn[1]) ? 1 : -1)];
    return next ? {say: quote(next), media: {...scene.media, active: next}} : {say: [{text: '已经到头了。'}], media: scene.media};
  }
  if (pointed && LIKE.test(text)) {
    const hits = search.similar(pointed);
    if (!hits.length) return {say: [{text: '没有找到足够相似的画面。', media: pointed}], media: scene.media};
    return {say: [{text: `最像的是 ${where(hits[0])}。`, media: hits[0]}, {text: '这是看起来像，不代表是同一个地方。'}],
      media: {title: `和 ${base(pointed)} 相似`, active: hits[0], hits, extra: [pointed]}};
  }
  if (pointed && (HEAR.test(text) || /呢|是什么|怎么样/.test(text)))
    return {say: quote(pointed), media: {...scene.media, active: pointed}};
  if (scene?.media && HEAR.test(text) && topic(text).length < 2) return {say: quote(scene.media.active), media: scene.media};

  const said = SAID.exec(text);
  if (said) {
    const words = text.slice(said.index + said[0].length).replace(/[\s\p{P}]|的(?:人|视频|片段).*$/gu, '');
    if (words.length < 2) return null;
    const exact = await search.find('语音：' + words), hits = exact.length ? exact : search.nearly(words);
    if (!hits.length) return {say: [{text: `转写里没有人提到“${words}”。`}], media: scene?.media};
    return {say: [{text: `在 ${where(hits[0])}。`, media: hits[0]}, ...quote(hits[0])], media: {title: `“${words}”`, active: hits[0], hits, extra: []}, ...exact.length ? {persist: '语音：' + words} : {}};
  }
  const add = scene && /^把(.+?)(?:也|都)?(?:放|加)(?:进来|上来|一起|到一起)/.exec(text);
  if (add && !/这/.test(add[1])) {
    const [hit] = await search.find(add[1]);
    if (!hit) return null;
    const media = scene.media || {title: '', active: hit, hits: [hit], extra: []};
    return {say: [{text: `放进来了，${where(hit)}。`, media: hit}], keep: true,
      media: {...media, extra: [...media.extra.filter(x => mediaKey(x) !== mediaKey(hit)), hit].slice(-4)}};
  }
  if (!mediaIntent(text) && !/夜景|风景|镜头|长什么样/.test(text) && !(scene?.media && /^(?:有没有|找|看看|换成|那)/.test(text))) return null;
  const hits = await search.find(text);
  if (!hits.length) return {say: [{text: '没有找到这样的画面。'}], media: scene?.media};
  const [first] = hits, others = hits.length - 1;
  return {say: [{text: `找到了，${where(first)}。`, media: first}, ...HEAR.test(text) ? quote(first) : others ? [{text: `另外还有 ${others} 处。`}] : []],
    media: {title: topic(text) || '画面', active: first, hits, extra: []}, persist: text};
}

export function mediaBlocks({active, hits, extra}, search) {
  const blocks = [], shots = search.timeline(active), why = new Map(hits.map(h => [mediaKey(h), h.basis]));
  if (active.kind !== 'image') blocks.push({id: 'film', type: 'film', span: 12, file: {id: active.id, hash: active.hash, source: active.source, duration: active.duration},
    active: mediaKey(active), segments: shots.map(s => ({...mediaReference(s), basis: why.get(mediaKey(s)) || 'shot', hit: why.has(mediaKey(s)), cues: s.speech.map(({start, end, text}) => ({start, end, text}))}))});
  const rest = [...active.kind === 'image' ? [active] : [], ...extra, ...hits.filter(h => h.id !== active.id)];
  const unique = [...new Map(rest.map(item => [mediaKey(item), item])).values()].slice(0, 4);
  if (unique.length) blocks.push({id: 'gallery', type: 'gallery', span: 12, lead: active.kind === 'image' && unique.length === 1, items: unique.map(mediaReference)});
  return blocks;
}
