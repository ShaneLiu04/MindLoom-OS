import {splitDelimitedLine} from './normalize.js';
import {WorkspaceError} from './workspace.js';

export const PROVIDER='builtin.declarative';

function check(ok,reason) {
  if (!ok) throw new WorkspaceError(reason);
}
function shape(obj,fields) {
  return obj && Object.getPrototypeOf(obj)===Object.prototype &&
    Object.keys(obj).length===fields.length && fields.every(k=>Object.hasOwn(obj,k));
}
function fields(obj,required,optional=[]) {
  return obj && Object.getPrototypeOf(obj)===Object.prototype &&
    required.every(k=>Object.hasOwn(obj,k)) &&
    Object.keys(obj).every(k=>required.includes(k)||optional.includes(k));
}
const name=s=>typeof s==='string' && !!s.trim() && s===s.trim() && s.length<=64 && !/[\x00-\x1f]/.test(s);
const unique=(items)=>new Set(items).size===items.length;
const meta=m=>({api:m.api,permissions:m.api===2?[...m.permissions]:[m.permission],
  sideEffect:'none',provider:PROVIDER});

// Manifests describe a bounded read-only query. Neither the evaluator nor the viewer loads plugin code.
export function validate(m) {
  check(m && Object.getPrototypeOf(m)===Object.prototype,'能力包必须是 JSON 对象');
  check(m.api===1||m.api===2,'仅支持 API 1 或 API 2 的声明式能力');
  if (m.api===1) {
    check(shape(m,['api','id','version','title','command','permission','input','labels','filter','unit','view','trigger']),
      '能力包字段不完整或包含未知字段');
    check(m.permission==='snapshot.read','仅支持 API 1 的单份快照读取权限');
  } else {
    check(fields(m,['api','id','version','title','command','permissions','sideEffect','input','labels','filter','unit','view','trigger'],['group','order']),
      '能力包字段不完整或包含未知字段');
    check(Array.isArray(m.permissions)&&unique(m.permissions)&&m.permissions.length===1&&m.permissions[0]==='snapshot.read',
      'API 2 必须显式声明且仅声明 snapshot.read 权限');
    check(m.sideEffect==='none','API 2 仅允许无外部副作用 sideEffect=none');
  }
  check(name(m.id) && /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/.test(m.id) &&
    name(m.version) && /^\d+\.\d+\.\d+$/.test(m.version),'能力标识或版本无效');
  check(name(m.title) && name(m.command) && ['manual','change-notice'].includes(m.trigger),'名称、指令或触发器无效');
  const views=m.api===2?['bars','table','summary','list']:['bars','table','list'];
  check(['csv','tsv','lines','speech'].includes(m.input) && views.includes(m.view),'输入或视图不兼容');
  check(Array.isArray(m.labels) && m.labels.length<=4 && m.labels.every(name) &&
    unique(m.labels) && typeof m.unit==='string' && m.unit.length<=10,'标签或单位无效');
  if (['lines','speech'].includes(m.input)) {
    check(m.view==='list' && !m.labels.length && !m.unit && shape(m.filter,['contains']) &&
      name(m.filter.contains),'文本能力仅支持逐行字面匹配');
    check(m.group===undefined && m.order===undefined,'文本能力不支持分组或排序');
  } else {
    check(m.view!=='list' && m.labels.length && shape(m.filter,['column','operator','value']) &&
      name(m.filter.column) && ['lt','gt','eq'].includes(m.filter.operator) &&
      Number.isFinite(m.filter.value),'比较条件无效');
    if (m.api===2) {
      check(m.order===undefined||['file','value-asc','value-desc'].includes(m.order),'排序方式无效');
      if (m.view==='summary') {
        check(shape(m.group,['by','aggregate'])&&Array.isArray(m.group.by)&&
          m.group.by.length>=1&&m.group.by.length<=m.labels.length&&m.group.by.every(name)&&
          unique(m.group.by)&&m.group.by.every(label=>m.labels.includes(label))&&
          ['count','sum','avg','min','max'].includes(m.group.aggregate),'分组条件无效');
      } else check(m.group===undefined,'仅 summary 视图可以使用分组');
    } else check(m.group===undefined&&m.order===undefined,'API 1 不支持分组或排序');
  }
  return structuredClone(m);
}

