import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough,Writable} from 'node:stream';
import {readFileSync} from 'node:fs';
import {mkdtemp,readFile,rm,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

let api = {};
try { api = await import('../dist/monitor/account-usage.js'); } catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
let agApi = {};
try { agApi = await import('../dist/monitor/antigravity-usage.js'); } catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
let museApi = {};
try { museApi = await import('../dist/monitor/muse-usage.js'); } catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
let claudeApi = {};
try { claudeApi = await import('../dist/monitor/claude-usage.js'); } catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
let trayApi = {};
try { trayApi = await import('../dist/main/tray-badge.js'); } catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
let loginApi = {};
try { loginApi = await import('../dist/main/provider-login.js'); } catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
const implementation = () => assert.equal(typeof api.normalizeUsage, 'function', 'account usage implementation is required');
const now = Date.parse('2026-10-20T00:00:00Z');
const response = (overrides = {}) => ({rateLimits: {limitId:'codex', planType:'pro', primary:{usedPercent:28,windowDurationMins:300,resetsAt:1792458000}, secondary:{usedPercent:62,windowDurationMins:10080,resetsAt:1792972800}, credits:{balance:'1250.5',hasCredits:true,unlimited:false}, ...overrides}});

test('remaining percentages, credits and windows come from the account response', () => {
  implementation();
  const result = api.normalizeUsage(response(), now);
  assert.equal(result.buckets[0].primary.remainingPercent,72);
  assert.equal(result.buckets[0].secondary.remainingPercent,38);
  assert.equal(result.buckets[0].primary.label,'5-hour window / 5時間枠');
  assert.equal(result.buckets[0].secondary.label,'Weekly window / 週間枠');
  assert.deepEqual(result.credits,{kind:'balance',balance:'1250.5'});
});
test('missing or invalid quota never turns into 100 percent remaining', () => {
  implementation();
  for (const value of [undefined,null,'',NaN,-1,101,'28',Infinity]) {
    const result=api.normalizeUsage(response({primary:{usedPercent:value},secondary:null,credits:null}),now);
    assert.equal(result.buckets[0].primary,null);
    assert.equal(result.credits.kind,'unavailable');
  }
});
test('zero balance is real and missing balance is unknown', () => {
  implementation();
  assert.deepEqual(api.normalizeUsage(response({credits:{balance:'0',hasCredits:false,unlimited:false}}),now).credits,{kind:'balance',balance:'0'});
  assert.deepEqual(api.normalizeUsage(response({credits:{balance:null,hasCredits:false,unlimited:false}}),now).credits,{kind:'unavailable',balance:null});
  assert.deepEqual(api.normalizeUsage(response({credits:{unlimited:true}}),now).credits,{kind:'unlimited',balance:null});
  assert.equal(api.normalizeUsage(response({credits:{balance:'not-a-number'}}),now).credits.kind,'unavailable');
});
test('unlimited and fractional quota remain accurate', () => {
  implementation();
  const result=api.normalizeUsage(response({primary:{usedPercent:0.5,windowDurationMins:60,resetsAt:null},credits:{unlimited:true}}),now);
  assert.equal(result.buckets[0].primary.remainingPercent,99.5);
  assert.equal(result.buckets[0].primary.label,'1-hour window / 1時間枠');
  assert.equal(result.buckets[0].primary.resetsAt,null);
});
test('multiple buckets are distinct and the legacy bucket is not duplicated', () => {
  implementation();
  const input=response();
  input.rateLimitsByLimitId={spark:{limitId:'spark',limitName:'Spark',primary:{usedPercent:8,windowDurationMins:300}},codex:input.rateLimits};
  const result=api.normalizeUsage(input,now);
  assert.deepEqual(result.buckets.map(x=>x.id),['codex','spark']);
  assert.equal(result.buckets[1].primary.remainingPercent,92);
});
test('other usage window durations and unknown durations have bilingual labels', () => {
  for (const [duration, label] of [
    [2880,'2-day window / 2日間枠'], [120,'2-hour window / 2時間枠'],
    [90,'90-minute window / 90分間枠'], [undefined,'Usage window / 利用枠']
  ]) {
    const result=api.normalizeUsage(response({primary:{usedPercent:20,windowDurationMins:duration}}),now);
    assert.equal(result.buckets[0].primary.label,label);
  }
});
test('identity and arbitrary backend text never pass to the renderer', () => {
  implementation();
  const input=response(); input.accountId='private-account'; input.email='private@example.com'; input.rawToken='secret';
  const result=JSON.stringify(api.normalizeUsage(input,now));
  assert.equal(/private|secret/.test(result),false);
});
test('only initialization and rate-limit reads may be sent to Codex', () => {
  implementation();
  const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
  assert.deepEqual(api.makeReadRequest('initialize',1).params.clientInfo,{
    name:'codex-usage-overlay',title:'Codex Usage / Codex 残量',version
  });
  assert.doesNotThrow(()=>api.makeReadRequest('account/rateLimits/read',2));
  for(const method of ['turn/start','thread/start','account/logout','account/rateLimitResetCredit/consume','account/sendAddCreditsNudgeEmail']) {
    assert.throws(()=>api.makeReadRequest(method,3),/not allowed/);
  }
});
test('unknown response fails instead of inventing a quota', () => {
  implementation();
  assert.throws(()=>api.normalizeUsage({},now),/rate limit/i);
});

function fakeTransport(mode='ready',{duplicateErrors=1,responseDelayMs=0}={}) {
  const child=new EventEmitter(); child.stdout=new PassThrough(); child.stderr=new PassThrough(); child.killed=false;
  const methods=[],requests=[];let reads=0;
  child.kill=()=>{child.killed=true;queueMicrotask(()=>child.emit('exit',0));};
  child.stdin=new Writable({write(chunk,_encoding,done){
    const message=JSON.parse(chunk.toString());methods.push(message.method);requests.push(message);done();
    if(mode==='hang'||!message.id)return;
    let reply;
    if(message.id===1)reply={id:1,result:{}};
    else if(mode==='error')reply={id:message.id,error:{message:'secret-account-token'}};
    else if(Array.isArray(mode)&&mode[reads])reply={id:message.id,error:mode[reads++]};
    else {
      const result=response();result.rateLimitsByLimitId={japanese:{limitName:'追加の利用枠',primary:{usedPercent:20}}};
      reply={id:message.id,result};
    }
    const emitReply=()=>{
      const bytes=Buffer.from(JSON.stringify(reply)+'\n');
      if(mode==='split')for(const byte of bytes)child.stdout.write(Buffer.from([byte]));
      else {child.stdout.write(bytes);if(reply.error)for(let i=1;i<duplicateErrors;i++)child.stdout.write(bytes);}
    };
    if(responseDelayMs)setTimeout(emitReply,responseDelayMs);else queueMicrotask(emitReply);
  }});
  return {child,methods,requests,spawnProcess:()=>child};
}
test('transport sends only read requests, publishes data and closes its own process',async()=>{
  implementation();const transport=fakeTransport();
  const value=await api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000});
  assert.equal(value.buckets[0].primary.remainingPercent,72);
  assert.deepEqual(transport.methods,['initialize','initialized','account/rateLimits/read']);
  assert.equal(transport.child.killed,true);
});
test('transport timeout closes the process and never invents a result',async()=>{
  implementation();const transport=fakeTransport('hang');
  await assert.rejects(api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:20}),error=>error.code==='timeout');
  assert.equal(transport.child.killed,true);
});
test('backend errors do not reveal backend text or credentials',async()=>{
  implementation();const transport=fakeTransport('error');
  await assert.rejects(api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000}),error=>error.code==='account'&&!/secret/.test(error.message));
});
test('UTF-8 labels remain intact across arbitrary stream chunks',async()=>{
  implementation();const transport=fakeTransport('split');
  const value=await api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000});
  assert.equal(value.buckets[1].title,'追加の利用枠');
});
test('quitting cancels the owned helper immediately',async()=>{
  implementation();const transport=fakeTransport('hang'),controller=new AbortController();
  const pending=api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000,signal:controller.signal});
  controller.abort();
  await assert.rejects(pending,error=>error.code==='cancelled');
  assert.equal(transport.child.killed,true);
});
test('out-of-range reset timestamps remain unavailable',()=>{
  implementation();
  assert.equal(api.normalizeUsage(response({primary:{usedPercent:20,resetsAt:1e20}}),now).buckets[0].primary.resetsAt,null);
});
test('a termination request is not mistaken for confirmed process exit',async()=>{
  const transport=fakeTransport();let closed=false;
  transport.child.kill=()=>{setTimeout(()=>{closed=true;transport.child.emit('exit',0);},20);return true;};
  await api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000});
  assert.equal(closed,true);
});
test('failed termination is reported rather than claiming cleanup',async()=>{
  const transport=fakeTransport();transport.child.kill=()=>false;
  await assert.rejects(api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000,closeTimeoutMs:25}),error=>error.code==='cleanup');
});

const droppedResponse={code:-32603,message:'failed to fetch codex rate limits: error sending request for url (https://chatgpt.com/backend-api/wham/usage)'};
const readRequests=transport=>transport.requests.filter(request=>request.method==='account/rateLimits/read');

test('a dropped usage response recovers on the same helper with a fresh request ID',async()=>{
  const transport=fakeTransport([droppedResponse]);let spawns=0;
  const value=await api.readAccountUsage({executable:'fixture',spawnProcess:()=>{spawns++;return transport.child;},timeoutMs:1000,retryDelayMs:1});
  assert.equal(value.buckets[0].primary.remainingPercent,72);
  assert.equal(spawns,1);
  assert.deepEqual(transport.methods,['initialize','initialized','account/rateLimits/read','account/rateLimits/read']);
  assert.equal(new Set(readRequests(transport).map(request=>request.id)).size,2);
  assert.equal(transport.child.killed,true);
});

test('repeated transport failure stops after three reads without exposing backend text',async()=>{
  const transport=fakeTransport(Array(10).fill(droppedResponse));
  await assert.rejects(api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000,retryDelayMs:1}),error=>error.code==='network'&&!error.message.includes('https://'));
  assert.equal(readRequests(transport).length,3);
  assert.equal(transport.child.killed,true);
});

test('duplicate failure responses cannot queue extra read attempts',async()=>{
  const transport=fakeTransport(Array(10).fill(droppedResponse),{duplicateErrors:3,responseDelayMs:10});
  await assert.rejects(api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000,retryDelayMs:5}),error=>error.code==='network');
  assert.equal(readRequests(transport).length,3);
});

test('authentication and other permanent errors are never retried',async()=>{
  for(const error of [{code:-32603,message:'failed to fetch codex rate limits: unexpected status 401 Unauthorized'}, {code:-32603,message:'failed to fetch codex rate limits: error sending request: 401 Unauthorized'}, {code:-32603,message:'failed to fetch codex rate limits: error sending request: invalid certificate'}, {code:-32603,message:'secret-account-token'}]){
    const transport=fakeTransport([error]);
    await assert.rejects(api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000,retryDelayMs:1}),value=>value.code==='account');
    assert.equal(readRequests(transport).length,1);
  }
});

test('cancelling during retry prevents another request and closes the helper',async()=>{
  const transport=fakeTransport([droppedResponse]),controller=new AbortController();
  const pending=api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:1000,retryDelayMs:50,signal:controller.signal});
  setTimeout(()=>controller.abort(),10);
  await assert.rejects(pending,error=>error.code==='cancelled');
  await new Promise(resolve=>setTimeout(resolve,60));
  assert.equal(readRequests(transport).length,1);
  assert.equal(transport.child.killed,true);
});

