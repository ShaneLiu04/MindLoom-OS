// What a model may ask the system to do. It names an operation and its arguments; it never supplies a
// fact, a number from a file, or a confirmation. Everything here is checked again before it runs.
//
// One short line per operation, not JSON: on a CPU the time goes into writing tokens, and quotes and key
// names were most of them. "explain 9" says the same as {"ops":[{"do":"explain","month":9}]}.
const KINDS = ['trend', 'table', 'timeline', 'evidence', 'media'];
const POINTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '最高', '最低', '最新', '上月'];
const MONTHS = ['0', ...POINTS.slice(0, 12)];
const PAGES = Array.from({length: 13}, (_, i) => String(i));
const text = {text: 80}, project = {project: true}, number = {number: true};
const OPS = {
  show: {project, view: ['all', 'trend', 'timeline', 'evidence']},
  add: {project}, drop: {project},
  explain: {month: MONTHS},
  compare: {a: POINTS, b: POINTS},
  peak: {which: ['最高', '最低']},
  history: {},
  find: {by: ['画面', '台词'], query: text},
  film: {move: ['play', 'next', 'previous', 'similar']},
  report: {project, count: PAGES.slice(1), pages: {list: KINDS, most: 6}, film: text},
  page: {page: PAGES, kind: KINDS},
  page_add: {kind: KINDS, film: text}, page_drop: {page: PAGES}, page_move: {page: PAGES, to: PAGES},
  rewrite: {page: PAGES, how: text},
  note: {text}, keep: {what: ['clip', 'screen']},
  watch: {when: ['低于', '高于'], limit: number},
  revoke: {source: text},
  source: {}, board: {}, inbox: {}, resume: {}, export: {}, check: {},
  launch: {app: text}, search: {query: text},
  ask: {question: text},
};
const COUNTS = new Set(['month', 'page', 'to', 'count']);

// The same table is the grammar for a local model and the gate for a remote one.
export function grammar(projects = [], most = 1) {
  const lit = value => JSON.stringify(value), any = values => `(${values.map(lit).join(' | ')})`;
  const spell = (name, args) => name === 'page_add' ? `"page_add media " text | "page_add " ${any(KINDS.filter(k => k !== 'media'))} " -"` : [lit(name), ...Object.values(args).map(rule)].join(' " " ');
  const rule = spec => Array.isArray(spec) ? any(spec) : spec.project ? any([...projects, '-']) : spec.number ? 'number' : spec.list ? `kind ("," kind){0,${spec.most - 1}}` : 'text';
  return [`root ::= op${most > 1 ? ` ("\\n" op){0,${most - 1}}` : ''}`,
    `op ::= ${Object.entries(OPS).map(([name, args]) => spell(name, args)).join(' | ')}`,
    `kind ::= ${any(KINDS)}`, 'number ::= [0-9]{1,9} ("." [0-9]{1,3})?', 'text ::= "-" | [^\\n\\r -] [^\\n\\r]{0,39}'].join('\n');
}
export function accept(raw, projects = []) {
  const body = String(raw ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^```\w*|```$/gm, '').trim();
  const out = [];
  for (const line of body.split(/\n/).map(l => l.trim()).filter(Boolean).slice(0, 3)) {
    const [name, ...rest] = line.split(/\s+/), args = OPS[name], op = {do: name};
    if (!Object.hasOwn(OPS, name)) return null;
    const keys = Object.keys(args);
    for (const [i, key] of keys.entries()) {
      const spec = args[key], given = i === keys.length - 1 ? rest.slice(i).join(' ') : rest[i] ?? '', value = given === '-' ? '' : given;
      if (Array.isArray(spec)) {
        if (!spec.includes(given)) return null;
        op[key] = COUNTS.has(key) ? Number(given) : given;
      } else if (spec.project) {
        if (value && projects.length && !projects.includes(value)) return null;
        op[key] = value;
      } else if (spec.number) {
        if (!/^-?\d{1,9}(?:\.\d{1,3})?$/.test(given)) return null;
        op[key] = Number(given);
      } else if (spec.list) {
        const list = given.split(/[,，]/);
        if (!list.length || list.length > spec.most || !list.every(k => spec.list.includes(k))) return null;
        op[key] = list;
      } else {
        if (value.length > spec.text || !value.isWellFormed() || /\p{Cc}/u.test(value)) return null;
        op[key] = value;
      }
    }
    if (name === 'ask') {
      const [question, ...options] = op.question.split(/[|｜]/).map(s => s.trim()).filter(Boolean);
      if (!question || options.length < 2) return null;
      Object.assign(op, {question, options: options.slice(0, 3)});
    }
    out.push(op);
  }
  return out.length ? out : null;
}

