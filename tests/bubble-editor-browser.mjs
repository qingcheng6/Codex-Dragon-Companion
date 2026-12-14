import path from 'node:path';
import assert from 'node:assert/strict';
import {createBrowserHarness} from './browser-harness.mjs';

const harness = await createBrowserHarness(path.join(import.meta.dirname,'../qa-output/studio'));
const {page,errors,output} = harness;
page.setDefaultTimeout(5000);
const stage = page.locator('.wb-stage');
const item = i => page.locator('.wb-item').nth(i);
const right = page.locator('.wb-right');
const inherit = right.locator('input[type=checkbox]').first();
const save = page.locator('.wb-primary');
const cancel = page.locator('.wb-header button').first();
async function open() {
  await page.evaluate(()=>document.querySelector('.dshwv-menu-btn').click());
  await page.locator('#whale-tab-settings').click();
  const menu = page.locator('.whale-quota-style-menu');
  if (!await menu.evaluate(el=>el.open)) await menu.locator('summary').click();
  await menu.locator('button').click();
  await stage.locator('[data-wb-active]').waitFor();
}
async function uncovered() {
  assert.ok(await stage.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return [...el.querySelectorAll('[data-module-uid]')].every(n=>{
      const b=n.getBoundingClientRect();
      return b.top>=r.top && b.bottom<=r.bottom && b.left>=r.left && b.right<=r.right &&
        n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    });
  }));
}
try {
  await page.waitForFunction(()=>window.WhaleBubbleEditor && document.querySelector('.whale-quota-style-menu'));
  await page.evaluate(()=>WhaleI18n.setLocale('zh-CN'));
  await open();
  assert.match(await page.locator('.wb-caption').innerText(),/示例/);
  await uncovered();
  for (let i=0;i<6;i++) {
    await item(i).click();
    const uid=await item(i).getAttribute('data-uid');
    await stage.locator('[data-wb-active][data-module-uid="'+uid+'"]').waitFor();
    assert.equal(await page.locator('.dshwv-qedit:visible,.dshwv-menu-open').count(),0);
  }
  const value=stage.locator('[data-module-uid="quota.5h.value"]');
  await value.click();
  assert.equal(await item(1).getAttribute('aria-pressed'),'true');
  await inherit.uncheck();
  await value.evaluate(el=>window.originalValue=el);
  await right.locator('input[type=range]').fill('31');
  await right.locator('select').first().selectOption('forest');
  await page.waitForFunction(()=>getComputedStyle(window.originalValue).fontSize==='31px');
  assert.ok(await value.evaluate(el=>el===window.originalValue));
  await right.evaluate(el=>el.scrollTop=el.scrollHeight);
  await uncovered();
  await page.screenshot({path:path.join(output,'studio.png')});
  await page.locator('.wb-tabs button').first().click();
  await right.locator('select').first().selectOption('aurora');
  await page.waitForTimeout(100);
  assert.equal(await value.evaluate(el=>getComputedStyle(el).fontSize),'31px');
  await item(1).click();
  await inherit.check();
  await page.waitForFunction(()=>getComputedStyle(originalValue).fontSize!=='31px');
  await inherit.uncheck();
  await save.click();
  await stage.waitFor({state:'detached'});
  await page.evaluate(()=>localStorage.clear());
  await page.reload();
  await page.waitForSelector('.whale-quota-style-menu',{state:'attached'});
  await open();
  assert.equal(await value.evaluate(el=>getComputedStyle(el).fontSize),'31px');
  await item(1).click();
  assert.equal(await right.locator('select').first().inputValue(),'forest');
  await right.locator('input[type=range]').fill('17');
  await cancel.click();
  await open();
  assert.equal(await value.evaluate(el=>getComputedStyle(el).fontSize),'31px');
  for(const [width,height] of [[780,500],[390,600],[1100,850]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(120);
    await uncovered();
  }
  await item(6).click();
  const uid=await item(6).getAttribute('data-uid');
  await right.locator('input[type=text]').first().fill('Edited phrase');
  await inherit.uncheck();
  await right.locator('select').first().selectOption('mint');
  await stage.getByText('Edited phrase').waitFor();
  await save.click();
  await stage.waitFor({state:'detached'});
  await open();
  assert.equal(await item(6).getAttribute('data-uid'),uid);
  await item(6).click();
  assert.equal(await right.locator('select').first().inputValue(),'mint');
  await page.locator('.wb-library button').nth(3).click();
  await stage.locator('img').waitFor();
  await stage.locator('img').evaluate(el=>window.originalImage=el);
  await item(6).click();
  await right.locator('input[type=range]').fill('22');
  await page.waitForTimeout(150);
  assert.ok(await stage.locator('img').evaluate(el=>el===window.originalImage));
  await page.route('**/api/v1/bubbles/style',r=>r.fulfill({status:409,json:{ok:false,code:'BUBBLE_CONFLICT'}}));
  await save.click();
  await page.locator('.wb-notice').getByText(/重新打开/).waitFor();
  await cancel.click();
  await page.unroute('**/api/v1/bubbles/style');
  await page.route('**/api/insights',r=>r.fulfill({json:{subscription:{windows:[300,10080].map(windowDurationMins=>({windowDurationMins,usedPercent:19,resetsAt:Date.now()+600000,freshness:'stale'}))}}}));
  await open();
  await stage.locator('[data-stale]').first().waitFor();
  assert.match(await value.innerText(),/81/);
  assert.doesNotMatch(await page.locator('.wb-caption').innerText(),/示例/);
  assert.deepEqual(errors,[]);
  console.log('Studio preview, selection, inheritance, persistence, cancel, resizing, GIF identity, conflicts and freshness passed');
} finally { await harness.close(); }