test('the original overall deadline also bounds retry delays',async()=>{
  const transport=fakeTransport([droppedResponse]);
  await assert.rejects(api.readAccountUsage({executable:'fixture',spawnProcess:transport.spawnProcess,timeoutMs:20,retryDelayMs:50}),error=>error.code==='timeout');
  await new Promise(resolve=>setTimeout(resolve,60));
  assert.equal(readRequests(transport).length,1);
  assert.equal(transport.child.killed,true);
});

test('public error messages distinguish transport failures and never forward arbitrary errors',()=>{
  assert.equal(typeof api.usageErrorMessage,'function');
  assert.equal(api.usageErrorMessage(new api.UsageReadError('network')),'Connection interrupted / Codexとの通信が途切れました');
  assert.equal(api.usageErrorMessage(new api.UsageReadError('timeout')),'Request timed out / 取得がタイムアウトしました');
  assert.equal(api.usageErrorMessage({code:'network',message:'secret-account-token'}),'Could not read usage data / 残量データを確認できませんでした');
  assert.equal(api.usageErrorMessage(new Error('secret-account-token')),'Could not read usage data / 残量データを確認できませんでした');
});

const agPayload = (overrides = {}) => ({
  conversation_id: 'private-conv-id',
  status: 'SUCCESS',
  command: {
    name: 'usage',
    data: {
      groups: [
        {
          name: 'Gemini Models',
          buckets: [
            { id: 'gemini-weekly', window: 'weekly', remaining_fraction: 0.9732, reset_time: '2026-12-28T00:30:10Z' },
            { id: 'gemini-5h', window: '5h', remaining_fraction: 0.8928, reset_time: '2026-12-25T06:33:14Z' }
          ]
        },
        {
          name: 'Claude and GPT models',
          buckets: [
            { id: '3p-weekly', window: 'weekly', remaining_fraction: 1 },
            { id: '3p-5h', window: '5h', remaining_fraction: 1 }
          ]
        }
      ]
    }
  },
  ...overrides
});

function fakeAgySpawn(plans) {
  const calls = [];
  let index = 0;
  return {
    calls,
    spawnProcess(command, args) {
      const plan = plans[Math.min(index++, plans.length - 1)];
      calls.push({ command, args });
      const child = new EventEmitter();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.killed = false;
      child.kill = () => {
        child.killed = true;
        if (plan.refuseKill) return false;
        queueMicrotask(() => child.emit('exit', null));
        return true;
      };
      if (plan.mode === 'hang') return child;
      queueMicrotask(() => {
        if (plan.stdout) child.stdout.write(plan.stdout);
        if (plan.stderr) child.stderr.write(plan.stderr);
        child.emit('exit', plan.code ?? 0);
      });
      return child;
    }
  };
}

test('Antigravity usage normalizes 5h and weekly windows and strips unrelated metadata', () => {
  const result = agApi.normalizeAntigravityUsage(agPayload(), now);
  assert.equal(result.buckets.length, 2);
  assert.equal(result.buckets[0].title, 'Gemini Models');
  assert.equal(result.buckets[0].primary.label, '5-hour window / 5時間枠');
  assert.equal(result.buckets[0].primary.remainingPercent, 89.3);
  assert.equal(result.buckets[0].secondary.label, 'Weekly window / 週間枠');
  assert.equal(result.buckets[0].secondary.remainingPercent, 97.3);
  assert.equal(result.buckets[0].primary.resetsAt, Math.floor(Date.parse('2026-12-25T06:33:14Z') / 1000));
  assert.equal(result.buckets[1].primary.remainingPercent, 100);
  assert.equal(result.buckets[1].primary.resetsAt, null);
  assert.equal(/private-conv-id/.test(JSON.stringify(result)), false);
});

test('Antigravity invalid remaining_fraction never becomes 100 percent', () => {
  for (const bad of [undefined, null, '', NaN, -0.01, 1.01, '0.5', Infinity]) {
    const payload = agPayload({
      command: { name: 'usage', data: { groups: [{ name: 'Gemini Models', buckets: [{ window: '5h', remaining_fraction: bad }] }] } }
    });
    const result = agApi.normalizeAntigravityUsage(payload, now);
    assert.equal(result.buckets[0].primary, null);
  }
  assert.throws(() => agApi.normalizeAntigravityUsage({ status: 'ERROR' }, now));
  assert.throws(() => agApi.normalizeAntigravityUsage({ status: 'SUCCESS', command: { name: 'usage', data: { groups: [] } } }, now));
});

test('Antigravity transport passes only read-only usage --json args and retries transient timeout once', async () => {
  const runner = fakeAgySpawn([
    { code: 1, stderr: 'Error: retrieving quota summary: context deadline exceeded\n' },
    { code: 0, stdout: JSON.stringify(agPayload()) + '\n' }
  ]);
  const result = await agApi.readAntigravityUsage({
    executable: 'agy-fixture',
    spawnProcess: runner.spawnProcess,
    timeoutMs: 1000,
    overallTimeoutMs: 2000,
    retryDelayMs: 1
  });
  assert.equal(runner.calls.length, 2);
  assert.deepEqual(runner.calls[0].args, ['usage', '--json']);
  assert.equal(result.buckets[0].primary.remainingPercent, 89.3);
});

test('Antigravity auth error is never retried and never exposes secret text', async () => {
  const runner = fakeAgySpawn([
    { code: 1, stderr: '401 Unauthorized: secret-oauth-token\n' }
  ]);
  await assert.rejects(
    agApi.readAntigravityUsage({
      executable: 'agy-fixture',
      spawnProcess: runner.spawnProcess,
      timeoutMs: 1000,
      overallTimeoutMs: 2000,
      retryDelayMs: 1
    }),
    error => error.code === 'account' && !/secret-oauth-token/.test(error.message)
  );
  assert.equal(runner.calls.length, 1);
});

test('Antigravity timeout and abort terminate child process cleanly', async () => {
  const timeoutRunner = fakeAgySpawn([{ mode: 'hang' }]);
  await assert.rejects(
    agApi.readAntigravityUsage({
      executable: 'agy-fixture',
      spawnProcess: timeoutRunner.spawnProcess,
      timeoutMs: 25,
      overallTimeoutMs: 30,
      maxAttempts: 1
    }),
    error => error.code === 'timeout'
  );
  const controller = new AbortController();
  const abortRunner = fakeAgySpawn([{ mode: 'hang' }]);
  const pending = agApi.readAntigravityUsage({
    executable: 'agy-fixture',
    spawnProcess: abortRunner.spawnProcess,
    timeoutMs: 1000,
    overallTimeoutMs: 2000,
    signal: controller.signal
  });
  controller.abort();
  await assert.rejects(pending, error => error.code === 'cancelled');
});

test('Muse usage normalizes allowance windows and handles no_allowance without inventing percentages', () => {
  const active = museApi.normalizeMuseUsage({
    schemaVersion: 1,
    allowance: {
      tier: 'pro',
      window: { usedPercent: 18.5, resetsAtMs: now + 3600_000, windowDurationMins: 300 },
      weekly: { usedPercent: 40, resetsAtMs: now + 86400_000 }
    }
  }, now);
  assert.equal(active.status, 'ready');
  assert.equal(active.plan, 'pro');
  assert.equal(active.buckets[0].primary.remainingPercent, 81.5);
  assert.equal(active.buckets[0].secondary.remainingPercent, 60);

  const none = museApi.normalizeMuseUsage({ schemaVersion: 1, allowance: null, reason: 'no_allowance' }, now);
  assert.equal(none.status, 'unavailable');
  assert.equal(none.buckets.length, 0);
  assert.match(none.message, /Muse Code/);

  assert.throws(() => museApi.normalizeMuseUsage({ schemaVersion: 99, allowance: null }, now));
});

test('Muse transport passes only read-only usage --json and strips backend secrets', async () => {
  const calls = [];
  const spawnProcess = (cmd, args) => {
    calls.push({ cmd, args });
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.kill = () => { queueMicrotask(() => child.emit('exit', null)); return true; };
    queueMicrotask(() => {
      child.stdout.write(JSON.stringify({ schemaVersion: 1, allowance: null, reason: 'no_allowance' }) + '\n');
      child.emit('exit', 0);
    });
    return child;
  };
  const result = await museApi.readMuseUsage({ target: { command: 'muse-fixture', args: [...museApi.MUSE_CLI_ARGS] }, spawnProcess, timeoutMs: 1000 });
  assert.deepEqual(calls[0].args, ['usage', '--json']);
  assert.equal(result.status, 'unavailable');
});

test('Claude compliance regression: no OAuth credential reading or Anthropic API calls remain in source', () => {
  const claudeSrc = readFileSync(new URL('../dist/monitor/claude-usage.js', import.meta.url), 'utf8');
  const helperSrc = readFileSync(new URL('../dist/monitor/claude-statusline-helper.cjs', import.meta.url), 'utf8');
  const loginSrc = readFileSync(new URL('../dist/main/provider-login.js', import.meta.url), 'utf8');
  for (const src of [claudeSrc, helperSrc, loginSrc]) {
    assert.equal(/\.credentials\.json|api\.anthropic\.com|claudeAiOauth|oauth-2025-04-20|claude-code\/2\.0/i.test(src), false);
  }
});

test('Claude statusLine normalizer computes 5h/7d remaining percent and ignores invalid values', () => {
  const normalized = claudeApi.normalizeClaudeUsage({
    rate_limits: {
      five_hour: { used_percentage: 21.5, resets_at: 1798250400 },
      seven_day: { used_percentage: 74, resets_at: 1798682400 }
    },
    updatedAt: '2026-12-26T00:00:00.000Z'
  }, { now });
  assert.equal(normalized.source, 'statusline');
  assert.equal(normalized.buckets[0].primary.remainingPercent, 78.5);
  assert.equal(normalized.buckets[0].primary.resetsAt, 1798250400);
  assert.equal(normalized.buckets[0].secondary.remainingPercent, 26);
  assert.equal(normalized.buckets[0].secondary.resetsAt, 1798682400);

  for (const bad of [undefined, null, '', NaN, -1, 101, '20', Infinity]) {
    assert.throws(() => claudeApi.normalizeClaudeUsage({
      rate_limits: { five_hour: { used_percentage: bad }, seven_day: null }
    }, { now }));
  }
});

test('Claude CLI version parser detects v2.1.80+ requirement accurately', () => {
  assert.equal(claudeApi.isSupportedClaudeCliVersion('2.0.42 (Claude Code)'), false);
  assert.equal(claudeApi.isSupportedClaudeCliVersion('2.1.79 (Claude Code)'), false);
  assert.equal(claudeApi.isSupportedClaudeCliVersion('2.1.80 (Claude Code)'), true);
  assert.equal(claudeApi.isSupportedClaudeCliVersion('2.1.358 (Claude Code)'), true);
  assert.equal(claudeApi.isSupportedClaudeCliVersion('3.0.0'), true);
});

