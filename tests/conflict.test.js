import test from 'node:test';
import assert from 'node:assert/strict';
import {AccountCloudStore} from '../js/storage.js';
import {freshState} from '../js/domain.js';

function makeStorage(){return {data:new Map(),getItem(k){return this.data.get(k)??null},setItem(k,v){this.data.set(k,String(v))},removeItem(k){this.data.delete(k)}}}
const envelope=(commitId,revision,balance)=>({format:2,commitId,revision,state:{...freshState(),balance}});
function fixture(initial){const storage=makeStorage();let remote=initial;let writes=0;const player={getUniqueID:()=> 'account-A',getData:async()=>({rustupSave:remote}),setData:async(d,flush)=>{assert.equal(flush,true);writes++;remote=d.rustupSave}};let id=0;const store=new AccountCloudStore(player,{storage,makeId:()=>`id-${++id}`,minFlushIntervalMs:0});return {storage,player,store,get remote(){return remote},set remote(v){remote=v},get writes(){return writes}}}

test('divergent cloud revision blocks upload, preserves pending locally, and explicit cloud choice retains backup',async()=>{
 const f=fixture(envelope('cloud-1',1,1700));await f.store.load();const local={...freshState(),balance:900};f.store.schedule(local);const pending=JSON.parse(f.storage.getItem(f.store.pendingKey));
 f.remote=envelope('cloud-2',2,2100);
 await assert.rejects(f.store.flush(),/изменился на другом устройстве/);
 assert.equal(f.writes,0);assert.equal(f.store.hasConflict,true);assert.equal(JSON.parse(f.storage.getItem(f.store.pendingKey)).state.balance,900);assert.throws(()=>f.store.schedule({...local,balance:800}),/конфликт сохранений/);
 const selected=await f.store.resolveUsingCloud();assert.equal(selected.balance,2100);assert.equal(f.store.hasConflict,false);assert.equal(f.storage.getItem(f.store.pendingKey),null);assert.equal(JSON.parse(f.storage.getItem(f.store.backupKey)).pendingId,pending.pendingId);
});

test('startup detects stale pending without overwriting it; remote read failures remain errors',async()=>{
 const f=fixture(envelope('cloud-old',4,1400));await f.store.load();f.store.schedule({...freshState(),balance:880});clearTimeout(f.store.timer);const key=f.store.pendingKey,pending=f.storage.getItem(key);
 f.remote=envelope('cloud-new',5,1600);const reopened=new AccountCloudStore(f.player,{storage:f.storage,makeId:()=> 'unused',minFlushIntervalMs:0});const loaded=await reopened.load();
 assert.equal(loaded.balance,1600);assert.equal(reopened.hasConflict,true);assert.equal(f.storage.getItem(key),pending);assert.throws(()=>reopened.schedule(freshState()),/конфликт сохранений/);
 const failedPlayer={getUniqueID:()=> 'account-A',getData:async()=>{throw Error('cloud read failed')},setData:async()=>{throw Error('must not write')}};const failed=new AccountCloudStore(failedPlayer,{storage:f.storage,minFlushIntervalMs:0});await assert.rejects(failed.load(),/cloud read failed/);assert.equal(f.storage.getItem(key),pending);
});

test('pending snapshots are isolated by stable account ID and never use a shared guest key',async()=>{
 const f=fixture(null);await f.store.load();f.store.schedule({...freshState(),balance:444});const other=new AccountCloudStore({...f.player,getUniqueID:()=> 'account-B'},{storage:f.storage,minFlushIntervalMs:0});await other.load();assert.equal(other.hasConflict,false);assert.equal(other.latest,null);assert.notEqual(f.store.pendingKey,other.pendingKey);assert.equal(f.store.pendingKey.includes('account-A'),true);clearTimeout(f.store.timer);
});

test('unknown cloud schema is a load error and does not modify the pending copy',async()=>{
 const f=fixture({format:99,state:{schema:99}});const store=new AccountCloudStore(f.player,{storage:f.storage,minFlushIntervalMs:0});
 await assert.rejects(store.load(),/Неизвестная или повреждённая версия облачного сохранения/);
 assert.equal(f.storage.getItem(store.pendingKey),null);assert.equal(f.writes,0);
});
