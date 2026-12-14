import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {assignIds,bubbleStyles} from '../runtime/bubble-style.mjs';

test('all four legacy keys migrate to fixed IDs and newer settings win',()=>{
  const old = JSON.stringify({'five-hours-label':{size:50},'five-hours':{rgb:'candy'},
    'week-label':{italic:true},week:{rgb:'ink'}});
  const styles=bubbleStyles(null,old);
  assert.equal(styles.modules['quota.5h.label'].style.size,50);
  assert.equal(styles.modules['quota.5h.value'].style.rgb,'candy');
  assert.equal(styles.modules['quota.week.label'].style.italic,true);
  assert.equal(styles.modules['quota.week.value'].style.rgb,'ink');
  styles.modules['quota.week.value'].style.rgb='mint';
  assert.deepEqual(bubbleStyles(styles,old),styles);
  assert.deepEqual(bubbleStyles(null,'invalid').modules,{});
});

test('duplicate IDs across choice branches and equal phrases are independent after migration',()=>{
  const items=[{kind:'choice',options:[1,2].map(()=>({item:{modules:[{type:'codex-quota'},{type:'random',uid:'same',lines:[{t:'Hi'},{t:'Hi'}]}]}}))}];
  const styles=bubbleStyles();
  assignIds(items,styles,JSON.stringify({'phrase:Hi':{color:'#eeeeee'}}));
  const [a,b]=items[0].options.map(o=>o.item.modules);
  assert.equal(a[0].uid,'quota');
  assert.notEqual(a[0].uid,b[0].uid);
  assert.notEqual(a[1].uid,b[1].uid);
  const [first,second]=a[1].lines;
  assert.notEqual(first.uid,second.uid);
  const uid=first.uid;
  first.t='Renamed';
  assignIds(items,styles);
  assert.equal(first.uid,uid);
  assert.equal(styles.modules[uid].style.color,'#eeeeee');
});

test('module override, inheritance and built-in fallback have stable priority',()=>{
  const window={};
  vm.runInNewContext(fs.readFileSync(new URL('../desktop/ui/module-style.js',import.meta.url),'utf8'),{window});
  const styles=bubbleStyles({schemaVersion:1,master:{size:18},modules:{x:{inherit:false,style:{size:30}}}});
  const read=()=>window.WhaleModuleStyle.resolve('x',{size:10},styles).size;
  assert.equal(read(),30);
  styles.modules.x.inherit=true;
  assert.equal(read(),18);
  styles.master={};
  assert.equal(read(),10);
});
