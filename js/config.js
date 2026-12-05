const catalogRows=[
 ['tempered-ak','Tempered AK47',100],['alien-red','Alien Red',200],['whiteout-hoodie','Whiteout Hoodie',300],['heat-seeker-mp5','Heat Seeker Mp5',500],['whiteout-helmet','Whiteout Helmet',1000],
 ['blackout-pants','Blackout Pants',1200],['whiteout-kilt','Whiteout Kilt',1500],['whiteout-facemask','Whiteout Facemask',2000],['comics-ar','Comics AR',2500],['whiteout-pants','Whiteout Pants',3000],
 ['whiteout-boots','Whiteout Boots',4000],['dragon-rocket','Dragon Rocket Launcher',5000],['whiteout-chestplate','Whiteout Chestplate',6000],['blackout-facemask','Blackout Facemask',8000],['redemption-python','Redemption Python',10000]
];
export const ITEMS = catalogRows.map(([id,name,value])=>({id,name,value,source:`https://steamcommunity.com/market/listings/252490/${encodeURIComponent(name)}`,image:'assets/placeholder.svg',assetStatus:'placeholder'}));

// Candidate names link to Steam's primary marketplace search. Network verification was unavailable
// in this environment, so names and external asset rights remain explicitly provisional.
export const CASES = [
  {id:'starter',name:'Первый шаг',price:250,image:'assets/placeholder.svg',itemIds:ITEMS.slice(0,5).map(x=>x.id),weights:[60,25,10,4,1]},
  {id:'field',name:'Полевая коллекция',price:1750,image:'assets/placeholder.svg',itemIds:ITEMS.slice(5,10).map(x=>x.id),weights:[60,25,10,4,1]},
  {id:'elite',name:'Трофейный запас',price:5500,image:'assets/placeholder.svg',itemIds:ITEMS.slice(10,15).map(x=>x.id),weights:[60,25,10,4,1]}
];
export const MISSION_TARGETS=[100,200,300,500];
export const MISSION_TIME_TARGETS=[3600,7200,10800,18000];
export const MISSION_REWARDS=[2500,3750,5625,8438];
export function validateItems(items=ITEMS){
  if(!Array.isArray(items))return ['Каталог предметов должен быть списком'];
  const errors=[],ids=new Set();
  for(const item of items){if(!item||typeof item!=='object'){errors.push('Некорректная запись предмета');continue}if(typeof item.id!=='string'||!item.id||ids.has(item.id))errors.push(`Некорректный или повторный ID предмета: ${item.id||'без ID'}`);else ids.add(item.id);if(typeof item.name!=='string'||!item.name||!Number.isSafeInteger(item.value)||item.value<=0||typeof item.source!=='string'||!item.source||typeof item.image!=='string'||!item.image)errors.push(`Некорректный предмет: ${item.id||'без ID'}`)}
  return errors;
}
export function validateCase(c,itemList=ITEMS){
  if(!c||typeof c!=='object')return ['Некорректная запись кейса'];
  const errors=[],ids=new Set(Array.isArray(itemList)?itemList.filter(x=>x&&typeof x.id==='string').map(x=>x.id):[]);
  if(typeof c.id!=='string'||!c.id||typeof c.name!=='string'||!c.name||!Number.isSafeInteger(c.price)||c.price<=0||!Array.isArray(c.itemIds)||c.itemIds.length!==5||new Set(c.itemIds).size!==5||!Array.isArray(c.weights)||c.weights.length!==5||c.itemIds.some(id=>!ids.has(id))||c.weights.some(x=>!Number.isFinite(x)||x<0)||c.weights.reduce((a,b)=>a+b,0)!==100)errors.push(`Некорректный кейс: ${c.id||'без ID'}`);
  return errors;
}
export function validateConfig(items=ITEMS,cases=CASES){
  const errors=validateItems(items);if(!Array.isArray(items))return errors;if(!Array.isArray(cases))return [...errors,'Список кейсов должен быть массивом'];
  const caseIds=new Set();for(const c of cases){if(!c||typeof c!=='object'){errors.push('Некорректная запись кейса');continue}if(caseIds.has(c.id))errors.push(`Повторный ID кейса: ${c.id}`);caseIds.add(c.id);errors.push(...validateCase(c,items))}
  return errors;
}
