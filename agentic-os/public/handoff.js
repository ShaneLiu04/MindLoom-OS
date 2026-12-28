import {isGoal} from './goal-intent.js';
import {destination,pageFor,resolve} from './workspace-entry.js';

// One reviewed-text rail shared by dictation, temporary selections and media transcripts.
export const HANDOFF_STORAGE='autos.handoff.board';
const LIMIT=4000, CLUE_LIMIT=80, SEARCH_LIMIT=240, TTL=120000;
const labels={
  search:['查找资料','Search sources'],
  clue:['作为画面线索','Use as visual clue'],
  board:['送到工作画布','Send to work board'],
  goal:['持续关注','Standing goal']
};

function clean(raw) {
  const text=String(raw??'').replace(/\r\n?/g,'\n').trim();
  if (!text || text.includes('\0') || !text.isWellFormed()) return null;
  return text;
}

export function searchText(raw) {
  const text=clean(raw)?.replace(/\s+/g,' ');
  return text && text.length<=SEARCH_LIMIT?text:null;
}

export function clueText(raw) {
  const text=clean(raw);
  return text && text.length<=CLUE_LIMIT && !/[\r\n]/.test(text)?text:null;
}

export function boardText(raw) {
  const text=clean(raw);
  return text && text.length<=LIMIT?text:null;
}

export function handoffActions(raw,en=false) {
  const index=en?1:0;
  const actions=[];
  const goal=searchText(raw);
  if (goal && !destination(goal) && isGoal(goal)) actions.push({id:'goal',label:labels.goal[index]});
  if (searchText(raw)) actions.push({id:'search',label:labels.search[index]});
  if (clueText(raw)) actions.push({id:'clue',label:labels.clue[index]});
  if (boardText(raw)) actions.push({id:'board',label:labels.board[index]});
  return actions;
}

export function handoffHref(kind,raw,state={}) {
  if (kind==='board') return storeBoardDraft(raw)?pageFor('board')+'#draft=1':null;
  const path=kind==='search'?pageFor('canvas'):kind==='clue'?pageFor('activity'):
    kind==='goal'?pageFor('goals'):null;
  if (!path) return null;
  if (kind==='search') {
    const text=searchText(raw);
    return text?path+'#'+new URLSearchParams({intent:text}):null;
  }
  if (kind==='clue') {
    const text=clueText(raw);
    return text?path+'#'+new URLSearchParams({intent:'订阅画面：'+text}):null;
  }
  const text=searchText(raw);
  const target=text?resolve(text,state):null;
  return target?.kind==='goal'?target.href:null;
}

export function storeBoardDraft(raw,storage=globalThis.sessionStorage,now=Date.now()) {
  const text=boardText(raw);
  if (!text||!storage) return false;
  storage.setItem(HANDOFF_STORAGE,JSON.stringify({text,at:now}));
  return true;
}

export function takeBoardDraft(storage=globalThis.sessionStorage,now=Date.now(),ttl=TTL) {
  if (!storage) return null;
  try {
    const raw=storage.getItem(HANDOFF_STORAGE);
    if (!raw) return null;
    storage.removeItem(HANDOFF_STORAGE);
    const draft=JSON.parse(raw);
    if (!draft || typeof draft.text!=='string' || !Number.isFinite(draft.at) ||
        now-draft.at>ttl || draft.at-now>5000) return null;
    return boardText(draft.text);
  } catch {
    clearBoardDraft(storage);
    return null;
  }
}

export function clearBoardDraft(storage=globalThis.sessionStorage) {
  try {storage.removeItem(HANDOFF_STORAGE);} catch { /* storage unavailable */ }
}