export const SYSTEM = `你是灵犀 OS 的意图理解器。把用户的话翻译成操作，一行一个，通常只要一行。只写操作，不回答问题，不解释。没有的参数写 -

show 项目 all|trend|timeline|evidence　看一个项目。all 全部，trend 只看趋势曲线，timeline 只看时间线，evidence 只看原文
add 项目　把另一个项目放进来一起看
drop 项目　把一个项目拿走
explain 月份　解释某个月为什么、怎么了、发生了什么。没说月份写 0
compare 甲 乙　比较两个时间点：1到12，最高 最低 最新 上月
peak 最高|最低　问哪个月最好或最差
history　和以前的版本比：昨天那版、上次看的、数据修改之前、有什么变化
find 画面|台词 内容　找视频、照片。画面：描述它的样子；台词：只在问“谁说过、谁提到”某句话时用
film play|next|previous|similar　对正在放的视频：放原声、下一段、上一段、找相似画面
report 项目 页数 每页类型 视频　做汇报、PPT、材料、给别人讲的东西。页数照用户说的写，没说写 3。trend 趋势图，table 表格，timeline 里程碑，evidence 原文，media 视频照片。用户提到视频才用 media，并写视频内容
page 页码 类型　把汇报某一页换成表格、图等。没说页码写 0
page_add 类型 视频　汇报再加一页
page_drop 页码　删掉一页
page_move 页码 新位置　挪动一页
rewrite 页码 要求　改汇报里的文字：更短、更正式、换说法。没说页码写 0
note 内容　记笔记、备忘。没说内容写 -
keep clip|screen　留下：clip 这段视频或照片，screen 整个画面
watch 低于|高于 数字　数值越线时提醒
revoke 资料名　不许再读某份资料，收回授权
source　问这个数字、说法的出处
board　看保存过的东西、画布
inbox　有什么等我处理、要我看
resume　接着上次、昨天没做完的；上次说到哪
export　把汇报导出成文件
check　核对选中的文字对不对
launch 软件名　打开、启动电脑上的软件，记事本、画图、浏览器都是软件
search 内容　以上都不是，去资料里查
ask 问题|选项|选项　真的有两种理解时才反问

用户: 星舟最近咋样
show 星舟 all
用户: 别的都收起来，我只要里程碑
show - timeline
用户: 七月那会儿出啥事了
explain 7
用户: 四月怎么突然变差了
explain 4
用户: 二月和最近一次比
compare 2 最新
用户: 现在跟前一个月差多少
compare 最新 上月
用户: 跟前天那份有什么出入
history
用户: 昨天看到的数和现在一样吗
history
用户: 有段在雪地里滑冰的录像
find 画面 雪地里滑冰
用户: 那个有人在做饭的视频里讲了什么
find 画面 有人在做饭
用户: 是谁讲过明天要下雨
find 台词 明天要下雨
用户: 类似的镜头还有吗
film similar
用户: 给老板弄个星舟的材料，四页，把海边那段片子放最后
report 星舟 4 trend,timeline,evidence,media 海边
用户: 写个两页的云帆简报
report 云帆 2 trend,timeline -
用户: 第三页别用图了，列成表
page 3 table
用户: 下周开会要介绍云帆，准备六页
report 云帆 6 trend,table,timeline,evidence,evidence,media -
用户: 加一页时间线
page_add timeline -
用户: 第四页删了
page_drop 4
用户: 第二页放到第一页去
page_move 2 1
用户: 太啰嗦了
rewrite 0 更短
用户: 第二页口气客气点
rewrite 2 更客气
用户: 提醒自己周三要交报告
note 周三要交报告
用户: 这个镜头我要了
keep clip
用户: 跌破八十五叫我一声
watch 低于 85
用户: 以后不准看工资表
revoke 工资表
用户: 客户名单那份停掉，不要再用
revoke 客户名单
用户: 你凭什么这么说
source
用户: 看下我攒的卡片
board
用户: 今天有要我批的吗
inbox
用户: 前面没干完的继续
resume
用户: 导一份给我
export
用户: 我选的这句话有没有错
check
用户: 帮我启动一下计算器
launch 计算器
用户: 把画图打开
launch 画图
用户: 比一下
ask 想比哪两个？|最新和上个月|最高和最低|和昨天那版`;

