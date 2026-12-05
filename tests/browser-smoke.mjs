// Optional browser acceptance smoke. Requires playwright-core and an already installed Chromium.
// See README.md for invocation and runtime environment variables; this script never installs tooling.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const corePath = process.env.RUSTUP_PLAYWRIGHT_CORE;
const browserPath = process.env.RUSTUP_CHROMIUM;
if (!corePath || !browserPath) throw new Error('Set RUSTUP_PLAYWRIGHT_CORE and RUSTUP_CHROMIUM; see README.md');
const { chromium } = await import(pathToFileURL(corePath));
const browser = await chromium.launch({executablePath: browserPath, headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
const fixture = (balance=10000, inventory=[]) => ({schema:1,revision:0,balance,inventory,opened:0,upgrades:{attempts:0,successes:0},activeSeconds:0,claimed:{cases:0,upgrades:0,time:0},rewardOperations:[]});
const errors=[];
try {
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.addInitScript(({save})=>{Math.random=()=>0;if(!sessionStorage.getItem('rustup-smoke-fixture')){localStorage.setItem('rustup.guest.v1',JSON.stringify(save));sessionStorage.setItem('rustup-smoke-fixture','1')}}, {save:fixture()});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>/yandex|fonts\.google|gstatic/i.test(r.request().url())?r.abort():r.continue());
  await page.goto(process.env.RUSTUP_DEV_URL||'http://127.0.0.1:4173');
  await page.locator('#page-cases .case-card').first().waitFor({state:'visible',timeout:15000});
  const initial=10000;
  const waitForFinished=()=>page.locator('.opening-results:not(.is-rolling)').waitFor({timeout:8000});
  const open=async count=>{
    if(await page.locator('.opening-results').count())await page.locator('[data-repeat-opening]').click();
    await page.locator(`[data-count="${count}"]`).click();
    const launch=page.locator('[data-open-batch]');await launch.click();
    if(count===10)await launch.dispatchEvent('click');
    await page.locator('.opening-results.is-rolling').waitFor({timeout:3000});
    await waitForFinished();
    assert.equal(await page.locator('.roulette-item').count(),count);
    return page.locator('.roulette-item').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();const w=n.querySelector('.roulette-window').getBoundingClientRect();const p=n.querySelector('.roulette-pointer').getBoundingClientRect();return {x:r.x,y:r.y,cx:w.x+w.width/2,px:p.x+p.width/2,w:w.width,win:n.classList.contains('is-winner')}}));
  };
  await page.locator('#page-cases .case-card').first().click();await page.locator('.case-detail').waitFor();
  for(const count of [1,5,6,10]){
    const boxes=await open(count);
    for(const b of boxes)assert.ok(Math.abs(b.cx-b.px)<1.1,'winning tile stays centered under its pointer');
    if(count===1){assert.ok(boxes[0].w>=500,'single result is enlarged');const grid=await page.locator('.roulette-grid').boundingBox();assert.ok(Math.abs(boxes[0].x+boxes[0].w/2-(grid.x+grid.width/2))<2,'single result is centered in results area')}
    if(count===5){assert.ok(boxes.every(b=>Math.abs(b.y-boxes[0].y)<1),'five results share one row')}
    if(count===6){assert.ok(boxes.slice(0,5).every(b=>Math.abs(b.y-boxes[0].y)<1));assert.ok(boxes[5].y>boxes[0].y,'sixth result starts second row')}
    if(count===10){assert.ok(boxes.slice(0,5).every(b=>Math.abs(b.y-boxes[0].y)<1));assert.ok(boxes.slice(5).every(b=>Math.abs(b.y-boxes[5].y)<1));assert.ok(boxes[5].y>boxes[0].y,'ten results use two rows of five')}
  }
  assert.equal(Number((await page.locator('#balance').innerText()).replace(/\D/g,'')),initial-22*250);

  // Resizing during motion re-measures the winning tile against the live viewport.
  await page.locator('[data-repeat-opening]').click();await page.locator('[data-count="1"]').click();await page.locator('[data-open-batch]').click();
  await page.locator('.opening-results.is-rolling').waitFor();await page.setViewportSize({width:960,height:1000});await waitForFinished();
  let centered=await page.locator('.roulette-item').first().evaluate(n=>{const w=n.querySelector('.roulette-window').getBoundingClientRect(),p=n.querySelector('.roulette-pointer').getBoundingClientRect();return Math.abs(w.x+w.width/2-p.x-p.width/2)});
  assert.ok(centered<1.1,'resized result remains centered');
  const columns=await page.locator('.roulette-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.equal(columns,3,'tablet-width layout uses fewer columns');

  // Leaving during animation cancels only display; committed inventory survives and is not replayed.
  await page.locator('[data-repeat-opening]').click();await page.locator('[data-count="2"]').click();await page.locator('[data-open-batch]').click();await page.locator('.opening-results.is-rolling').waitFor();
  await page.locator('[data-page="inventory"]').click();assert.equal(await page.locator('#page-inventory .owned-card').count(),25);
  await page.locator('[data-page="cases"]').click();await page.locator('#page-cases .case-card').first().click();
  assert.equal(await page.locator('.opening-results').count(),0,'old animation/result is not replayed on return');
  assert.equal(Number((await page.locator('#balance').innerText()).replace(/\D/g,'')),initial-25*250);
  await context.close();

  const mobileContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await mobileContext.addInitScript(({save})=>{Math.random=()=>0;localStorage.setItem('rustup.guest.v1',JSON.stringify(save))},{save:fixture()});
  const mobile=await mobileContext.newPage();mobile.on('pageerror',e=>errors.push(e.message));
  await mobile.route('**/*',r=>/yandex|fonts\.google|gstatic/i.test(r.request().url())?r.abort():r.continue());
  await mobile.goto(process.env.RUSTUP_DEV_URL||'http://127.0.0.1:4173');await mobile.locator('#page-cases .case-card').first().click();
  await mobile.locator('[data-count="10"]').click();await mobile.locator('[data-open-batch]').click();await mobile.locator('.opening-results:not(.is-rolling)').waitFor({timeout:2000});
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'phone layout has no horizontal overflow');
  assert.equal(await mobile.locator('.roulette-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
  await mobileContext.close();

  const wheelContext=await browser.newContext({viewport:{width:1200,height:900}});
  await wheelContext.addInitScript(({save})=>{Math.random=()=>0;localStorage.setItem('rustup.guest.v1',JSON.stringify(save))},{save:fixture(1000,[{instanceId:'smoke-item',itemId:'tempered-ak'}])});
  const wheel=await wheelContext.newPage();wheel.on('pageerror',e=>errors.push(e.message));
  await wheel.route('**/*',r=>/yandex|fonts\.google|gstatic/i.test(r.request().url())?r.abort():r.continue());
  await wheel.goto(process.env.RUSTUP_DEV_URL||'http://127.0.0.1:4173');await wheel.locator('[data-page="upgrade"]').click();await wheel.locator('[data-select="smoke-item"]').click();await wheel.locator('#target-id').selectOption('alien-red');
  await wheel.evaluate(()=>document.querySelector('#upgrade-wheel-needle').addEventListener('transitionrun',()=>window.__arrowStarted=true,{once:true}));
  await wheel.locator('#upgrade-button').click();await wheel.waitForFunction(()=>window.__arrowStarted===true);
  const wheelState=await wheel.evaluate(()=>({face:getComputedStyle(document.querySelector('#upgrade-wheel-face')).transform,needle:getComputedStyle(document.querySelector('#upgrade-wheel-needle')).transform}));
  assert.equal(wheelState.face,'none','disk and sector remain stationary');assert.notEqual(wheelState.needle,'none','separate arrow layer rotates');
  await wheel.locator('#result-dialog').waitFor({state:'visible',timeout:7000});await wheelContext.close();
  assert.deepEqual(errors,[]);
  console.log('Browser acceptance passed: result grids 1/5/6/10, winner centering and resize, navigation/repeat guards, mobile reduced motion/overflow, stationary upgrade disk with rotating arrow.');
} finally {await browser.close()}
