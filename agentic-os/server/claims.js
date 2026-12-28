// Read the figures out of a sentence someone else wrote and set each beside the row it should match.
const MONTH = /(1[0-2]|0?[1-9]|十[一二]?|[一二三四五六七八九])\s*月/;
const WORD = {一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12};
const month = item => Number(item.date?.slice(5, 7)) || 0;

export function claims(text, {projects, held, fallback}) {
  const out = [];
  let project = projects.find(name => text.includes(name)) || fallback || (projects.length === 1 ? projects[0] : '');
  for (const clause of text.split(/[。；;！？!?\n]/).flatMap(s => s.split(/[，,]/)).filter(s => s.trim())) {
    project = projects.find(name => clause.includes(name)) || project;
    const trend = project ? held(project).trend : [];
    if (!trend.length) continue;
    const {unit} = trend[0], said = MONTH.exec(clause), wanted = said ? WORD[said[1]] || Number(said[1]) : 0;
    for (const [whole, digits] of clause.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|％|[a-z]+|[\u4e00-\u9fff]?)/gi)) {
      if (unit === '%' ? !/[%％]/.test(whole) : unit && !whole.toLowerCase().includes(unit.toLowerCase())) continue;
      if (/个百分点/.test(clause.slice(clause.indexOf(whole), clause.indexOf(whole) + whole.length + 4))) continue;
      const point = wanted ? trend.find(p => month(p) === wanted) : trend.at(-1), value = Number(digits);
      const lead = clause.slice(0, clause.indexOf(whole)), over = /超过|高于|突破|不低于|至少/.test(lead), under = /低于|不到|不足|不超过/.test(lead);
      const verdict = !point ? 'missing' : value === point.value || over && point.value >= value || under && point.value <= value ? 'right' : 'wrong';
      out.push({project, clause: clause.trim().slice(0, 80), said: value, unit, month: wanted || (point ? month(point) : 0), point, verdict, elsewhere: verdict === 'wrong' ? trend.find(p => p.value === value) : null});
    }
  }
  return out.slice(0, 6);
}