test('Claude statusLine helper writes only rate_limits locally, preserves cache when absent, and settings setup protects custom configs', async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), 'ai-usage-claude-test-'));
  const home = path.join(tempRoot, 'home');
  const dataDir = path.join(tempRoot, 'localdata');
  const env = { AI_USAGE_CLAUDE_DATA_DIR: dataDir };
  const mockCliSupported = async () => ({ status: 'supported', version: '2.1.80', supported: true });
  const mockCliOutdated = async () => ({ status: 'outdated', version: '2.0.42', supported: false });
  try {
    // 1. 初期状態（未設定）＋古い CLI の場合は明示的にバージョン警告を出す
    const before = await claudeApi.readClaudeUsage({ env, home, now, detectCli: mockCliOutdated });
    assert.equal(before.status, 'setup_required');
    assert.equal(before.integration.mode, 'unconfigured');
    assert.match(before.message, /2\.0\.42/);
    assert.match(before.message, /2\.1\.80/);
    assert.match(before.message, /デスクトップ版/);

    // 既存 hooks を持つ ~/.claude/settings.json を用意
    await mkdir(path.join(home, '.claude'), { recursive: true });
    await writeFile(path.join(home, '.claude', 'settings.json'), JSON.stringify({
      hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo ok' }] }] }
    }, null, 2));

    // 2. セットアップ実行（既存 hooks を保持して statusLine を追加）
    const setupRes = await claudeApi.configureClaudeStatusLine({ env, home });
    assert.equal(setupRes.ok, true);
    const savedSettings = JSON.parse(await readFile(path.join(home, '.claude', 'settings.json'), 'utf8'));
    assert.equal(savedSettings.hooks.PreToolUse[0].matcher, 'Bash');
    assert.equal(savedSettings.statusLine.type, 'command');
    assert.match(savedSettings.statusLine.command, /claude-statusline\.cjs/);

    const waiting = await claudeApi.readClaudeUsage({ env, home, now, detectCli: mockCliSupported });
    assert.equal(waiting.status, 'waiting');
    assert.equal(waiting.integration.managed, true);
    assert.match(waiting.message, /ターミナル/);
    assert.match(waiting.message, /デスクトップ版/);

    // 3. 実際の statusLine ヘルパーを Node で起動し、機密混在 JSON を stdin 投入
    const helperPath = setupRes.paths.helperPath;
    const run1 = spawnSync(process.execPath, [helperPath], {
      input: JSON.stringify({
        session_id: 'secret-session-id',
        transcript_path: 'C:/private/transcript.jsonl',
        cwd: 'C:/private/secret-repo',
        model: { display_name: 'Claude Opus 4.6' },
        rate_limits: {
          five_hour: { used_percentage: 24, resets_at: 1798250400 },
          seven_day: { used_percentage: 41, resets_at: 1798682400 }
        }
      }),
      encoding: 'utf8'
    });
    assert.equal(run1.status, 0);
    assert.equal(run1.stdout, 'Claude Opus 4.6 | 5h 76% left | 7d 59% left');

    const cacheRaw = await readFile(setupRes.paths.cachePath, 'utf8');
    assert.equal(/secret-session-id|transcript|secret-repo/.test(cacheRaw), false);

    // 4. rate_limits 無しの2回目入力でも既存キャッシュを上書き破壊しない
    const run2 = spawnSync(process.execPath, [helperPath], {
      input: JSON.stringify({ model: { display_name: 'Claude Opus 4.6' } }),
      encoding: 'utf8'
    });
    assert.equal(run2.status, 0);
    assert.equal(run2.stdout, 'Claude Opus 4.6');

    const ready = await claudeApi.readClaudeUsage({ env, home, now });
    assert.equal(ready.status, 'ready');
    assert.equal(ready.buckets[0].primary.remainingPercent, 76);
    assert.equal(ready.buckets[0].secondary.remainingPercent, 59);

    // 5. 連携解除で hooks を残しつつ statusLine とキャッシュだけ綺麗に削除
    const removeRes = await claudeApi.removeClaudeStatusLine({ env, home });
    assert.equal(removeRes.ok, true);
    const afterRemove = JSON.parse(await readFile(path.join(home, '.claude', 'settings.json'), 'utf8'));
    assert.equal(afterRemove.hooks.PreToolUse[0].matcher, 'Bash');
    assert.equal('statusLine' in afterRemove, false);

    // 6. 既存のユーザー独自 statusLine は絶対に上書き・削除しない
    await writeFile(path.join(home, '.claude', 'settings.json'), JSON.stringify({
      statusLine: { type: 'command', command: 'my-custom-statusline.sh' }
    }, null, 2));
    const customState = await claudeApi.readClaudeUsage({ env, home, now });
    assert.equal(customState.status, 'setup_custom');
    assert.equal((await claudeApi.configureClaudeStatusLine({ env, home })).reason, 'custom_existing');
    assert.equal((await claudeApi.removeClaudeStatusLine({ env, home })).reason, 'custom_existing');
    const preserved = JSON.parse(await readFile(path.join(home, '.claude', 'settings.json'), 'utf8'));
    assert.equal(preserved.statusLine.command, 'my-custom-statusline.sh');

    // 7. provider-login は Claude 認証を仲介しない
    assert.equal(await loginApi.resolveLoginCommand('claude'), null);
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test('Claude CLI auto-updater uses direct node + npm-cli.js on Windows without shell quoting bugs', async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), 'ai-usage-claude-upd-'));
  const appData = path.join(tempRoot, 'AppData', 'Roaming');
  const pkgDir = path.join(appData, 'npm', 'node_modules', '@anthropic-ai', 'claude-code');
  await mkdir(pkgDir, { recursive: true });
  await writeFile(path.join(pkgDir, 'package.json'), JSON.stringify({ version: '2.0.42' }));
  try {
    const beforeCli = await claudeApi.detectClaudeCliInfo({ env: { APPDATA: appData }, home: tempRoot, platform: 'win32' });
    assert.deepEqual(beforeCli, { status: 'outdated', version: '2.0.42', supported: false });

    const calls = [];
    const spawnProcess = (cmd, args, opts) => {
      calls.push({ cmd, args, opts });
      const child = new EventEmitter();
      child.kill = () => {};
      queueMicrotask(async () => {
        await writeFile(path.join(pkgDir, 'package.json'), JSON.stringify({ version: '2.1.95' }));
        child.emit('exit', 0);
      });
      return child;
    };
    const res = await claudeApi.updateClaudeCli({
      spawnProcess,
      env: { APPDATA: appData, ProgramFiles: 'C:\\Program Files' },
      home: tempRoot,
      platform: 'win32',
      checkAccess: async p => {
        if (p.endsWith('npm.cmd') || p.endsWith('node.exe') || p.endsWith('npm-cli.js')) return;
        throw new Error('ENOENT');
      }
    });
    assert.equal(calls.length, 1);
    assert.match(calls[0].cmd, /node\.exe$/i);
    assert.match(calls[0].args[0], /npm-cli\.js$/i);
    assert.deepEqual(calls[0].args.slice(1), ['install', '-g', '@anthropic-ai/claude-code@latest']);
    assert.equal(res.ok, true);
    assert.deepEqual(res.cli, { status: 'supported', version: '2.1.95', supported: true });

    // 実機の npm runner が本当にエラー0で実行できることも非モックで検証
    const realRunner = await claudeApi.resolveNpmRunner();
    if (realRunner) {
      const checkArgs = realRunner.verbatim
        ? [...realRunner.prefixArgs, `"${realRunner.rawCmdPrefix} --version"`]
        : [...realRunner.prefixArgs, '--version'];
      const realRun = spawnSync(realRunner.command, checkArgs, {
        encoding: 'utf8',
        windowsHide: true,
        windowsVerbatimArguments: Boolean(realRunner.verbatim)
      });
      assert.equal(realRun.status, 0);
      assert.match(realRun.stdout, /^\d+\.\d+\.\d+/);
    }

    // launchClaudeTerminal が .cmd ランチャーを生成し shell.openPath 経由で開くことを確認
    const openedPaths = [];
    const launched = await claudeApi.launchClaudeTerminal({
      openPath: async p => { openedPaths.push(p); return ''; },
      env: { AI_USAGE_CLAUDE_DATA_DIR: path.join(tempRoot, 'data') },
      home: tempRoot,
      platform: 'win32'
    });
    assert.equal(launched, true);
    assert.equal(openedPaths.length, 1);
    assert.match(openedPaths[0], /launch-claude-cli\.cmd$/i);
    const launcherText = await readFile(openedPaths[0], 'utf8');
    assert.match(launcherText, /call claude/);
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test('Tray badge renders valid 32x32 bitmap and respects provider order and collapsed state', () => {
  const bmp = trayApi.renderTrayBitmap(85, 'antigravity');
  assert.equal(bmp.length, 32 * 32 * 4);
  const bmp100 = trayApi.renderTrayBitmap(100, 'codex');
  assert.equal(bmp100.length, 32 * 32 * 4);

  const summary = trayApi.pickTraySummary({
    data: { buckets: [{ primary: { remainingPercent: 0 } }] },
    antigravity: { data: { buckets: [{ primary: { remainingPercent: 85.4 }, secondary: { remainingPercent: 96.1 } }] } },
    muse: { data: { status: 'unavailable', buckets: [] } },
    claude: { error: 'Sign in' },
    ui: { providerOrder: ['antigravity', 'codex', 'muse', 'claude'], collapsed: { codex: true } }
  });
  assert.equal(summary.primaryProvider, 'antigravity');
  assert.equal(summary.primaryPercent, 85.4);
  assert.ok(summary.tooltip.includes('Antigravity 85.4%/96.1%'));
  assert.equal(summary.windowTitle, 'AI Usage | Antigravity: 85.4%/96.1%');
});

test('Minimized title includes every group, zero and a weekly-only fractional allowance', () => {
  const summary = trayApi.pickTraySummary({
    antigravity: { data: { buckets: [{ primary: { remainingPercent: 100 } }, { secondary: { remainingPercent: 0 } }] } },
    grok: { data: { buckets: [{ primary: { remainingPercent: 99.9 } }] } }
  });
  assert.equal(summary.windowTitle, 'AI Usage | Antigravity: 100%/0% · Grok Build: 99.9%');
});

test('Windowless login extracts official device URL/code, rejects untrusted hosts, and auto-opens browser', async () => {
  const hints = loginApi.extractLoginHints('Open this page to sign in:\n  https://auth.meta.com/oauth/device/?code=CJKP-NRWB\nconfirm this code matches:\n  CJKP-NRWB\nPress Enter to open it in your browser:');
  assert.equal(hints.url, 'https://auth.meta.com/oauth/device/?code=CJKP-NRWB');
  assert.equal(hints.code, 'CJKP-NRWB');
  assert.equal(hints.wantsEnter, true);
  assert.equal(loginApi.isAllowedLoginUrl('https://evil.example.com/phish'), false);

  const opened = [];
  const stdinWritten = [];
  const states = [];
  let completed = null;
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  child.stdin = new Writable({ write(chunk, _enc, done) { stdinWritten.push(chunk.toString()); done(); } });
  child.kill = () => { queueMicrotask(() => child.emit('exit', null)); return true; };

  const mgr = loginApi.createLoginManager({
    openExternal: url => opened.push(url),
    resolveCommand: async () => ({ command: 'wsl.exe', args: ['-d', 'Ubuntu', '--', '/home/example/.local/bin/muse', 'login'], autoOpenBrowser: true }),
    spawnProcess: () => child,
    onStateChange: (_id, st) => states.push(st),
    onComplete: (id, ok) => { completed = { id, ok }; }
  });
  await mgr.start('muse');
  child.stdout.write('Open this page to sign in:\n  https://auth.meta.com/oauth/device/?code=ABCD-1234\nPress Enter to open it in your browser:\n');
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(opened, ['https://auth.meta.com/oauth/device/?code=ABCD-1234']);
  assert.deepEqual(stdinWritten, ['\n']);
  assert.equal(states.some(s => s?.code === 'ABCD-1234'), true);
  child.emit('exit', 0);
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(completed, { id: 'muse', ok: true });
});

test('Antigravity auth fingerprint checks read-only login --status, hashes identity, and detects account switch or sign-out', async () => {
  const seenArgs = [];
  const makeSpawn = (stdoutText, exitCode) => (_cmd, args) => {
    seenArgs.push([...args]);
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.kill = () => true;
    queueMicrotask(() => {
      if (stdoutText) child.stdout.end(stdoutText);
      else child.stdout.end();
      child.emit('exit', exitCode);
    });
    return child;
  };

  const accA = await agApi.readAntigravityAuthFingerprint({
    executable: 'agy.exe',
    spawnProcess: makeSpawn('Signed in as secret-user-a@example.com (Google OAuth).\n', 0)
  });
  const accB = await agApi.readAntigravityAuthFingerprint({
    executable: 'agy.exe',
    spawnProcess: makeSpawn('Signed in as secret-user-b@example.com (Google OAuth).\n', 0)
  });
  const signedOut = await agApi.readAntigravityAuthFingerprint({
    executable: 'agy.exe',
    spawnProcess: makeSpawn('Not signed in.\n', 1)
  });

  assert.deepEqual(seenArgs, [['login', '--status'], ['login', '--status'], ['login', '--status']]);
  assert.equal(accA.signedIn, true);
  assert.match(accA.fingerprint, /^[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(accA).includes('secret-user-a'), false);
  assert.equal(accB.signedIn, true);
  assert.notEqual(accA.fingerprint, accB.fingerprint);
  assert.deepEqual(signedOut, { signedIn: false, fingerprint: 'signed_out' });
});

test('Login manager still notifies auto-refresh opportunity on non-zero exit or post-browser cancel', async () => {
  const events = [];
  const spawnFake = () => {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.stdin = new Writable({ write(_c, _e, d) { d(); } });
    child.kill = () => { queueMicrotask(() => child.emit('exit', null)); return true; };
    return child;
  };

  let currentChild;
  const mgr = loginApi.createLoginManager({
    openExternal: () => {},
    resolveCommand: async () => ({ command: 'agy.exe', args: ['login'], autoOpenBrowser: true }),
    spawnProcess: () => { currentChild = spawnFake(); return currentChild; },
    onComplete: (id, ok, meta) => events.push({ id, ok, meta })
  });

  await mgr.start('antigravity');
  currentChild.emit('exit', 1);
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(events[0], { id: 'antigravity', ok: false, meta: { cancelled: false, maybeSignedIn: true } });

  await mgr.start('antigravity');
  mgr.cancel('antigravity');
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(events[1], { id: 'antigravity', ok: false, meta: { cancelled: true, maybeSignedIn: true } });
});

test('Real Antigravity auth fingerprint returns hashed status without leaking email when agy CLI is present', async () => {
  const exe = await agApi.resolveAgyExecutable().catch(() => null);
  if (!exe) return;
  const res = await agApi.readAntigravityAuthFingerprint({ executable: exe, timeoutMs: 15000 });
  assert.ok(res && typeof res.signedIn === 'boolean');
  assert.equal(JSON.stringify(res).includes('@'), false);
  if (res.signedIn) assert.match(res.fingerprint, /^[a-f0-9]{64}$/);
  else assert.equal(res.fingerprint, 'signed_out');
});

import {normalizeGrokUsage,readGrokUsage} from '../dist/monitor/grok-usage.js';
test('Grok plan only, percentages and explicit missing states',async()=>{
  for(const used of [0,42.5,100]){
    const data=normalizeGrokUsage({status:'ok',usedPercent:used,period:'weekly',resetsAt:'2027-01-01T00:00:00Z'});
    assert.equal(data.buckets[0].primary.resetsAt,1798761600);
    assert.equal(data.buckets[0].primary.remainingPercent,100-used);
  }
  for(const usedPercent of [-1,101,NaN,'42',null,undefined])
    assert.equal(normalizeGrokUsage({status:'ok',usedPercent}).buckets.length,0);
  assert.equal(normalizeGrokUsage({status:'error',usedPercent:0}).status,'unknown');
  const run=async()=>{throw {stderr:'Error: Not signed in. PRIVATE'}};
  const state=await readGrokUsage({run});
  assert.equal(state.status,'signed-out');
  assert.equal(JSON.stringify(state).includes('PRIVATE'),false);
});

test('Grok OAuth launches the one official executable directly without a console and refreshes on exit',async()=>{
  const {createLoginManager,resolveLoginCommand}=await import('../dist/main/provider-login.js');
  const {EventEmitter}=await import('node:events');
  const spec=await resolveLoginCommand('grok');
  assert.deepEqual(spec.args,['login','--oauth']);
  assert.ok(spec.command.endsWith('grok.exe')||spec.command.endsWith('/grok'));
  const child=new EventEmitter();child.stdout=new EventEmitter();child.kill=()=>{};
  let completed, state;
  const mgr=createLoginManager({spawnProcess:(command,args,opts)=>{
    assert.equal(command,spec.command);assert.deepEqual(args,spec.args);
    assert.equal(opts.windowsHide,true);assert.ok(!opts.shell);return child;
  },openExternal:()=>assert.fail('no second browser'),onComplete:(id,ok)=>{completed={id,ok}},onStateChange:(id,s)=>{state=s}});
  await mgr.start('grok');
  child.stdout.emit('data','code: ABCD-1234');
  assert.equal(state.code,null);assert.equal(state.active,true);
  child.emit('exit',0);assert.equal(state,null);assert.deepEqual(completed,{id:'grok',ok:true});
  await mgr.start('grok');mgr.cancel('grok');assert.equal(state,null);
});

test('A slow Grok daemon can log startup warnings before successful signed-in plan usage',async()=>{
  const run=async(exe,args,options)=>{
    assert.ok(options.timeout>=60000);
    assert.equal(options.windowsHide,true);
    assert.deepEqual(args,['usage','--json']);
    return {stderr:'grok: still waiting for background service',stdout:JSON.stringify({status:'ok',plan:'Plus',period:'weekly',usedPercent:0,resetsAt:'2027-01-03T20:56:21Z'})};
  };
  const data=await readGrokUsage({run});
  assert.equal(data.buckets[0].primary.remainingPercent,100);
  const slow=await readGrokUsage({run:async()=>{throw {killed:true,stderr:'waiting'}}});
  assert.equal(slow.status,'unknown');
  assert.ok(!slow.message.includes('ログイン'));
});

test('Grok read always returns even if a child pipe never closes; the next read succeeds',async()=>{
  let childSignal;
  const first=await readGrokUsage({timeoutMs:35,run:(_,__,options)=>{
    childSignal=options.signal;
    return new Promise(()=>{});
  }});
  assert.equal(childSignal.aborted,true);
  assert.equal(first.status,'unknown');
  const next=await readGrokUsage({run:async()=>({stdout:'{"status":"ok","usedPercent":16}'})});
  assert.equal(next.buckets[0].primary.remainingPercent,84);
});

test('Grok retries once per refresh and retains the original timestamp only on transient failure',async()=>{
  const {grokRefreshResult}=await import('../dist/monitor/grok-usage.js');
  const ok=normalizeGrokUsage({status:'ok',usedPercent:0.1});
  const failure={status:'unknown',message:'起動待ちでタイムアウトしました。'};
  for(const trigger of ['startup','manual','scheduled']){
    const first=grokRefreshResult(ok,failure);
    assert.equal(first.retry,true,trigger);
    assert.equal(first.slice.data,ok);
    assert.match(first.slice.error,/起動待ち.*20秒/);
    const last=grokRefreshResult(first.slice.data,failure,{isRetry:true});
    assert.equal(last.retry,false);
    assert.doesNotMatch(last.slice.error,/20秒/);
    assert.equal(last.slice.data.updatedAt,ok.updatedAt);
  }
  const signedOut={status:'signed-out',message:'ログイン'};
  assert.equal(grokRefreshResult(ok,signedOut).slice.data,signedOut);
  assert.equal(grokRefreshResult(ok,signedOut).retry,false);
  assert.equal(grokRefreshResult(null,signedOut,{afterLogin:true}).retry,true);
  assert.equal(grokRefreshResult(null,{status:'missing'}).retry,false);
  assert.equal(grokRefreshResult(null,ok,{isRetry:true}).slice.error,null);
});

test('Grok distinguishes service timeout, CLI delay, auth and malformed output without exposing stderr',async()=>{
  const failed=async stderr=>readGrokUsage({run:async()=>{throw {stderr}}});
  const daemon=await failed("grok: still waiting for Grok's background service to start (80s)\nError: Couldn't load usage: timed out reading usage\nprivate-string");
  assert.equal(daemon.reason,'service-timeout');
  assert.doesNotMatch(daemon.message,/private-string|ログイン/);
  assert.equal((await failed('timed out reading usage')).reason,'timeout');
  assert.equal((await failed('unauthenticated')).status,'signed-out');
  assert.equal((await failed('other failure')).reason,'command');
  assert.equal((await readGrokUsage({run:async()=>({stdout:'invalid'})})).reason,'invalid-response');
  assert.equal((await readGrokUsage({timeoutMs:25,run:()=>new Promise(()=>{})})).reason,'timeout');
});

function grokPipe(run){
  return (...args)=>{
    const child=Object.assign(new EventEmitter(),{stdout:new PassThrough(),stderr:new PassThrough()});
    return Object.assign(new Promise((resolve,reject)=>queueMicrotask(()=>run(child,resolve,reject,args[2]))),{child});
  };
}
test('Grok gives a starting background service extra time once and accepts a clean exit with inherited pipes',async()=>{
  const stages=[];
  const run=grokPipe(child=>{
    child.stderr.write('grok: still waiting for Grok');
    child.stderr.write("'s background service to start (5s)\n");
    setTimeout(()=>{
      child.stdout.write('{"status":"ok","usedPercent":0.1}');
      child.emit('exit',0,null);
    },55);
  });
  const result=await readGrokUsage({run,timeoutMs:25,startupTimeoutMs:500,onProgress:stage=>stages.push(stage)});
  assert.deepEqual(stages,['service-starting']);
  assert.equal(result.buckets[0].primary.remainingPercent,99.9);
});
test('Grok bounds repeated startup warnings, respects cancellation and rejects a nonzero exit',async()=>{
  const warning="grok: still waiting for Grok's background service to start (5s)\n";
  const run=grokPipe(child=>{child.stderr.write(warning.repeat(2));});
  assert.equal((await readGrokUsage({run,timeoutMs:20,startupTimeoutMs:45})).reason,'service-timeout');
  const controller=new AbortController();
  const pending=readGrokUsage({run,signal:controller.signal,timeoutMs:50,startupTimeoutMs:500,onProgress:()=>controller.abort()});
  assert.equal((await pending).reason,'cancelled');
  const bad=grokPipe((child,resolve,reject)=>{
    child.stdout.write('{"status":"ok","usedPercent":0}');
    child.emit('exit',1,null);
    reject({stderr:'timed out reading usage'});
  });
  assert.equal((await readGrokUsage({run:bad})).reason,'timeout');
});

test('Grok increases only its child service budget and recognizes the official startup error',async()=>{
  const previous=process.env.GROK_AGENT_HOST_READY_TIMEOUT_SECS;
  const data=await readGrokUsage({run:async(exe,args,opts)=>{
    assert.equal(opts.env.GROK_AGENT_HOST_READY_TIMEOUT_SECS,previous||'120');
    assert.equal(opts.windowsHide,true);
    throw {stderr:"Error: Couldn't load usage: Grok's background service was not ready within 60s and printed nothing."};
  }});
  assert.equal(process.env.GROK_AGENT_HOST_READY_TIMEOUT_SECS,previous);
  assert.equal(data.reason,'service-timeout');
});

test('Muse first use is pending, separate from a missing plan, bad input or expired login',()=>{
  const pending=museApi.normalizeMuseUsage({schemaVersion:1,allowance:null,
    reason:'server_sent_no_usage',hint:'private hint'});
  assert.equal(pending.status,'pending');
  assert.equal(pending.buckets.length,0);
  assert.match(pending.message,/初回/);
  assert.doesNotMatch(pending.message,/private hint|ログイン|未契約/);
  assert.equal(museApi.normalizeMuseUsage({schemaVersion:1,allowance:null,reason:'no_subscription'}).status,'unavailable');
  assert.throws(()=>museApi.normalizeMuseUsage({schemaVersion:1,allowance:null,reason:'login_required'}),{code:'auth'});
  assert.throws(()=>museApi.normalizeMuseUsage({schemaVersion:1,allowance:{}}),{code:'response'});
});

test('Everyday Usage supports a 5-hour allowance without an explicit duration and weekly zero use',()=>{
  const active=museApi.normalizeMuseUsage({schemaVersion:1,allowance:{
    tier:'Muse Code Everyday Usage',window:{usedPercent:1,resetsAtMs:now+18_000_000},weekly:{usedPercent:0,resetsAtMs:now+604_800_000}
  }});
  assert.equal(active.plan,'Muse Code Everyday Usage');
  assert.equal(active.buckets[0].primary.remainingPercent,99);
  assert.match(active.buckets[0].primary.label,/5時間枠/);
  assert.equal(active.buckets[0].secondary.remainingPercent,100);
  assert.equal(active.buckets[0].secondary.resetsAt,Math.floor((now+604_800_000)/1000));
});

test('A broken usage pipe fails only its own read without showing a console',async()=>{
  for(const stream of ['stdout','stderr']){
    for(const fn of [api.readAccountUsage,agApi.readAntigravityUsage,museApi.readMuseUsage]){
      let proc;
      const spawnProcess=(_exe,_args,opts)=>{
        proc=Object.assign(new EventEmitter(),{pid:81,stdin:new PassThrough(),stdout:new PassThrough(),stderr:new PassThrough(),
          kill(){queueMicrotask(()=>proc.emit('exit',null));return true;}});
        proc.hidden=opts.windowsHide;
        return proc;
      };
      const work=fn({executable:'fixture',target:{command:'fixture',args:['usage','--json']},maxAttempts:1,spawnProcess,timeoutMs:150});
      const rejection=assert.rejects(work,err=>['connection','cleanup'].includes(err.code));
      assert.equal(proc.hidden,true);
      assert.ok(proc[stream].listenerCount('error')>0);
      proc[stream].emit('error',new Error('synthetic pipe failure'));
      await rejection;
    }
  }
});

import {selectRelease,assetRedirect,saveVerified} from '../dist/main/app-update.js';
import {Readable} from 'node:stream';
import {createHash as testSha} from 'node:crypto';

function testRelease(v='1.10.1'){
  const name='CodexUsage-v'+v+'-windows-x64.zip';
  return {tag_name:'v'+v,draft:false,prerelease:false,assets:[{
    name,state:'uploaded',size:4,digest:'sha256:'+testSha('sha256').update('data').digest('hex'),
    browser_download_url:'https://github.com/FURUYAN1234/codex-usage-overlay/releases/download/v'+v+'/'+name
  }]};
}
test('portable update requires a newer stable numeric tag and exact asset',()=>{
  assert.equal(selectRelease(testRelease(),'1.9.20').version,'1.10.1');
  for(const v of ['1.10.1','2.0.0','1.11.0'])assert.equal(selectRelease(testRelease(),v),null);
  for(const change of [{draft:true},{prerelease:true},{tag_name:'v2.0.0-beta'},{tag_name:'v01.1.1'},{assets:[]}]){
    assert.throws(()=>selectRelease({...testRelease(),...change},'1.0.0'));
  }
  for(const change of [{digest:null},{size:0},{size:-1},{size:999999999},{browser_download_url:'https://example.org/test'},{state:'new'}]){
    const r=testRelease();Object.assign(r.assets[0],change);
    assert.throws(()=>selectRelease(r,'1.0.0'));
  }
  const r=testRelease();r.assets.push(r.assets[0]);assert.throws(()=>selectRelease(r,'1.0.0'));
});
test('update requests only follow GitHub HTTPS asset redirects',()=>{
  assert.equal(assetRedirect('https://release-assets.githubusercontent.com/a').pathname,'/a');
  for(const url of ['http://objects.githubusercontent.com/x','https://release-assets.githubusercontent.com.example.org','https://objects.githubusercontent.com:444/','https://user@objects.githubusercontent.com','file:///tmp/update']){
    assert.throws(()=>assetRedirect(url));
  }
});
test('update stream must match size and digest and never overwrites an existing file',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'usage-update-test-'));
  try{
    const a=selectRelease(testRelease(),'1.0.0');
    const target=path.join(dir,'good.zip');
    await saveVerified(Readable.from([Buffer.from('da'),Buffer.from('ta')]),target,a);
    await assert.rejects(saveVerified(Readable.from(['data']),target,a));
    assert.equal(await readFile(target,'utf8'),'data');
    for(const text of ['x','fake','data2']){
      await assert.rejects(saveVerified(Readable.from([Buffer.from(text)]),path.join(dir,text),a));
    }
  }finally{await rm(dir,{recursive:true,force:true});}
});

