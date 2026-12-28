import {randomUUID} from 'node:crypto';
import {mediaKey, mediaReference, clock} from './talk-media.js';

// A report is a list of page descriptions over rows the person has authorized. Pages are drawn from those
// rows every time, so a page can change its look without its neighbours moving, and no figure is stored twice.
const n2 = value => Number(value.toFixed(2)).toString();
const month = item => Number(item.date?.slice(5, 7)) || 0;
const tidy = label => label.replace(/[。.;；\s]+$/, '');
const day = item => `${month(item)} 月${item.date.length > 7 ? ` ${Number(item.date.slice(8, 10))} 日` : ''}`;
const show = item => `${n2(item.value)}${item.unit}`;
const ref = item => item.basis !== undefined ? mediaReference(item) : {key: `${item.id}:${item.line}`, id: item.id, hash: item.hash, line: item.line, source: item.source, date: item.date || '',
  label: item.kind === 'trend' ? `${item.metric} ${show(item)}` : item.label};
const ORDER = ['trend', 'timeline', 'evidence', 'table'];
export const page = (kind, extra = {}) => ({id: randomUUID().slice(0, 8), kind, ...extra});

const has = (kind, held) => kind === 'trend' || kind === 'table' ? held?.trend.length > 0 : held?.[kind]?.length > 0;
// The number of pages is the person's; which pages exist is up to the material.
export function outline(kinds, count, held, media) {
  const wanted = kinds.filter(kind => kind !== 'media' && has(kind, held)), out = [...new Set(wanted)];
  for (const kind of ORDER) if (out.length < count && !out.includes(kind) && has(kind, held)) out.push(kind);
  const pages = out.slice(0, Math.max(1, count - (media ? 1 : 0))).map(kind => page(kind));
  if (media) {
    const at = kinds.indexOf('media');
    pages.splice(at < 0 || at >= kinds.length - 1 ? pages.length : Math.min(at, pages.length), 0, page('media', {media}));
  }
  return pages.slice(0, 8);
}

function sentence({kind, media}, {trend, timeline, evidence, metric}) {
  if (kind === 'media') return {text: media.speech?.length ? `“${media.speech.map(c => c.text).join(' ')}”` : tidy(media.label), refs: [media]};
  if (kind === 'timeline') {
    const last = timeline.at(-1);
    return {text: `${timeline.length} 个节点按顺序推进，最近一个是 ${day(last)}${tidy(last.label)}。`, refs: [last]};
  }
  if (kind === 'evidence') return {text: `${evidence.length} 条原文，来自 ${new Set(evidence.map(i => i.source)).size} 份资料，每条都能回到原来的那一行。`, refs: []};
  const first = trend[0], last = trend.at(-1);
  if (trend.length < 2) return {text: `${metric}目前是 ${show(last)}。`, refs: [last]};
  const fall = trend.map((item, i) => ({item, before: trend[i - 1]})).filter(x => x.before && x.item.value < x.before.value).sort((a, b) => (a.item.value - a.before.value) - (b.item.value - b.before.value))[0];
  return {text: `${metric}从 ${month(first)} 月的 ${show(first)} ${last.value < first.value ? '降到' : '升到'} ${month(last)} 月的 ${show(last)}${fall ? `，其中 ${month(fall.item)} 月回落到 ${show(fall.item)}` : ''}。`, refs: [last, first, ...fall ? [fall.item] : []]};
}
const NAMES = {trend: '趋势', table: '逐月数据', timeline: '里程碑', evidence: '原文依据', media: '现场画面'};
export const kindName = kind => NAMES[kind];

function body({kind, look, media}, {trend, timeline, evidence, unit}) {
  if (kind === 'media') return {type: 'media', item: {...ref(media), label: media.label}};
  if (kind === 'table' || look === 'table') {
    if (kind === 'timeline') return {type: 'table', columns: ['日期', '里程碑', '来源'], rows: timeline.slice(-8).map(i => ({...ref(i), cells: [i.date, tidy(i.label), `${i.source.split('/').at(-1)}:${i.line}`]}))};
    if (kind === 'evidence') return {type: 'table', columns: ['原文', '来源'], rows: evidence.slice(0, 6).map(i => ({...ref(i), cells: [tidy(i.label), `${i.source.split('/').at(-1)}:${i.line}`]}))};
    return {type: 'table', numeric: [1, 2], columns: ['月份', trend[0].metric, '比上月', '来源'], rows: trend.slice(-10).map((i, k, all) => {
      const delta = k ? i.value - all[k - 1].value : null;
      return {...ref(i), down: delta < 0, cells: [`${i.date.slice(0, 4)} 年 ${month(i)} 月`, show(i), delta === null ? '' : `${delta > 0 ? '+' : ''}${n2(delta)}`, `${i.source.split('/').at(-1)}:${i.line}`]};
    })};
  }
  if (kind === 'trend') return {type: 'trend', unit, series: [{name: trend[0].project, points: trend.slice(-12).map(p => ({...ref(p), value: p.value, month: p.date.slice(0, 7), name: `${month(p)}月`}))}]};
  return {type: 'list', items: (kind === 'timeline' ? timeline.slice(-6) : evidence.slice(0, 5)).map(i => ({...ref(i), when: kind === 'timeline' ? i.date.slice(5) : ''}))};
}
export const rowsOf = report => report.pages.flatMap(p => p.media ? [p.media] : [])
  .concat(Object.values(report.held).flatMap(h => [...h.trend, ...h.timeline, ...h.evidence]));

export function draw(report) {
  return report.pages.map((spec, i) => {
    const held = report.held[spec.project || report.project] || {trend: [], timeline: [], evidence: []}, plain = sentence(spec, held);
    // Wording belongs to the sentence it was made from. When the figures behind it move, it is dropped.
    const own = spec.edit?.from === plain.text ? spec.edit.text : null;
    return {id: spec.id, n: i + 1, kind: spec.kind, look: spec.look || spec.kind, title: spec.kind === 'media' ? spec.title || NAMES.media : `${spec.project && spec.project !== report.project ? spec.project + ' · ' : ''}${NAMES[spec.look === 'table' && spec.kind === 'trend' ? 'table' : spec.kind]}`,
      line: own || plain.text, plain: plain.text, edited: !!own, refs: plain.refs.map(ref), body: body(spec, held)};
  });
}
// After a source changed: keep the plan and the order, take today's rows, drop what no longer has any.
export function refresh(report, peek, locate) {
  const held = Object.fromEntries(Object.keys(report.held).map(name => [name, peek(name)]));
  const pages = report.pages.map(p => p.kind === 'media' ? {...p, media: locate(p.media)} : p).filter(p => p.kind === 'media' ? p.media : has(p.kind, held[p.project || report.project]));
  return pages.length ? {...report, held, pages} : null;
}
export const keep = report => ({title: report.title, project: report.project, at: report.at, projects: Object.keys(report.held),
  pages: report.pages.map(({media, ...p}) => ({...p, ...media ? {media: {id: media.id, hash: media.hash, start: media.start}} : {}}))});
export {ORDER, has, mediaKey, clock};
