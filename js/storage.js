import {validateState} from './domain.js';
const KEY='rustup.guest.v1';
export class LocalStorageAdapter {
 constructor(storage=globalThis.localStorage){this.storage=storage}
 async load(){const raw=this.storage.getItem(KEY);if(!raw)return null;try{return validateState(JSON.parse(raw))}catch(e){throw new Error(`Локальное сохранение не загружено; исходные данные не перезаписаны: ${e.message}`)}}
 async save(state){const value=JSON.stringify(state);this.storage.setItem(KEY,value);if(this.storage.getItem(KEY)!==value)throw new Error('Не удалось проверить локальное сохранение')}
}
export class MemoryStorageAdapter {constructor(){this.value=null}async load(){return this.value?structuredClone(this.value):null}async save(s){this.value=structuredClone(s)}}
export class AccountCloudStore {
 constructor(player,{onStatus=()=>{},storage=globalThis.localStorage,accountId=player.getUniqueID?.(),makeId=()=>crypto.randomUUID(),minFlushIntervalMs=10000}={}){
  if(!accountId)throw Error('Не удалось получить постоянный ID аккаунта; облачный pending не включён');
  this.player=player;this.onStatus=onStatus;this.storage=storage;this.accountId=String(accountId);this.makeId=makeId;this.minFlushIntervalMs=minFlushIntervalMs;this.nextAttemptAt=0;this.pendingKey=`rustup.pending.${encodeURIComponent(this.accountId)}`;this.backupKey=`rustup.conflict-backup.${encodeURIComponent(this.accountId)}`;this.queue=Promise.resolve();this.latest=null;this.timer=null;this.base=null;this.remote=null;this.conflict=false;this.lastEnvelope=null;
 }
 fingerprint(value){let h=2166136261;for(const c of JSON.stringify(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return `legacy-${(h>>>0).toString(16)}`}
 normalize(value){if(value==null)return null;if(typeof value!=='object'||Array.isArray(value))throw Error('Формат облачного сохранения не распознан');if(Object.hasOwn(value,'format')){if(value.format!==2||typeof value.commitId!=='string'||!value.commitId||!Number.isSafeInteger(value.revision)||value.revision<0||!value.state)throw Error('Неизвестная или повреждённая версия облачного сохранения');return {...value,state:validateState(value.state)}}const state=validateState(value);return {format:2,commitId:this.fingerprint(value),revision:0,state}}
 async readRemote(){const data=await this.player.getData(['rustupSave']);return this.normalize(data.rustupSave??null)}
 readPending(){const raw=this.storage.getItem(this.pendingKey);if(!raw)return null;try{const p=JSON.parse(raw);if(p.accountId!==this.accountId||!p.state||typeof p.pendingId!=='string'||typeof p.targetCommitId!=='string'||!(p.baseCommitId===null||typeof p.baseCommitId==='string')||!Number.isSafeInteger(p.baseRevision)||p.baseRevision<0)throw Error();return {...p,state:validateState(p.state)}}catch(e){throw Error(`Локальная ожидающая копия повреждена; она не перезаписана: ${e.message}`)}}
 sameBase(pending,remote){return pending.baseCommitId===(remote?.commitId??null)&&pending.baseRevision===(remote?.revision??0)}
 async load(){
  const [remote,pending]=await Promise.all([this.readRemote(),Promise.resolve(this.readPending())]);this.remote=remote;this.base=remote;
  if(!pending){this.conflict=false;return remote?.state??null}
  if(!this.sameBase(pending,remote)){this.conflict=true;this.latest=null;this.onStatus('Конфликт сохранений');return remote?.state??null}
  this.conflict=false;this.latest=structuredClone(pending.state);this.lastEnvelope=pending;this.onStatus('Есть несохранённые изменения');this.schedule(pending.state);return pending.state;
 }
 get hasConflict(){return this.conflict}
 assertWritable(){if(this.conflict)throw Error('Обнаружен конфликт сохранений. Сначала явно выберите облачный прогресс.')}
 schedule(state){this.assertWritable();const pending={accountId:this.accountId,baseCommitId:this.base?.commitId??null,baseRevision:this.base?.revision??0,pendingId:this.makeId(),targetCommitId:this.makeId(),state:structuredClone(state)};this.storage.setItem(this.pendingKey,JSON.stringify(pending));this.lastEnvelope=pending;this.latest=structuredClone(state);this.onStatus('Есть несохранённые изменения');clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush().catch(()=>{}),10000)}
 async resolveUsingCloud(){if(!this.conflict)throw Error('Конфликта сохранений нет');const current=await this.readRemote(),pending=this.readPending();if(pending)this.storage.setItem(this.backupKey,JSON.stringify(pending));this.storage.removeItem(this.pendingKey);this.remote=current;this.base=current;this.latest=null;this.lastEnvelope=null;this.conflict=false;this.onStatus('Облачный прогресс выбран; локальная копия сохранена');return current?.state??null}
 flush(){clearTimeout(this.timer);this.queue=this.queue.catch(()=>{}).then(async()=>{
  this.assertWritable();if(!this.latest)return;
  const wait=Math.max(0,this.nextAttemptAt-Date.now());if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
  this.assertWritable();if(!this.latest)return;this.nextAttemptAt=Date.now()+this.minFlushIntervalMs;
  const snapshot=structuredClone(this.latest),pending=this.lastEnvelope;this.latest=null;this.onStatus('Сверка облачного сохранения');
  try{
   const current=await this.readRemote();
   if(current?.commitId===pending.targetCommitId){this.base=current;this.remote=current;this.removeCommittedPending(pending);this.onStatus('Сохранено');return}
   if(!this.sameBase(pending,current)){this.remote=current;this.conflict=true;this.latest=null;this.onStatus('Конфликт сохранений');throw Error('Облачный прогресс изменился на другом устройстве; запись остановлена')}
   const envelope={format:2,revision:(this.base?.revision??0)+1,commitId:pending.targetCommitId,state:snapshot};this.onStatus('Сохраняется');
   await this.player.setData({rustupSave:envelope},true);
   this.base=envelope;this.remote=envelope;this.removeCommittedPending(pending);this.rebaseNewerPending(envelope,pending);this.onStatus('Сохранено');
  }catch(e){if(!this.conflict){if(!this.latest)this.latest=snapshot;this.onStatus('Ошибка сохранения')}throw e}
 });return this.queue}
 removeCommittedPending(saved){const current=this.readPending();if(current?.pendingId===saved?.pendingId)this.storage.removeItem(this.pendingKey)}
 rebaseNewerPending(base,saved){const current=this.readPending();if(current&&current.pendingId!==saved?.pendingId){current.baseCommitId=base.commitId;current.baseRevision=base.revision;this.storage.setItem(this.pendingKey,JSON.stringify(current));this.lastEnvelope=current}}
}
