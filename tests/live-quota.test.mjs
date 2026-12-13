import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { SessionParser } from '../runtime/session-monitor.mjs';
import { createInsightsService } from '../runtime/insights.mjs';

test('live quota updates bypass history cache and stay within the signed-in account', async t => {
  const codexHome = await fs.mkdtemp(path.join(os.tmpdir(), 'dragon-quota-'));
  const config = { id:'openai', accountId:'first', setting:{ monitorSessions:true } };
  await fs.writeFile(path.join(codexHome, 'auth.json'), JSON.stringify({auth_mode:'chatgpt'}));
  const insights = createInsightsService({ codexHome, resolve: () => config });
  t.after(async () => {
    insights.close();
    await fs.rm(codexHome, { recursive:true, force:true });
  });
  const parser = new SessionParser({ id:'fixture', onQuota:insights.observe });
  const windows = async () => (await insights.get()).subscription.windows;
  assert.deepEqual(await windows(), []);
  const now = Date.now() + 100;
  const event = { type:'event_msg', timestamp:new Date(now).toISOString(), payload:{
    type:'token_count', rate_limits:{ limit_id:'codex', primary:{
      used_percent:35, window_minutes:300, resets_at:now / 1000 + 3600
    }}
  }};
  parser.prime([event]);
  assert.deepEqual(await windows(), []);
  parser.accept(event);
  const [current] = await windows();
  assert.equal(current.key, '5h');
  assert.equal(current.remainingPercent, 65);
  assert.equal(current.freshness, 'live');
  event.payload.rate_limits.primary.resets_at = now / 1000 - 60;
  parser.accept(event);
  assert.equal((await windows())[0].freshness, 'stale');
  config.accountId = 'second';
  assert.deepEqual(await windows(), []);
});
