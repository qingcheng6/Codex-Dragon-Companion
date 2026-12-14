import assert from 'node:assert/strict';
import path from 'node:path';
import {createBrowserHarness} from './browser-harness.mjs';

const harness=await createBrowserHarness(path.join(import.meta.dirname,'../qa-output/menu'));
const {page,errors,output}=harness;
page.setDefaultTimeout(5000);
try {
  await page.waitForFunction(()=>window.WhaleDashboard);
  await page.evaluate(()=>WhaleI18n.setLocale('zh-CN'));
  const menu=page.locator('.dshwv-menu');
  await page.evaluate(()=>document.querySelector('.dshwv-menu-btn').click());
  assert.equal(await menu.locator('.whale-dashboard-tabs,details').count(),0);
  const rows=menu.locator('.dshwv-menuview>.dshwv-menu-row:visible');
  assert.equal(await rows.count(),6);
  for(const width of [284,240]){
    await menu.evaluate((m,w)=>m.style.setProperty('width',w+'px','important'),width);
    for(const lang of ['en','zh-CN']){
      await page.evaluate(lang=>WhaleI18n.setLocale(lang),lang);
      const geometry=await menu.evaluate(m=>{
        const [role,volume]=[...m.querySelectorAll('.dragon-mixer input')].map(n=>n.getBoundingClientRect());
        return [m.offsetWidth,m.offsetHeight<=300,m.scrollWidth<=m.clientWidth,role.right===volume.right,role.width>=56];
      });
      assert.deepEqual(geometry,[width,true,true,true,true]);
    }
  }
  await menu.evaluate(m=>m.style.removeProperty('width'));
  await menu.locator('[data-row=more]').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.equal(await menu.locator('#dragon-more>[data-row]:visible').count(),14);
  const checks=menu.locator('#dragon-sounds input');
  assert.equal(await checks.count(),4);
  const before=await checks.first().isChecked();
  await checks.first().click();
  assert.equal(await page.evaluate(()=>WhaleFeedback.enabled('press')),!before);
  await checks.first().click();
  await page.keyboard.press('Escape');
  await menu.locator('#dragon-sounds').waitFor({state:'hidden'});
  assert.equal(await menu.locator('.dragon-quota').count(),2);
  await menu.locator('[data-row=alert]').click();
  await page.locator('#threshold-five').fill('25');
  await page.locator('.dragon-actions button').last().click();
  await menu.locator('[data-row=alert]').waitFor();
  assert.equal(await page.evaluate(async()=> (await WhaleApi.thresholds()).five),25);
  await menu.locator('.dragon-version').click();
  await menu.locator('.dragon-status .whale-metric').first().waitFor();
  assert.doesNotMatch(await menu.locator('.dragon-status:visible').innerText(),/Administrator|panels[.]/);
  await menu.locator('.dragon-back').click();
  await menu.locator('[data-mode=api]').click();
  await menu.locator('[data-row=currency]').waitFor();
  assert.equal(await menu.locator('#dragon-more>[data-row]:visible').count(),14);
  assert.equal(await rows.count(),6);
  await menu.locator('[data-row=usage]').click();
  await menu.locator('[data-action=usage-history]').waitFor();
  await menu.locator('.dragon-back').click();
  await menu.locator('[data-mode=subscription]').click();
  await menu.locator('[data-row=usage]').click();
  await menu.locator('.dragon-quota').first().waitFor();
  await menu.locator('.dragon-back').click();
  await menu.locator('[data-row=more]').click();
  await page.setViewportSize({width:360,height:380});
  await rows.first().focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.evaluate(()=>document.activeElement.closest('[data-row]').dataset.row),'role');
  await page.keyboard.press('Escape');
  await page.evaluate(()=>window.dispatchEvent(new Event('whale-show-settings')));
  await page.setViewportSize({width:1100,height:850});
  await menu.locator('[data-row=studio]').click();
  await page.locator('.wb-panel').waitFor();
  assert.equal(await page.locator('.wb-item').count(),72);
  await page.locator('.wb-header button').first().click();
  const summary=await page.evaluate(async()=>{
    const api=WhaleAccountView;
    const defaults=api.defaultPhraseLines();
    const old=defaults.slice(0,6).map((l,i)=>({...l,uid:'old'+i,w:7}));
    const draft={items:[{modules:[{type:'random',lines:old}]}]};
    api.expandBuiltins(draft);api.expandBuiltins(draft);
    const personal=[{t:'Personal',uid:'mine'}];
    api.expandBuiltins({items:[{modules:[{type:'random',lines:personal}]}]});
    const clipped=[];
    for (const locale of ['zh-CN','en']) {
      WhaleI18n.setLocale(locale);
      api.toggleBubble(document.querySelector('.dshwv-root'));
      const view=document.querySelector('.whale-quota-content');
      for (const line of api.defaultPhraseLines()) {
        view.replaceChildren();
        api.renderPhrase(view,{key:line.i18nKey.slice(7),style:line},null);
        if(view.scrollWidth>view.clientWidth+1 || view.scrollHeight>view.clientHeight+1) clipped.push(line.i18nKey);
      }
      api.close();
    }
    return {count:old.length,weight:old[0].w,unique:new Set(old.map(l=>l.uid)).size,
      custom:personal.length,clipped,looks:new Set(old.map(l=>l.rgb||'solid')).size};
  });
  assert.equal(summary.count,66);assert.equal(summary.unique,66);
  assert.equal(summary.weight,7);assert.equal(summary.custom,1);
  assert.ok(summary.looks>=8);assert.deepEqual(summary.clipped,[]);
  assert.deepEqual(errors,[]);
  console.log('Menu, language, API access, studio, phrase migration and 132 bilingual render checks passed');
} finally { await harness.close(); }
