// The same pages as on screen, as native PowerPoint objects: an editable chart, a real table, plain text.
const INK = '1D1D1F', DIM = '6E6E73', BLUE = '0066D6', SOFT = 'F5F5F7', EDGE = 'D9D9DE', FONT = 'Microsoft YaHei';
const clean = (value, limit = 200) => [...String(value ?? '').replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, limit).join('');

export async function reportFile({title, pages, posters = new Map()}) {
  const {default: Pptx} = await import('pptxgenjs'), deck = new Pptx();
  deck.layout = 'LAYOUT_WIDE';
  deck.author = 'MindLoom OS';
  deck.title = clean(title, 80);
  for (const page of pages) {
    const slide = deck.addSlide(), {body} = page;
    const text = (value, x, y, w, h, options = {}) => slide.addText(clean(value, 400), {x, y, w, h, margin: 0, fontFace: FONT, lang: 'zh-CN', color: INK, fontSize: 14, valign: 'top', fit: 'shrink', ...options});
    slide.background = {color: 'FFFFFF'};
    text(page.title, .7, .5, 9, .35, {fontSize: 14, bold: true, color: BLUE});
    text(page.line, .7, .9, 11.9, 1.05, {fontSize: 25, bold: true, valign: 'middle'});
    if (body.type === 'trend') slide.addChart('line', body.series.map(s => ({name: clean(s.name, 40), labels: s.points.map(p => p.month), values: s.points.map(p => p.value)})), {
      x: .6, y: 2.2, w: 12.1, h: 4.35, chartColors: [BLUE], lineSize: 3, lineDataSymbolSize: 8, showLegend: false, showTitle: false, showValue: true, dataLabelPosition: 't', dataLabelColor: INK, dataLabelFontSize: 13, dataLabelFontBold: true, dataLabelFormatCode: 'General',
      catAxisLabelColor: DIM, catAxisLabelFontSize: 12, valAxisLabelColor: DIM, valAxisLabelFontSize: 11, valGridLine: {color: 'ECECF0', size: 1}, catGridLine: {style: 'none'}});
    else if (body.type === 'table') {
      const wide = body.columns.length === 2 ? [9, 2.9] : body.columns.length === 3 ? [2, 7, 2.9] : [3, 3, 2.6, 3.3];
      const cell = (value, i, extra = {}) => ({text: clean(value, 160), options: {fontFace: FONT, fontSize: 14, color: INK, align: body.numeric?.includes(i) ? 'right' : 'left', valign: 'middle', border: [{type: 'none'}, {type: 'none'}, {type: 'solid', pt: .75, color: EDGE}, {type: 'none'}], ...extra}});
      slide.addTable([body.columns.map((c, i) => cell(c, i, {bold: true, fontSize: 12, color: DIM, fill: {color: SOFT}})), ...body.rows.map(row => row.cells.map((c, i) => cell(c, i, i === row.cells.length - 1 ? {fontSize: 11, color: DIM} : row.down && i === 2 ? {color: 'C4320A', bold: true} : {})))],
        {x: .7, y: 2.2, w: 11.9, colW: wide, rowH: Math.min(.5, 4.3 / (body.rows.length + 1))});
    } else if (body.type === 'list') body.items.forEach((item, i) => {
      const y = 2.25 + i * .72;
      if (item.when) text(item.when, .7, y, 1.3, .4, {fontSize: 16, bold: true, color: BLUE});
      text(item.label, item.when ? 2.1 : .7, y, item.when ? 7.9 : 9.3, .55, {fontSize: 17});
      text(`${item.source.split('/').at(-1)}:${item.line}`, 10.1, y + .03, 2.5, .35, {fontSize: 11, color: DIM, align: 'right'});
    });
    else {
      const poster = posters.get(page.id);
      if (poster) { const w = Math.min(11.9, 4.4 * poster.ratio), h = w / poster.ratio; slide.addImage({data: `data:image/jpeg;base64,${poster.jpeg}`, x: .7, y: 2.15, w, h, altText: clean(body.item.label, 80)}); }
      text(`${body.item.source.split('/').at(-1)} ${body.item.at}`, 9.2, 6.62, 3.4, .3, {fontSize: 11, color: DIM, align: 'right'});
    }
    const cited = [...new Set(page.refs.map(r => `${r.source.split('/').at(-1)}${r.line ? ` 第 ${r.line} 行` : ` ${r.at}`} · ${r.hash.slice(0, 8)}`))];
    text(cited.length ? `依据：${cited.join('；')}` : '', .7, 6.95, 10.6, .3, {fontSize: 10, color: DIM});
    text(`${page.n} / ${pages.length}`, 11.4, 6.95, 1.2, .3, {fontSize: 10, color: DIM, align: 'right'});
  }
  return deck.write({outputType: 'nodebuffer', compression: true});
}
