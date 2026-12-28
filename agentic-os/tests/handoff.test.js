import test from 'node:test';
import assert from 'node:assert/strict';
import {handoffActions,handoffHref,searchText,clueText,boardText,
  storeBoardDraft,takeBoardDraft,clearBoardDraft,HANDOFF_STORAGE} from '../public/handoff.js';

function memoryStorage() {
  const data=new Map();
  return {
    data,
    getItem:key=>data.has(key)?data.get(key):null,
    setItem:(key,value)=>data.set(key,String(value)),
    removeItem:key=>data.delete(key)
  };
}

test('reviewed text offers the same next actions for dictation, selections and transcripts',()=>{
  assert.deepEqual(handoffActions('分析星舟项目').map(a=>a.id),['search','clue','board']);
  assert.deepEqual(handoffActions('持续关注星舟项目首条命中率低于90%').map(a=>a.id),
    ['goal','search','clue','board']);
  assert.deepEqual(handoffActions('分析星舟项目',true).map(a=>a.label),
    ['Search sources','Use as visual clue','Send to work board']);
  assert.deepEqual(handoffActions('x'.repeat(81)).map(a=>a.id),['search','board']);
  assert.deepEqual(handoffActions('x'.repeat(241)).map(a=>a.id),['board']);
  assert.deepEqual(handoffActions(''),[]);
  assert.equal(clueText('第一行\n第二行'),null);
  assert.equal(clueText('  绿色树林里的小路  '),'绿色树林里的小路');
  assert.equal(searchText('多行\t文字'),'多行 文字');
  assert.equal(searchText('x'.repeat(241)),null);
  assert.equal(boardText('x'.repeat(4001)),null);
  assert.equal(boardText('ok\0bad'),null);
  assert.equal(boardText('\ud800'),null);
});

test('handoff links carry only the reviewed intent text, never a raw board draft',()=>{
  const raw='查找 & hash #?';
  const search=new URL(handoffHref('search',raw),'http://localhost');
  assert.equal(search.pathname,'/canvas.html');
  assert.equal(new URLSearchParams(search.hash.slice(1)).get('intent'),raw);
  const clue=new URL(handoffHref('clue','树下的灯塔'),'http://localhost');
  assert.equal(clue.pathname,'/activity.html');
  assert.equal(new URLSearchParams(clue.hash.slice(1)).get('intent'),'订阅画面：树下的灯塔');
  const goal=new URL(handoffHref('goal','持续关注星舟项目首条命中率低于90%'),'http://localhost');
  assert.equal(goal.pathname,'/goals.html');
  assert.match(decodeURIComponent(goal.hash),/持续关注/);
  assert.equal(handoffHref('goal','普通文本'),null);
  assert.equal(handoffHref('clue','x'.repeat(81)),null);
  assert.equal(handoffHref('search','   '),null);
});

test('board handoff is a one-time, bounded, same-origin draft cleared on read',()=>{
  const storage=memoryStorage();
  const text='来自同期转写的记录';
  assert.equal(storeBoardDraft(text,storage,100),true);
  assert.equal(storage.getItem(HANDOFF_STORAGE)!==null,true);
  assert.equal(takeBoardDraft(storage,120),text);
  assert.equal(storage.getItem(HANDOFF_STORAGE),null);
  assert.equal(takeBoardDraft(storage,120),null);

  storeBoardDraft(text,storage,100);
  assert.equal(takeBoardDraft(storage,100+120001),null);
  storeBoardDraft(text,storage,100000);
  assert.equal(takeBoardDraft(storage,100),null);
  storeBoardDraft('x'.repeat(4001),storage,100);
  assert.equal(storage.getItem(HANDOFF_STORAGE),null);
  storage.setItem(HANDOFF_STORAGE,'{bad json');
  assert.equal(takeBoardDraft(storage,120),null);
  storage.setItem(HANDOFF_STORAGE,JSON.stringify({text:'ok',at:100}));
  clearBoardDraft(storage);
  assert.equal(storage.getItem(HANDOFF_STORAGE),null);
});

test('board handoff url carries no draft text',()=>{
  const storage=memoryStorage();
  const original=globalThis.sessionStorage;
  globalThis.sessionStorage=storage;
  try {
    const href=handoffHref('board','私密正文内容',{});
    assert.equal(href,'/board.html#draft=1');
    assert.equal(takeBoardDraft(storage,Date.now()),'私密正文内容');
  } finally {
    if (original===undefined) delete globalThis.sessionStorage;
    else globalThis.sessionStorage=original;
  }
});