import {createMuseRecovery,sendMuseProbe} from '../dist/monitor/muse-recovery.js';

function recoveryFixture({confirm=true,readyAfter=3,fail=false,status='pending'}={}){
  const events=[];
  const current={data:{status,reason:'server_sent_no_usage'}};
  let reads=0;
  const controller=new AbortController();
  const recover=createMuseRecovery({
    signal:controller.signal,current:()=>current,
    resolve:async()=>({command:'wsl.exe'}),
    refresh:async()=>{events.push('read');if(++reads===readyAfter)current.data={status:'ready'};},
    confirm:async prompt=>{events.push('confirm');assert.equal(prompt,'OKとだけ返して');return confirm;},
    send:async()=>{events.push('send');if(fail)throw Error('private CLI output');},
    progress:(busy,message)=>Object.assign(current,{busy,message})
  });
  return {events,current,recover,controller};
}

test('Muse recovery: no prompt for non-pending, cancelled, stale, aborted, or already recovered usage',async()=>{
  for(const status of ['ready','unavailable','signed-out']){
    const f=recoveryFixture({status});await f.recover();assert.deepEqual(f.events,[]);
  }
  for(const flags of [{refreshing:true},{error:'auth'},{data:{status:'pending',reason:'other'}}]){
    const f=recoveryFixture();Object.assign(f.current,flags);await f.recover();assert.deepEqual(f.events,[]);
  }
  const stopped=recoveryFixture();stopped.controller.abort();await stopped.recover();assert.deepEqual(stopped.events,[]);
  const cancelled=recoveryFixture({confirm:false});await cancelled.recover();assert.deepEqual(cancelled.events,['read','confirm']);
  for(const readyAfter of [1,2]){
    const f=recoveryFixture({readyAfter});await f.recover();
    assert.deepEqual(f.events,readyAfter===1?['read']:['read','confirm','read']);
  }
});

