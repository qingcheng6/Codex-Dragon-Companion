import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { UiStateStore } = require('../desktop/ui-state-store.cjs');

test('UI state flush preserves the newest update across queued asynchronous writes', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'whale-render-state-'));
  t.after(async () => {
    const resolved = path.resolve(directory);
    assert.ok(resolved.startsWith(path.resolve(os.tmpdir()) + path.sep) && path.basename(resolved).startsWith('whale-render-state-'));
    await fs.rm(resolved, { recursive: true });
  });
  const file = path.join(directory, 'ui-state.json'), store = new UiStateStore(file);
  store.set({ 'dshw-pos': 'old', secret: 'not accepted' });
  const first = store.flush();
  for (let i = 0; i < 100; i++) store.set({ 'dshw-pos': String(i), 'dshw-role': 'default' });
  await Promise.all([first, store.flush()]);
  assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), { 'dshw-pos': '99', 'dshw-role': 'default' });
  assert.deepEqual(new UiStateStore(file).get(), store.get());
  assert.deepEqual(await fs.readdir(directory), ['ui-state.json']);
});

test('UI state ignores invalid updates without discarding the cached settings', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'whale-render-state-'));
  t.after(async () => {
    const resolved = path.resolve(directory);
    assert.ok(resolved.startsWith(path.resolve(os.tmpdir()) + path.sep) && path.basename(resolved).startsWith('whale-render-state-'));
    await fs.rm(resolved, { recursive: true });
  });
  const store = new UiStateStore(path.join(directory, 'ui-state.json'));
  store.set({ 'dshw-pos': 'saved' }); store.set(null); store.set([]); store.set('bad');
  await store.flush(); assert.equal(store.get()['dshw-pos'], 'saved');
});

test('appearance migrates without losing old keys and preserves unsupported settings files', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dragon-appearance-'));
  t.after(() => fs.rm(directory, {recursive:true, force:true}));
  const file = path.join(directory, 'ui-state.json');
  const settings = path.join(directory, 'settings.json');
  const legacy = { 'dshw-theme':'dark', 'dshw-pos':'old', 'dshw-quota-module-styles':'{"week":{"rgb":"ink"}}' };
  await fs.writeFile(file, JSON.stringify(legacy));
  const store = new UiStateStore(file);
  await store.flush();
  const migrated = JSON.parse(await fs.readFile(settings, 'utf8'));
  assert.equal(migrated.schemaVersion, 1);
  assert.equal(migrated.appearance['dshw-theme'], 'dark');
  assert.equal(migrated.appearance['dshw-pos'], undefined);
  assert.deepEqual(new UiStateStore(file).get(), legacy);
  store.set({...legacy, 'dshw-theme':'unknown'});
  assert.equal(store.get()['dshw-theme'], 'dark');
  await store.flush();
  const future = JSON.stringify({schemaVersion:99});
  await fs.writeFile(settings, future);
  const compatibility = new UiStateStore(file);
  compatibility.set({...legacy, 'dshw-theme':'light'});
  await compatibility.flush();
  assert.equal(await fs.readFile(settings, 'utf8'), future);
});