export const REWRITE = `改写一句话，只输出改好的那句。要短就省去过程和次要数字，只留结果。留下的数字、月份和升降方向与原句一致，不增加数字、名称或原因。
要求: 更短，18 字以内
原句: 成本从 3 月的 12 万降到 8 月的 9 万，其中 5 月涨到 13 万。
成本降到 9 万，5 月曾涨到 13 万。
要求: 更正式
原句: 用户从 200 个涨到 350 个。
用户规模由 200 个增长至 350 个。`;

// Only names, months and the page outline are described to the model. No values and no file content.
export function situation({projects = [], held = [], metric = '', months = [], film = '', still = false, pages = [], page = 0, selected = false, before = []}, said) {
  return [`项目: ${projects.join('、') || '无'}`,
    `屏幕: ${[held.length ? `${held.join('、')}${metric ? ` ${metric}` : ''}${months.length ? ` ${months[0]}到${months.at(-1)}月` : ''}` : '', film ? `正在${still ? '看照片' : '放视频'} ${film}` : ''].filter(Boolean).join('；') || '空'}`,
    ...pages.length ? [`汇报共 ${pages.length} 页: ${pages.map((kind, i) => `${i + 1} ${kind}`).join(', ')}${page ? `；正看第 ${page} 页` : ''}`] : [],
    ...selected ? ['别的软件里有选中的文字'] : [],
    ...before.length ? [`刚才说过: ${before.slice(-2).join(' / ')}`] : [],
    `用户: ${said}`].join('\n');
}

// How an understood sentence is shown back to the person, in their words rather than ours.
const VIEW = {all: '', trend: '只看趋势', timeline: '只看里程碑', evidence: '只看原文'}, KIND = {trend: '趋势图', table: '表格', timeline: '里程碑', evidence: '原文', media: '影像'};
const MOVE = {play: '放原声', next: '下一段', previous: '上一段', similar: '找相似画面'};
export const describe = op => ({
  show: () => [op.view === 'all' && !op.project ? '全部放回来' : '查看', op.project, VIEW[op.view]], add: () => ['放进来', op.project], drop: () => ['拿走', op.project],
  explain: () => ['解释', op.month ? `${op.month} 月` : '这一处'], compare: () => ['比较', `${op.a} 与 ${op.b}`], peak: () => ['找出', op.which], history: () => ['与以前的版本对比'],
  find: () => [op.by === '台词' ? '按台词找' : '按画面找', op.query], film: () => [MOVE[op.move]],
  report: () => ['做汇报', op.project, `${op.count} 页`, op.film && `加入“${op.film}”`], page: () => ['改这一页', op.page ? `第 ${op.page} 页` : '当前页', KIND[op.kind]],
  page_add: () => ['加一页', KIND[op.kind], op.film], page_drop: () => ['删一页', op.page ? `第 ${op.page} 页` : '当前页'], page_move: () => ['挪一页', `第 ${op.page} 页到第 ${op.to} 页`],
  rewrite: () => ['改文字', op.page ? `第 ${op.page} 页` : '当前页', op.how], note: () => ['记笔记', op.text], keep: () => ['存到画布', op.what === 'clip' ? '这一段' : '整个画面'],
  watch: () => ['设提醒', `${op.when} ${op.limit}`], revoke: () => ['收回授权', op.source], source: () => ['问出处'], board: () => ['看画布'], inbox: () => ['看待办'], resume: () => ['接着上次'],
  export: () => ['导出文件'], check: () => ['核对选中的文字'], launch: () => ['打开', op.app], search: () => ['检索', op.query], ask: () => ['需要确认一下'],
})[op.do]().filter(Boolean).join(' · ').slice(0, 80);