test('Muse recovery: clicks coalesce and uncertain outcomes cause a read only',async()=>{
  for(const opts of [{},{readyAfter:9},{fail:true,readyAfter:9}]){
    const f=recoveryFixture(opts);
    await Promise.all([f.recover(),f.recover(),f.recover()]);
    assert.deepEqual(f.events,['read','confirm','read','send','read']);
    assert.equal(f.current.busy,false);
    assert.doesNotMatch(f.current.message,/private/);
    if(opts.fail)assert.match(f.current.message,/再送せず/);
    else if(opts.readyAfter)assert.match(f.current.message,/送信済み/);
    else assert.equal(f.current.data.status,'ready');
  }
});

test('Muse recovery: fixed one-turn arguments, empty workspace, no shell, no unsafe launcher',async()=>{
  const signal=new AbortController().signal;
  const calls=[];
  const capture=async(command,args,options)=>{calls.push({command,args,options});};
  await sendMuseProbe({command:path.resolve('muse.exe')},signal,capture);
  await sendMuseProbe({command:'wsl.exe',args:['-d','Ubuntu','--','/home/test/.local/bin/muse']},signal,capture);
  assert.equal(calls.length,2);
  for(const {args,options} of calls){
    assert.equal(options.shell,false);
    assert.equal(args.at(-1),'OKとだけ返して');
    assert.equal(args[args.indexOf('--max-model-steps')+1],'1');
    for(const opt of ['--no-session-log','--disable-shell','--disable-write','--disable-web-tools','--no-foreign-personal-context'])assert.ok(args.includes(opt));
  }
  assert.deepEqual(calls[1].args.slice(0,7),['-d','Ubuntu','--cd','/tmp','--exec','/bin/sh','-c']);
  assert.match(calls[1].args[7],/META_API_KEY/);
  await assert.rejects(sendMuseProbe({command:'wsl.exe',args:['-d','Ubuntu','--','/tmp/inject;muse']},signal,capture));
  await assert.rejects(sendMuseProbe({command:path.resolve('muse.cmd')},signal,capture));
  assert.equal(calls.length,2);
});

