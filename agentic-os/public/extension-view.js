export function extensionView(result) {
  const block=document.createElement('div');
  block.className='extension-view';
  const summary=result.view==='summary';
  const title=document.createElement('p');
  if (summary) {
    const groups=result.groups??result.rows.length;
    title.textContent=`${result.source}  ·  #${result.hash.slice(0,10)}  ·  匹配 ${result.total} 行 · ${groups} 组`+
      (groups>result.rows.length?'（展示前 60 组）':'');
  } else {
    title.textContent=`${result.source}  ·  #${result.hash.slice(0,10)}  ·  命中 ${result.total} 行`+
      (result.total>result.rows.length?'（展示前 60 行）':'');
  }
  block.append(title);
  const scale=Math.max(1,...result.rows.map(row=>Math.abs(row.value||0)));
  for (const row of result.rows) {
    const item=document.createElement('div');
    const label=document.createElement('span');
    if (summary) {
      const lines=row.lines?.length?row.lines:[row.line];
      const where=row.count>lines.length?` 等 ${row.count} 行`:'';
      label.textContent=`第 ${lines.filter(Number.isFinite).join('、')} 行${where}　${row.label}`;
    } else {
      label.textContent=(row.start===undefined?`第 ${row.line} 行`:`${row.start} – ${row.end} 秒`)+`　${row.label}`;
    }
    item.append(label);
    if (row.value!==undefined) {
      const value=document.createElement('b');
      value.textContent=`${row.value}${result.unit}`;
      item.append(value);
      if (result.view==='bars'||summary) {
        const bar=document.createElement('i');
        bar.style.width=`${Math.abs(row.value)/scale*100}%`;
        item.append(bar);
      }
    }
    block.append(item);
  }
  return block;
}
