const shot=document.getElementById('shot');
const rectEl=document.getElementById('rect');
const confirm=document.getElementById('confirm');
const cancel=document.getElementById('cancel');
const bridge=window.regionBridge;
let start=null, rect=null;
bridge.onImage(dataUrl=>{shot.src=dataUrl;});
function normalized(a,b) {
  const x=Math.max(0,Math.min(a.x,b.x));
  const y=Math.max(0,Math.min(a.y,b.y));
  const w=Math.min(innerWidth,Math.max(a.x,b.x))-x;
  const h=Math.min(innerHeight,Math.max(a.y,b.y))-y;
  return {x,y,w,h};
}
function paint() {
  if (!rect) {
    rectEl.style.display='none';
    confirm.disabled=true;
    return;
  }
  rectEl.style.display='block';
  rectEl.style.left=`${rect.x}px`;
  rectEl.style.top=`${rect.y}px`;
  rectEl.style.width=`${rect.w}px`;
  rectEl.style.height=`${rect.h}px`;
  confirm.disabled=rect.w<8||rect.h<8;
}
document.addEventListener('pointerdown',event=>{
  if (event.button!==0||event.target.closest('button')) return;
  start={x:event.clientX,y:event.clientY};
  rect=null;
  paint();
});
document.addEventListener('pointermove',event=>{
  if (!start) return;
  rect=normalized(start,{x:event.clientX,y:event.clientY});
  paint();
});
document.addEventListener('pointerup',event=>{
  if (!start) return;
  rect=normalized(start,{x:event.clientX,y:event.clientY});
  start=null;
  paint();
});
function submit() {
  if (!rect||rect.w<8||rect.h<8) return;
  bridge.select({...rect,viewportW:innerWidth,viewportH:innerHeight});
}
confirm.onclick=submit;
cancel.onclick=()=>bridge.cancel();
document.addEventListener('keydown',event=>{
  if (event.key==='Escape') {event.preventDefault();bridge.cancel();}
  else if (event.key==='Enter') {event.preventDefault();submit();}
});