import {emptyWorkspace,recoveryKind,recoveryView,createClaudeRecovery,subscription,claudeOptions,openClaudeTurn} from '../dist/monitor/usage-recovery.js';
const healthySlice={data:{status:'ready',buckets:[{primary:{remainingPercent:0,resetsAt:3000}}]}};
const linked={managed:true,cli:{supported:true}};
test('recovery: all five routes refuse healthy, loading, login in progress, and invalid IDs',()=>{
  const s={...healthySlice,antigravity:healthySlice,grok:{data:{status:'ok'}},muse:healthySlice,claude:{data:{status:'ready',buckets:[]}}};
  assert.deepEqual(Object.values(recoveryView(s,null).recovery),[null,null,null,null,null]);
  for(const id of ['codex','antigravity','grok','muse','claude']){
    const e=id==='codex'?{error:'offline'}:{[id]:{error:'offline'}};
    assert.equal(recoveryKind(e,id),'read');
    assert.equal(recoveryKind({...e,ui:{login:{[id]:{active:true}}}},id),null);
    const loading={error:'offline',refreshing:true};
    assert.equal(recoveryKind(id==='codex'?loading:{[id]:loading},id),null);
    if(id!=='claude')assert.equal(recoveryKind({...e,signInNeeded:{[id]:true}},id),'login');
  }
  for(const id of [null,'constructor','__proto__','other'])assert.equal(recoveryKind(s,id),null);
  assert.equal(recoveryKind({grok:{data:{status:'signed-out'}}},'grok'),'login');
  assert.equal(recoveryKind({grok:{data:{status:'unknown'}}},'grok'),'read');
  assert.equal(recoveryKind({muse:{data:{status:'unavailable'}}},'muse'),null);
  assert.equal(recoveryKind({muse:{data:{status:'pending',reason:'server_sent_no_usage'}}},'muse'),'muse');
});
test('Claude recovery: only waiting or expired managed windows, never stale time alone',()=>{
  const kind=(data)=>recoveryKind({claude:{data}},'claude',2000000);
  assert.equal(kind({status:'waiting',integration:linked}),'claude');
  assert.equal(kind({status:'setup_custom'}),'setup');
  const data={status:'ready',integration:linked,buckets:[{primary:{resetsAt:3000},secondary:{resetsAt:2000}}]};
  assert.equal(kind(data),'claude');
  assert.equal(kind({...data,integration:{managed:false}}),'setup');
  assert.equal(kind({...data,buckets:[{secondary:{resetsAt:null}}]}),null);
  assert.equal(kind({...data,buckets:[{primary:{resetsAt:2001}}]}),null);
});
test('Claude recovery: refuse non-subscription, API keys, gateways and unknown accounts',()=>{
  const auth={loggedIn:true,authMethod:'claude.ai',apiProvider:'firstParty',subscriptionType:'pro'};
  assert.equal(subscription(auth,{}),true);
  for(const diff of [{loggedIn:false},{authMethod:'apiKey'},{apiProvider:'gateway'},{subscriptionType:null}])
    assert.equal(subscription({...auth,...diff},{}),false);
  for(const key of ['ANTHROPIC_API_KEY','CLAUDE_CODE_USE_BEDROCK','ANTHROPIC_BASE_URL','CLAUDE_CONFIG_DIR'])
    assert.equal(subscription(auth,{[key]:'dummy'}),false);
});
test('Claude recovery: cancellation, late response, changed identity and duplicate clicks',async()=>{
  for(const mode of ['cancel','ready','late','switch','error','abort','ok']){
    const ctrl=new AbortController();
    let calls=0,reads=0,checks=0,asks=0,done=false;
    const recover=createClaudeRecovery({
      signal:ctrl.signal,eligible:()=>!done,progress:()=>{},workspace:async()=>'test-folder',
      check:async()=>({exe:'claude.exe',args:[],identity:mode==='switch'?++checks:'test'}),
      refresh:async()=>{reads++;done=mode==='ready'||(mode==='late'&&reads===2);},
      confirm:async prompt=>{asks++;assert.equal(prompt,'OKとだけ返して');if(mode==='abort')ctrl.abort();return mode!=='cancel';},
      open:async(target,cwd)=>{calls++;if(mode==='error')throw Error('uncertain');}
    });
    await Promise.all([recover(),recover(),recover()]);
    assert.equal(asks,mode==='ready'?0:1);
    assert.equal(calls,['ok','error'].includes(mode)?1:0);
  }
});
test('Claude recovery: fixed command only, tools and external MCP disabled',async()=>{
  const args=claudeOptions('C:/path with spaces/test.cjs');
  await openClaudeTurn({exe:'claude.exe',args},'empty',new AbortController().signal,async(file,ps,o)=>{
    assert.equal(o.cwd,'empty');assert.ok(file.endsWith('powershell.exe'));
    assert.ok(o.env.AI_USAGE_ARGS.includes('"--tools" ""'));
    assert.ok(o.env.AI_USAGE_ARGS.includes('--strict-mcp-config'));
    assert.equal(o.env.AI_USAGE_ARGS.split('OKとだけ返して').length,2);
    assert.ok(!ps.join(' ').includes('OKとだけ返して'));
  });
});

test('Claude workspace is reused only while empty and leaves unexpected files intact',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'test-usage-'));
  try{
    const target=await emptyWorkspace(dir);
    assert.equal(await emptyWorkspace(dir),target);
    const file=path.join(target,'keep');
    await writeFile(file,'mine');
    await assert.rejects(emptyWorkspace(dir),/not empty/);
    assert.equal(await readFile(file,'utf8'),'mine');
  }finally{await rm(dir,{force:true,recursive:true});}
});


import {fresh,usageView,summarizeTokens} from '../dist/main/deluxe-data.js';

test('Deluxe only uses fresh, supported windows and preserves zero remaining',()=>{
  const now=Date.now();
  const data={status:'ready',updatedAt:new Date(now).toISOString(),buckets:[
    {title:'Monday',primary:{label:'Weekly / 週間枠',remainingPercent:0,resetsAt:Math.ceil(now/1000)+30},
      secondary:{label:'Monthly',remainingPercent:101}}
  ]};
  const v=usageView({data});
  assert.equal(v.windows.length,1);
  assert.equal(v.windows[0].percent,0);
  assert.equal(v.windows[0].label,'週間');
  assert(fresh(v,now));
  assert(!fresh(v,now+35000));
  assert(!fresh({...v,at:now-900000},now));
  assert(!fresh(usageView({data:{status:'pending',updatedAt:data.updatedAt}}),now));
  assert(!fresh(usageView({error:'offline'}),now));
});

test('Deluxe aggregate omits source files, does not double count reasoning and supports cache exclusion',()=>{
  const t=summarizeTokens({timeZone:'UTC',sources:[{status:'ok'},{status:'missing'}],buckets:[
    {day:'2026-12-01',model:'a',sourcePath:'not-shared',totals:{uncachedInputTokens:4,cachedInputTokens:12,cacheCreationTokens:3,outputTokens:2,reasoningTokens:1}},
    {day:'2026-12-01',model:'b',totals:{outputTokens:8}},
    {day:'2026-12-02',model:'a',totals:{outputTokens:1,uncachedInputTokens:-1}},
  ]});
  assert.deepEqual(t.days,{'2026-12-01':29,'2026-12-02':1});
  assert.deepEqual(t.uncached.days,{'2026-12-01':14,'2026-12-02':1});
  assert.deepEqual(t.models,[['a',22],['b',8]]);
  assert.deepEqual(t.uncached.models,[['b',8],['a',7]]);
  assert.equal(t.missing,1);
  assert(!JSON.stringify(t).includes('not-shared'));
});

import {checkDue,normalizeAlarm} from '../dist/main/deluxe-schedule.js'
import {summarizeRuns} from '../dist/main/deluxe-data.js'
import {rate} from '../dist/main/deluxe-system.js'
import {timeText,preferences,week,yearText,holiday} from '../dist/renderer/deluxe/presentation.js'
import {localISO,bounds,dayStart,validZone} from '../dist/renderer/deluxe/time.js'
test('Cabinet Office dates include next year, substitutes and bridge days',()=>{
 assert.equal(holiday('2027-01-01'),'元日')
 assert.equal(holiday('2027-01-11',true),'Coming of Age Day')
 assert.equal(holiday('2026-05-06'),'振替休日')
 assert.equal(holiday('2026-09-22'),'国民の休日')
 assert.equal(holiday('2027-03-22'),'振替休日')
 assert.equal(holiday('2026-12-29'),'')
})
test('Calendar preferences are independent; titles default to visible',()=>{
 assert.equal(preferences({}).privacy,false)
 assert.equal(preferences({hideTitles:'true'}).privacy,true)
 assert.equal(week('en')[2],'Tue')
 assert.equal(week('ja')[2],'火')
 assert.equal(yearText('2019-05-01','japanese'),'令和元年')
 assert.equal(yearText('2027-01-01','japanese'),'令和9年')
 assert.equal(yearText('2027-01-01','gregory'),'2027年')
 for(const [hour,value] of [['00','12:05 AM'],['12','12:05 PM'],['23','11:05 PM']]){
  assert.equal(timeText('2027-01-01T'+hour+':05:35',true),value)
  assert.equal(timeText('2027-01-01T'+hour+':05:35',false,true),hour+':05:35')
 }
})
test('IANA boundaries cross DST, fractional offsets, and New Year',()=>{
 assert.equal(validZone('Invalid/Tokyo'),false)
 const date=Date.parse('2026-12-31T16:00:00Z')
 assert.equal(localISO(date,'Asia/Tokyo'),'2027-01-01T01:00:00')
 assert.equal(localISO(date,'Asia/Kathmandu'),'2026-12-31T21:45:00')
 assert.deepEqual(bounds(date,'Asia/Tokyo'),['2026-11-30T15:00:00.000Z','2027-02-28T15:00:00.000Z'])
 assert.deepEqual(bounds(Date.parse('2026-04-14'),'America/New_York'),['2026-03-01T05:00:00.000Z','2026-06-01T04:00:00.000Z'])
 assert.equal(dayStart('2026-03-09','America/New_York')-dayStart('2026-03-08','America/New_York'),23*3600000)
})
test('T3 duration stats include only valid completed turns and handle zero runs',()=>{
 const now=Date.now()
 const rows=[1,2,3,4,5,6].map((sec,i)=>({driver:'codex',started_at:new Date(now-10000).toISOString(),completed_at:new Date(now-10000+sec*1000).toISOString(),status:i<4?'completed':i===4?'failed':'running'}))
 const result=summarizeRuns(rows,now)
 assert.equal(result.median,2500);assert.equal(result.p95,4000);assert.equal(result.timed,4)
 assert.equal(result.drivers[0][1].failed,1)
 assert.equal(summarizeRuns([],now).p95,null)
})
test('Network rates handle startup, counter reset and long suspensions',()=>{
 const s=(at,rx)=>({at,links:[{index:16,rx}]})
 assert.equal(rate(s(1000,5),undefined,'rx'),null)
 assert.equal(rate(s(1000,5),s(0,7),'rx'),null)
 assert.equal(rate(s(3000,25),s(1000,7),'rx'),9)
 assert.equal(rate(s(600000,25),s(1000,7),'rx'),null)
})
test('Alarms fire once, snooze at five minutes, respect weekdays and repeated DST hours',()=>{
 const at=Date.parse('2027-01-01T00:00:00Z')
 const a=normalizeAlarm({time:'09:00',repeat:'once',tone:'bell',voice:'full',phrase:'時間です'},at-1000)
 const hits=now=>checkDue([a],now,'Asia/Tokyo').length
 assert.equal(hits(at-500),0);assert.equal(hits(at),1);assert.equal(hits(at+5000),0)
 a.snooze=at+300000
 assert.equal(hits(at+299999),0);assert.equal(hits(at+300000),1);assert.equal(hits(at+300001),0)
 const b=normalizeAlarm({time:'09:00',repeat:'weekdays'},at-1000)
 assert.equal(checkDue([b],at+86400000,'Asia/Tokyo').length,0)
 assert.equal(checkDue([b],at+3*86400000,'Asia/Tokyo').length,1)
 const c=normalizeAlarm({time:'01:30',repeat:'daily'},0)
 assert.equal(checkDue([c],Date.parse('2026-11-01T05:30:00Z'),'America/New_York').length,1)
 assert.equal(checkDue([c],Date.parse('2026-11-01T06:30:00Z'),'America/New_York').length,0)
 assert.equal(normalizeAlarm({time:'88:42',repeat:'daily'},0),null)
 assert.equal(normalizeAlarm({time:'01:42',repeat:'daily',voice:'mid',phrase:' '},0),null)
})

test('timer validates duration, survives zone changes and rings once per start',()=>{
 const timer=seconds=>normalizeAlarm({seconds,repeat:'timer',tone:'echo',voice:'full',phrase:'休憩です'},1000)
 for(const v of [-1,0,1.2,86400,null,'6',NaN])assert.equal(timer(v),null)
 const a=timer(6)
 assert.equal(a.deadline,7000)
 assert.deepEqual(checkDue([a],6999,'Asia/Tokyo'),[])
 assert.deepEqual(checkDue([a],7000,'Europe/London'),[a])
 assert.equal(a.enabled,false)
 assert.deepEqual(checkDue([a],8000,'America/New_York'),[])
 a.snooze=13000
 assert.deepEqual(checkDue([a],13000,'UTC'),[a])
 assert.deepEqual(checkDue([a],14000,'UTC'),[])
})