function operation(m) {
  return m.input==='lines'||m.input==='speech'?
    {type:'contains',contains:m.filter.contains}:
    {type:'threshold',column:m.filter.column,operator:m.filter.operator,value:m.filter.value};
}

export function run(manifest,text) {
  const m=validate(manifest);
  const rows=[];
  const f=m.filter;
  const result=(extra)=>({...extra,view:m.view,unit:m.unit,filter:m.filter,operation:operation(m),...meta(m)});
  if (m.input==='speech') {
    check(Array.isArray(text) && text.length<=10000,'需要本机识别的语音片段');
    let total=0;
    text.forEach(({origin,start,end,text:utterance},i)=>{
      check(origin==='speech' && Number.isFinite(start) && Number.isFinite(end) &&
        start>=0 && end>start && typeof utterance==='string','转写片段或时间范围无效');
      if (utterance.includes(f.contains)) {
        total++;
        if (rows.length<60) rows.push({line:i+1,start,end,label:utterance.slice(0,300)});
      }
    });
    return result({rows,total});
  }
  check(typeof text==='string' && Buffer.byteLength(text)<=1048576 && !text.includes('\0'),'需要 1 MiB 以内的文本快照');
  const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
  check(lines.length<=10001,'最多处理一万行');
  if (m.input==='lines') {
    let total=0;
    lines.forEach((line,i)=>{
      if (line.includes(f.contains)) {
        total++;
        if (rows.length<60) rows.push({label:line.slice(0,300),line:i+1});
      }
    });
    return result({rows,total});
  }
  const parse=line=>{
    check(line.length<=16384 && (line.match(/"/g)||[]).length%2===0,'不支持跨行引号或超长行');
    return splitDelimitedLine(line,m.input==='csv'?',':'\t');
  };
  const header=parse(lines[0]);
  check(unique(header) && [...m.labels,f.column].every(c=>header.includes(c)),'表头不匹配或存在重复列');
  const column=header.indexOf(f.column),labelColumns=m.labels.map(c=>header.indexOf(c));
  const groupColumns=m.group?m.group.by.map(c=>header.indexOf(c)):null;
  const matched=[];
  for (let i=1;i<lines.length;i++) {
    if (!lines[i].trim()) continue;
    const values=parse(lines[i]);
    check(values.length===header.length && /^-?\d+(?:\.\d+)?$/.test(values[column]) &&
      Number.isFinite(Number(values[column])),`第 ${i+1} 行的列数或数值无效`);
    const value=Number(values[column]);
    if (f.operator==='lt'?value<f.value:f.operator==='gt'?value>f.value:value===f.value)
      matched.push({line:i+1,value,values,
        label:labelColumns.map(j=>values[j].slice(0,72)).join(' · ')});
  }
  if (m.view==='summary') {
    const groups=new Map();
    for (const row of matched) {
      const key=JSON.stringify(groupColumns.map(j=>row.values[j]));
      let group=groups.get(key);
      if (!group) {
        group={names:groupColumns.map(j=>String(row.values[j]).slice(0,72)),
          count:0,sum:0,min:Infinity,max:-Infinity,lines:[],firstLine:row.line};
        groups.set(key,group);
      }
      group.count++;
      group.sum+=row.value;
      group.min=Math.min(group.min,row.value);
      group.max=Math.max(group.max,row.value);
      if (group.lines.length<8) group.lines.push(row.line);
    }
    const aggregate=m.group.aggregate;
    const grouped=[...groups.values()].map(group=>({
      label:group.names.join(' · '),
      value:aggregate==='count'?group.count:
        aggregate==='sum'?Number(group.sum.toFixed(12)):
        aggregate==='avg'?Number((group.sum/group.count).toFixed(6)):
        aggregate==='min'?group.min:group.max,
      count:group.count,line:group.firstLine,lines:group.lines
    }));
    const order=m.order??'value-desc';
    if (order!=='file') grouped.sort((a,b)=>(order==='value-asc'?a.value-b.value:b.value-a.value)||
      a.line-b.line||a.label.localeCompare(b.label,'zh-CN'));
    return result({rows:grouped.slice(0,60),total:matched.length,groups:grouped.length});
  }
  const order=m.api===2?(m.order??'file'):'file';
  if (order!=='file') matched.sort((a,b)=>(order==='value-asc'?a.value-b.value:b.value-a.value)||a.line-b.line);
  return result({rows:matched.slice(0,60).map(({label,line,value})=>({label,line,value})),total:matched.length});
}
