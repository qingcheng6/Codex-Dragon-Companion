import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDispatcher } from '../runtime/dispatcher.mjs';

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whale-commit-'));
  const service = { config: { resolve: () => ({ setting: {} }) }, usageScopes: () => ({ok:true,scopes:[]}),
    usageRecords: ({scope}) => ({ok:true,requestedScope:scope}), close: async () => {} };
  const server = createDispatcher({dataDir:dir,service,monitor:false,autoRefresh:false});
  t.after(async()=>{await server.close();assert.ok(path.resolve(dir).startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(dir).startsWith('whale-commit-'));fs.rmSync(dir,{recursive:true,force:true});});
  return async (url, method='GET', body) => {const r=await server.dispatch(url,{method,body});return {status:r.status,data:JSON.parse(r.body.toString())};};
}
test('independent preference writes merge at commit instead of erasing unrelated saved fields', async t=>{
 const request=setup(t);
 assert.equal((await request('/dsh-whale/size.json','PUT',{scale:1.7,sound:false,vol:0.6,turnCostOn:false})).status,200);
 assert.equal((await request('/dsh-whale/size.json','PUT',{vol:0.2})).status,200);
 const saved=(await request('/dsh-whale/size.json')).data;
 assert.equal(saved.scale,1.7);assert.equal(saved.vol,0.2);assert.equal(saved.sound,false);assert.equal(saved.turnCostOn,false);
});
test('stale bubble editor cannot resurrect deleted modules and conflict keeps newest configuration',async t=>{
 const request=setup(t),initial=(await request('/dsh-whale/bubble.json')).data;
 const first=await request('/dsh-whale/bubble.json','POST',{v:1,items:[],lib:[{id:'old-module',type:'text'}],expectedRevision:initial.revision});
 assert.equal(first.status,200);
 const second=await request('/dsh-whale/bubble.json','POST',{v:1,items:[],lib:[],expectedRevision:first.data.revision});
 assert.equal(second.status,200);
 const stale=await request('/dsh-whale/bubble.json','POST',{v:1,items:[],lib:[{id:'old-module',type:'text'}],expectedRevision:first.data.revision});
 assert.equal(stale.status,409);assert.equal(stale.data.ok,false);
 const saved=(await request('/dsh-whale/bubble.json')).data;
 assert.deepEqual(saved.config.lib,[]);assert.equal(saved.revision,second.data.revision);
});
test('historical account selection reaches service and scopes have a read-only endpoint',async t=>{
 const request=setup(t);
 assert.deepEqual((await request('/api/usage-scopes')).data,{ok:true,scopes:[]});
 assert.equal((await request('/dsh-whale/usage-records.json?scope=synthetic-scope')).data.requestedScope,'synthetic-scope');
 assert.notEqual((await request('/api/usage-scopes','POST')).status,200);
});

test('bubble style and sequence share one revision, restore after reload and reject stale edits',async t=>{
  const request=setup(t);
  const url='/api/v1/bubbles/style';
  const {data}=await request(url);
  const payload={expectedRevision:data.revision,items:[{kind:'custom',modules:[{type:'codex-quota'},{type:'random',lines:[{t:'One'},{t:'One'}]}]}],
    presentation:'classic',lib:[],styles:{schemaVersion:1,master:{rgb:'mint'},modules:{'quota.5h.label':{inherit:false,style:{size:23}}}}};
  const first=await request(url,'PUT',payload);
  assert.equal(first.status,200);
  const saved=(await request(url)).data;
  assert.equal(saved.styles.master.rgb,'mint');
  assert.equal(saved.styles.modules['quota.5h.label'].style.size,23);
  assert.equal(saved.config.presentation,'classic');
  const lines=saved.config.items[0].modules[1].lines;
  assert.notEqual(lines[0].uid,lines[1].uid);
  lines[0].t='New';
  saved.styles.modules[lines[0].uid]={inherit:false,style:{bold:true}};
  const second=await request(url,'PUT',{...saved.config,styles:saved.styles,expectedRevision:saved.revision});
  assert.equal(second.status,200);
  assert.equal(second.data.config.items[0].modules[1].lines[0].uid,lines[0].uid);
  assert.equal(second.data.styles.modules[lines[0].uid].style.bold,true);
  assert.equal((await request(url,'PUT',payload)).status,409);
  assert.equal((await request(url,'PUT',{...payload,styles:{schemaVersion:2}})).status,400);
  assert.equal((await request(url)).data.revision,second.data.revision);
});