import {followingDay} from '../dist/renderer/deluxe/time.js'
test('the second agenda column follows the selected civil day across calendar and DST boundaries',()=>{
 for(const [today,next] of [['2026-12-31','2027-01-01'],['2028-02-28','2028-02-29'],['2028-02-29','2028-03-01'],['2026-03-08','2026-03-09'],['2026-11-01','2026-11-02']]){
  assert.equal(followingDay(today),next)
 }
})

import {strataModels} from '../dist/main/deluxe-data.js'
test('Strata distinguishes configured local models, unrelated servers and an offline engine',()=>{
 assert.equal(strataModels([null,null]),null)
 assert.equal(strataModels([{data:[{id:'other'}]},{data:[]}]),null)
 assert.deepEqual(strataModels([{data:[{id:'qwen3.8-flash-next-iq3_s'}]},{data:[{id:'deepseek-v4.1-flash'}]}]),['qwen3.8-flash-next-iq3_s','deepseek-v4.1-flash'])
 assert.deepEqual(strataModels([{data:[{id:'local',owned_by:'Strata'}]},null]),['local'])
})

import {nextTime,nextAlert} from '../dist/renderer/deluxe/next.js'
test('dated alarms validate leap days, reject past times, and fire once',()=>{
 const zone='Asia/Tokyo', now=Date.parse('2026-12-29T00:00Z')
 const dateAlarm=date=>normalizeAlarm({repeat:'date',time:'09:00',date},now,zone)
 for(const date of ['2027-02-29','2026-12-28','bad',undefined])assert.equal(dateAlarm(date),null)
 const a=dateAlarm('2028-02-29'),at=Date.parse('2028-02-29T00:00Z')
 assert.equal(nextTime(a,now,zone),at)
 assert.deepEqual(checkDue([a],at-86400000,zone),[])
 assert.deepEqual(checkDue([a],at,zone),[a])
 assert.equal(nextTime(a,at,zone),null)
})
test('holiday skipping and snooze agree with the clock and the firing schedule',()=>{
 const zone='Asia/Tokyo', jan=Date.parse('2027-01-01T00:00Z')
 const values={time:'09:00',repeat:'weekdays',skipHoliday:true,plays:'three',sequence:'voiceFirst',snoozeMinutes:15}
 const a=normalizeAlarm(values,jan-60000,zone)
 assert.equal(a.snoozeMinutes,15)
 assert.equal(a.sequence,'voiceFirst')
 assert.equal(a.plays,'three')
 assert.equal(normalizeAlarm({...values,repeat:'date',date:'2027-01-01'},jan-60000,zone),null)
 assert.equal(nextTime(a,jan-60000,zone),jan+3*86400000)
 assert.deepEqual(checkDue([a],jan,zone),[])
 const b={enabled:false,snooze:jan+900000,label:'test',repeat:'once'}
 assert.deepEqual(nextAlert([a,b],jan,zone),{at:b.snooze,label:b.label,repeat:b.repeat})
 assert.deepEqual(checkDue([a,b],jan+900000,zone),[b])
 assert.equal(nextAlert([b],jan+900000,zone),null)
})
test('next alarm follows DST gaps and repeated times, including date-specific alarms',()=>{
 const z='America/New_York', now=Date.parse('2027-03-14T06:00Z')
 const gap={time:'02:30',repeat:'date',date:'2027-03-14'}
 assert.equal(normalizeAlarm(gap,now,z),null)
 assert.equal(nextTime(normalizeAlarm({time:'02:30',repeat:'daily'},now,z),now,z),Date.parse('2027-03-15T06:30Z'))
 const fall=Date.parse('2026-11-01T05:50Z')
 const a=normalizeAlarm({time:'01:30',repeat:'daily'},fall,z)
 assert.equal(nextTime(a,fall,z),Date.parse('2026-11-01T06:30Z'))
})

import {historyStore,project} from '../dist/main/deluxe-history.js'
import {listenLocal} from '../dist/main/deluxe-mcp.js'
import {markup} from '../dist/renderer/deluxe/guide.js'
test('print and app manuals match, including the local version',()=>{
 const html=readFileSync('dist/renderer/deluxe/guide.html','utf8')
 const version=JSON.parse(readFileSync('package.json','utf8')).version
 assert(html.includes('<body>'+markup()+'</body>'))
 assert.equal(markup().split(version).length-1,8)
})
test('incident log limits fields and retention, tolerates incomplete writes across UTC midnight',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'usage-report-'))
 try{
  const a=historyStore(root),now=Date.parse('2026-12-29T00:01Z')
  const name=d=>path.join(root,'metrics-2026-12-'+d+'.jsonl')
  await writeFile(name(22),'old')
  await writeFile(path.join(root,'unrelated.jsonl'),'keep')
  await a.rotate(now)
  await assert.rejects(readFile(name(22)),{code:'ENOENT'})
  assert.equal(await readFile(path.join(root,'unrelated.jsonl'),'utf8'),'keep')
  const input={pc:{gpu:{load:0,used:128,total:1000},ollama:['private'],cpu:{load:50}},failed:new Set(['tokens','private']),calendar:{title:'private'},usage:{rows:{codex:{at:now,windows:[{title:'private',percent:71}]}}}}
  const sample=project(input,now)
  assert.equal(sample.vramFreeMiB,872)
  assert.equal(sample.gpuPct,0)
  assert.equal(sample.gpuC,null)
  assert.equal(sample.ollamaModels,1)
  assert.deepEqual(sample.failed,['tokens'])
  assert.deepEqual(sample.quota.codex,[71])
  await a.append({...sample,at:now-90000,bad:'private'})
  await a.append({...sample,at:now-700000})
  assert(!(await readFile(name(28),'utf8')).includes('private'))
  await writeFile(name(29),'garbage\n'+JSON.stringify({...sample,bad:'private',cpuPct:'private'})+'\n{"incomplete":')
  const found=await a.window(now-1000,now)
  assert.equal(found.rows.length,2)
  assert.equal(found.gaps.length,1)
  assert(!JSON.stringify(found).includes('private'))
  assert.equal(found.rows[1].cpuPct,null)
 }finally{await rm(root,{recursive:true,force:true})}
})
test('MCP denies untrusted origins, requests without a key, extra parameters and mutation',async()=>{
 const token='unit-test-only'
 const s=await listenLocal({port:0,token,version:'1.7.2',current:()=>({cpuPct:50}),history:async()=>null,access(){}})
 try{
  const send=(name,args={},headers={})=>fetch(s.url,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json',...headers},body:JSON.stringify({jsonrpc:'2.0',id:8,method:'tools/call',params:{name,arguments:args}})})
  assert.equal((await send('ai_usage_status',{},{AuthorizationX:'wrong',authorization:''})).status,401)
  assert.equal((await send('ai_usage_status',{},{origin:'null'})).status,403)
  assert.equal((await send('ai_usage_status',{},{'mcp-protocol-version':'invalid'})).status,400)
  assert.equal((await (await send('ai_usage_status')).json()).result.structuredContent.cpuPct,50)
  for(const [tool,args] of [['delete',{}],['ai_usage_status',{file:'x'}],['ai_usage_history',{at:'invalid'}]]){
   assert.equal((await (await send(tool,args)).json()).error.code,-32602)
  }
  assert.equal((await (await send('ai_usage_history')).json()).result.isError,true)
 }finally{s.stop()}
 await assert.rejects(fetch(s.url))
})

import {annotate} from '../dist/main/deluxe-history.js'
test('incident markers distinguish missing readings from empty memory and ignore comparisons across gaps',()=>{
 const row={at:1000,kind:'start',running:2,failed24h:0,failed:[],ramFreeMiB:1000,vramFreeMiB:780,ollamaModels:1}
 const low={...row,at:16000,kind:'sample',running:1,failed24h:1,failed:['gpu'],ramFreeMiB:null,vramFreeMiB:0,ollamaModels:null}
 const marks=annotate([row,low,{...low,at:31000},{...row,at:46000,kind:'sample'},{...low,kind:'sample',at:121000}])
 assert.deepEqual(marks[0].events,['start'])
 assert.deepEqual(marks[1].events,['missing:gpu','running:2→1','failed24h:+1','offline:ollamaModels','vramBelow512MiB'])
 assert.deepEqual(marks[2].events,['restored:gpu','running:1→2','online:ollamaModels','vramRecovered'])
 assert.deepEqual(marks[3].events,['gap','missing:gpu','vramBelow512MiB'])
})

import {isLocalVoice,localSpeech} from '../dist/main/deluxe-speech.js'
test('alarm voice names preserve the selected system speaker and reject malformed IDs',async()=>{
 const voice='win:MSTTS_V110_jaJP_IchiroM'
 const a={time:'09:00',repeat:'daily',voice,phrase:'時間です'}
 assert(isLocalVoice(voice))
 assert.equal(normalizeAlarm(a,1).voice,voice)
 assert.equal(normalizeAlarm({...a,phrase:' '},1),null)
 for(const value of ['win:', 'win:../../test', 'win:x;name','win:a\\b',42,{},'unknown']){
  assert.equal(isLocalVoice(value),false)
  assert.equal(normalizeAlarm({...a,voice:value},1),null)
 }
 assert.equal(await localSpeech({voice,text:'x'.repeat(101)},1),null)
 assert.equal(await localSpeech({voice:'win:invalid',text:''},1),null)
 assert.equal(normalizeAlarm({...a,voice:'mini'},1).voice,'mini')
})

import {ballot,countVotes,convene,selectedMembers} from '../dist/main/deluxe-council.js'
test('council limits every phase to selected names and rejects missing or substituted participants',async()=>{
 const calls=[]
 const roster=['cloud','localA','localB'].map(name=>({name,ask:async()=>{calls.push(name);return '1 例'}}))
 const names=['localA','localB']
 for(const ids of [null,[],['cloud'],['cloud','cloud'],['localA','unknown']])assert.throws(()=>selectedMembers(roster,roster,ids))
 assert.throws(()=>selectedMembers(roster,roster.slice(0,2),names),/changed/)
 assert.throws(()=>selectedMembers(roster.slice(0,2),roster,names),/changed/)
 const panel=selectedMembers(roster,roster,names)
 await convene(panel,'test',()=>{},new AbortController().signal)
 assert.deepEqual(calls,['localA','localB','localA','localB','localA'])
})
import {localMembers} from '../dist/main/deluxe-council-providers.js'
test('council votes require a strict majority of the panel, including abstentions',()=>{
 assert.equal(ballot('2 理由',4),2)
 assert.equal(ballot('**２** 理由',4),2)
 assert.equal(ballot('Proposal *2* Good idea',4),2)
 assert.equal(ballot('２理由',4),2)
 assert.equal(ballot('投票：３。理由',4),3)
 assert.equal(ballot('2.5 例',4),null)
 for(const invalid of ['案 0 理由','12 例','最初の案', ''])assert.equal(ballot(invalid,4),null)
 assert.deepEqual(countVotes([{vote:1},{vote:2}],2),{valid:2,counts:[1,1],winner:null})
 assert.equal(countVotes([{vote:1},{vote:1},{vote:null}],4).winner,null)
 assert.equal(countVotes([{vote:1},{vote:1},{vote:2}],3).winner,1)
})
test('council collects independent answers before anonymous reviews and a single synthesis',async()=>{
 const calls=[],events=[]
 const roster=['providerOne','providerTwo','providerThree'].map((name,i)=>({name,ask:async prompt=>{
  calls.push(prompt)
  assert.doesNotMatch(prompt,/providerOne|providerTwo|providerThree/)
  if(prompt.includes('議長'))return '統合'
  if(prompt.includes('匿名の各案'))return '2 具体的'
  return '独立案'+i+' Gemini、Claude、Grok、Qwen3.5'
 }}))
 const result=await convene(roster,'質問',e=>events.push(e),new AbortController().signal)
 assert.equal(result.reviews,3)
 assert.equal(calls.length,7)
 assert(calls.slice(3).every(x=>!/(Gemini|Claude|Grok|Qwen)/i.test(x)))
 assert(calls.slice(0,3).every(x=>!x.includes('独立案')))
 assert(calls.slice(3,6).every(x=>[0,1,2].every(n=>x.includes('独立案'+n))))
 assert.equal(events.find(e=>e.tally).tally.winner,2)
 assert.equal(events.at(-1).text,'統合')
})
test('no fabricated consensus after failure, invalid questions or cancellation',async()=>{
 let calls=0
 const roster=[{name:'ok',ask:async()=>{calls++;return 'one'}},{name:'down',ask:async()=>{throw Error('login')}}]
 const run=(q,signal=new AbortController().signal)=>convene(roster,q,()=>{},signal)
 await assert.rejects(run(' '),/input/)
 await assert.rejects(run('あ'.repeat(10001)),/input/)
 await assert.rejects(run('?',AbortSignal.abort()),{name:'AbortError'})
 assert.equal(calls,0)
 await assert.rejects(run('?'),/quorum/)
 assert.equal(calls,1)
})
test('council sends the complete 10000-character question in every round',async()=>{
 const question='先頭'+'図'.repeat(9996)+'末尾'
 const prompts=[]
 const members=['a','b'].map(name=>({name,ask:async input=>{prompts.push(input);return '1 参考'}}))
 await convene(members,question,()=>{},new AbortController().signal)
 assert.equal(prompts.length,5)
 assert(prompts.every(prompt=>prompt.includes(JSON.stringify(question))))
})
test('council de-duplicates local Quick, excludes remote models and unrelated loopback endpoints',()=>{
 const quick={data:[{id:'qwen3.5-t3:4b',owned_by:'local-t3-fast'}]}
 const models=localMembers([{models:[{name:'qwen3.5-t3:4b'},{name:'x:cloud'}]},{models:[{type:'llm',key:'y',loaded_instances:[{}]}]},{data:[{id:'not-strata'}]},null,quick])
 assert.deepEqual(models.map(m=>m.name),['Ollama · qwen3.5-t3:4b','LM Studio · y'])
})
test('council local models share one GPU without overlapping either round',async()=>{
 let active=0,peak=0
 const roster=['a','b'].map(name=>({name,local:true,ask:async()=>{
  peak=Math.max(peak,++active)
  await new Promise(resolve=>setImmediate(resolve))
  active--
  return '1 参考'
 }}))
 const result=await convene(roster,'質問',()=>{},new AbortController().signal)
 assert.equal(peak,1)
 assert.equal(result.reviews,2)
})

test('council asks already loaded Ollama Qwen for a short answer without reasoning tokens',async t=>{
 const [member]=localMembers([{models:[{name:'qwen3.5-t3:4b'}]}])
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(url,'http://127.0.0.1:11434/v1/chat/completions')
  const body=JSON.parse(opts.body)
  assert.equal(body.reasoning_effort,'none')
  assert.equal(body.temperature,0.15)
  return {ok:true,json:async()=>({choices:[{message:{content:'回答'}}]})}
 })
 assert.equal(await member.ask('例題',new AbortController().signal),'回答')
})

