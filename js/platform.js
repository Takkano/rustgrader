import {AccountCloudStore} from './storage.js';
import {DEV_MODE} from './env.js';
export function makeRewardedCallbacks(onReward,onClose,onError){let settled=false;return {onRewarded:()=>{if(!settled){settled=true;onReward()}},onClose:()=>{if(!settled){settled=true;onClose()}},onError:e=>{if(!settled){settled=true;onError(e)}}}}
export async function enterAccount(platform){const authorized=await platform.authorize();if(!authorized)return {authorized:false};const store=await platform.getAccountStore();const state=await store.load();return {authorized:true,store,state}}
export async function createPlatform(onStatus=()=>{}){
 if(typeof YaGames!=='undefined'){
  const ysdk=await YaGames.init();
  let player=await ysdk.getPlayer({scopes:false});
  return {
   mode:'yandex', get name(){try{return player.getName()||'Игрок'}catch{return 'Игрок'}},
   async isAuthorized(){return player.isAuthorized()},
   async authorize(){await ysdk.auth.openAuthDialog();player=await ysdk.getPlayer({scopes:false});return player.isAuthorized()},
   async getAccountStore(){return new AccountCloudStore(player,{onStatus,accountId:player.getUniqueID()})},
   async rewardedVideo(){return new Promise((resolve,reject)=>{ysdk.adv.showRewardedVideo({callbacks:makeRewardedCallbacks(()=>resolve(true),()=>resolve(false),reject)})})}
  };
 }
 if(DEV_MODE){const {createDevPlatform}=await import('./dev-adapter.js');return createDevPlatform()}
 return {mode:'вне Яндекс Игр',name:'Гость',isAuthorized:async()=>false,authorize:async()=>false,getAccountStore:async()=>{throw Error('SDK не загружен')},rewardedVideo:async()=>{throw Error('Реклама доступна только в Яндекс Играх')}};
}