test('chair gets an explicit focus without tally instructions and cannot overturn a vote',async()=>{
 const events=[]
 const panel=['first','second'].map(name=>({name,ask:async prompt=>{
  if(prompt.includes('議長')){
   assert.match(prompt,/案2を軸に/)
   assert.doesNotMatch(prompt,/winner|過半数|counts/)
   return '過半数の合意はありません。'
  }
  return prompt.includes('匿名の各案')?'2 具体的':'案内を配る'
 }}))
 await convene(panel,'初来館者の案内',e=>events.push(e),new AbortController().signal)
 assert.equal(events.find(e=>e.tally).tally.winner,2)
 assert.equal(events.at(-1).proposalsOnly,true)
 assert.doesNotMatch(events.at(-1).text,/過半数/)
})

test('council assigns one stable voice per participant, varying pitch beyond the installed set',async()=>{
 const {assignVoices}=await import('../dist/renderer/deluxe/council-reader.js')
 const panel=['codex','agy','muse','claude','grok','ollama','lm']
 const choices=['A','B','C'].map(id=>({id,name:id}))
 for(const voices of [choices,[]]){
  const assignments=assignVoices(panel,voices)
  assert.equal(new Set([...assignments.values()].map(a=>a.id+'/'+a.steps)).size,panel.length)
  assert.deepEqual(assignments,assignVoices(panel,voices))
  assert.equal(assignments.get('codex').steps,0)
 }
})

import {newerRelease} from '../dist/main/deluxe-instance.js'
import {shortcutManager} from '../dist/main/deluxe-shortcuts.js'
import {writeFileSync} from 'node:fs'
test('replacement requires a strictly newer single-digit release',()=>{
 assert(newerRelease('2.0.0','1.9.9'))
 for(const v of ['1.8.4','1.7.0','1.10.0','9.9.9-dev',null])assert(!newerRelease(v,'1.8.4'))
})
test('shortcut operations recheck the target, respect legacy links and avoid duplicate registration',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'ai-link-'))
 const file=path.join(dir,'Codex Usage.lnk')
 const exe=path.join(dir,'app.exe'),legacy=path.join(dir,'old.exe')
 const shell={readShortcutLink:f=>JSON.parse(readFileSync(f)),writeShortcutLink:(f,_,o)=>{writeFileSync(f,JSON.stringify(o));return true}}
 const setup=(exe,previous)=>shortcutManager({shell,exe,previous,legacy,folders:{desktop:()=>dir}})
 const link=setup(exe)
 try{
  assert.equal(await link('elsewhere','remove'),'invalid')
  await writeFile(file,JSON.stringify({target:exe,description:'Custom'}))
  assert.equal(await link('desktop','remove'),'error')
  const duplicate=path.join(dir,'AI Usage.lnk')
  await writeFile(duplicate,'other')
  assert.equal(await link('desktop'),'duplicate')
  assert.equal(await link('desktop','remove'),'error')
  await rm(duplicate)
  await writeFile(file,JSON.stringify({target:legacy,description:'Codexの利用枠とクレジット残高を表示'}))
  assert.equal(await link('desktop','refresh'),'legacy')
  assert.equal(await link('desktop','switch'),'present')
  assert.equal(await setup(legacy,exe)('desktop','refresh'),'present')
  assert.equal(shell.readShortcutLink(file).target,legacy)
  await writeFile(file,JSON.stringify({target:'other.exe'}))
  assert.equal(await link('desktop','remove'),'error')
  assert.equal(await link('desktop','create'),'error')
  assert.equal(shell.readShortcutLink(file).target,'other.exe')
 }finally{await rm(dir,{recursive:true,force:true})}
})

import {instanceHandoff} from '../dist/main/deluxe-instance.js'
test('downgrading cannot move managed links back and legacy lock can be retried',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'ai-upgrade-'))
 try{
  const app={getPath:()=>dir,getVersion:()=>'1.8.4',requestSingleInstanceLock:()=>false}
  let attempts=0
  assert(await instanceHandoff(app).acquire(async()=>{attempts++;app.requestSingleInstanceLock=()=>true;return true}))
  assert.equal(attempts,1)
  const file=path.join(dir,'usage-instance.json')
  await writeFile(file,JSON.stringify({version:'1.8.5',pid:-1,executable:'future.exe'}))
  const h=instanceHandoff(app)
  app.requestSingleInstanceLock=()=>false
  assert(!await h.acquire(async()=>{attempts++;return false}))
  assert.equal(attempts,2)
  await writeFile(file,JSON.stringify({version:'1.8.4',pid:-1,executable:'old.exe'}))
  const stale=instanceHandoff({...app,getVersion:()=>'1.8.5'})
  assert(stale.advance)
  assert(!await stale.acquire(async()=>{attempts++;return false}))
  assert.equal(attempts,3)
  assert(!h.advance)
  h.ready()
  assert.equal(instanceHandoff(app).previous,'future.exe')
 }finally{await rm(dir,{recursive:true,force:true})}
})

test('legacy and bilingual PDF download paths serve the same manual',()=>{
 assert(readFileSync('docs/AI_Usage_Manual_JA.pdf').equals(readFileSync('docs/AI_Usage_Manual_JA_EN.pdf')))
})

test('both Windows formats select only their own uploaded and hashed release asset',()=>{
  const release=testRelease('1.8.9');
  const zip=release.assets[0],name='AI-Usage-1.8.9-windows-x64.exe';
  const single={...zip,name,browser_download_url:zip.browser_download_url.replace(zip.name,name)};
  assert.throws(()=>selectRelease(release,'1.8.8',true));
  release.assets.push(single);
  assert.equal(selectRelease(release,'1.8.8',true).url,single.browser_download_url);
  assert.equal(selectRelease(release,'1.8.8',false).url,zip.browser_download_url);
  assert.equal(selectRelease(release,'1.8.9',true),null);
  for(const change of [{digest:null},{state:'new'},{size:0},{browser_download_url:zip.browser_download_url}]){
    assert.throws(()=>selectRelease({...release,assets:[zip,{...single,...change}]},'1.8.8',true));
  }
  assert.throws(()=>selectRelease({...release,assets:[single,single]},'1.8.8',true));
});
test('both overlay buttons use the same council channel and the existing Council window',()=>{
  const code=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
  for(const id of ['council','mini-council']){
    assert.equal(code('renderer/usage.html').split('id="'+id+'"').length,2);
    assert(code('renderer/usage-ui.js').includes("$('#"+id+"')?.addEventListener('click',()=>window.codexUsage.council())"));
  }
  assert(code('main/usage-preload.cjs').includes("'usage:council'"));
  assert.match(code('main/usage-app.js'),/ipcMain.on\('usage:council'[^]*?event.sender.mainFrame[^]*?deluxe.openCouncil\(\)/);
  assert.equal(code('main/deluxe-window.js').split('setupCouncil(').length,2);
});


test('switch a managed Startup shortcut between Windows formats, keep unrelated links untouched',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'ai-startup-'));
 const shell={readShortcutLink:f=>JSON.parse(readFileSync(f)),writeShortcutLink:(f,_,o)=>{writeFileSync(f,JSON.stringify(o));return true}};
 const local=exe=>shortcutManager({shell,exe:path.join(dir,exe),folders:{startup:()=>dir}});
 const folder=local('Codex Usage.exe'),single=local('AI Usage.exe');
 try{
  assert.equal(await folder('startup','create'),'present');
  assert.equal(await single('startup','status'),'other');
  assert.equal(await single('startup','refresh'),'other');
  assert.equal(await single('startup','switch'),'present');
  assert.equal(await folder('startup','status'),'other');
  assert.equal(await single('startup','remove'),'absent');
  assert.equal(await single('startup','create'),'present');
  assert.equal(await folder('startup','switch'),'present');
  assert.equal(await folder('startup','remove'),'absent');
 }finally{await rm(dir,{recursive:true,force:true})}
});
