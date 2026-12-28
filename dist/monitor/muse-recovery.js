// Explicit, user-confirmed action. Never call from a timer or from usage reads.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp, rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {resolveMuseCommand} from './muse-usage.js';

const run = promisify(execFile);
const prompt = 'OKとだけ返して';
const args = ['exec','--provider','meta','--no-session-log','--disable-shell',
  '--disable-write','--disable-web-tools','--no-foreign-personal-context',
  '--disable-reminders','--contributor-mode','off','--max-model-steps','1',
  '--reasoning-effort','low',prompt];

// All executable paths and arguments are passed positionally, never interpolated.
const wslScript = [
  'set -eu',
  'test -z "${META_API_KEY:-}" || exit 78',
  'dir=$(mktemp -d /tmp/ai-usage-muse.XXXXXXXX)',
  'trap \'rmdir -- "$dir" 2>/dev/null || true\' EXIT',
  'cd "$dir"',
  'timeout -k 5 75 "$@"'
].join('\n');

export async function sendMuseProbe(target,signal,execute=run) {
  signal.throwIfAborted();
  const options={signal,timeout:90000,windowsHide:true,maxBuffer:65536,shell:false};
  if (process.env.META_API_KEY) throw new Error('key override');
  if (target.command==='wsl.exe') {
    const cli=target.args[3];
    if (!/^\/[A-Za-z0-9._/@+-]+\/muse$/.test(cli)) throw new Error('unsupported path');
    await execute('wsl.exe',['-d','Ubuntu','--cd','/tmp','--exec','/bin/sh','-c',
      wslScript,'ai-usage',cli,...args],options);
    return;
  }
  if (!path.isAbsolute(target.command) || !/^muse(?:\.exe)?$/i.test(path.basename(target.command)))
    throw new Error('unsupported executable');
  const cwd=await mkdtemp(path.join(tmpdir(),'ai-usage-muse-'));
  try {
    await execute(target.command,args,{...options,cwd});
  } finally {
    await rmdir(cwd).catch(()=>{}); // Never recursively delete CLI-created files.
  }
}

export function canRecoverMuse(slice) {
  return !slice.refreshing && !slice.error && slice.data?.status==='pending'
    && slice.data.reason==='server_sent_no_usage';
}

export function createMuseRecovery({current,refresh,confirm,progress,signal,
  resolve=resolveMuseCommand,send=sendMuseProbe}) {
  let busy=false;
  const pending=()=>!signal.aborted && canRecoverMuse(current());
  return async function recover() {
    if (busy || !pending()) return;
    busy=true;
    let message='';
    try {
      progress(true,'残量を再確認中… / Checking usage…');
      const target=await resolve();
      await refresh(target);
      if (!pending()) return;
      if (process.env.META_API_KEY || (target.command!=='wsl.exe' && !/^muse(?:\.exe)?$/i.test(path.basename(target.command)))) {
        message='この起動設定では送信できません。Muse Codeを手動で使い「更新」を押してください。';
        return;
      }
      progress(true,'送信の確認中… / Awaiting confirmation…');
      if (!await confirm(prompt) || !pending()) return;
      // Account or usage may have changed while the native dialog was open.
      await refresh(target);
      if (!pending()) return;
      progress(true,'Muse Codeに1回送信中… / Sending once…');
      let ok=false;
      try { await send(target,signal); ok=true; }
      catch { /* Never replay a request whose outcome is unknown. */ }
      if (signal.aborted) return;
      progress(true,'残量を取得中… / Reading usage…');
      await refresh(target);
      if (pending()) message=ok
        ? '送信済みです。反映を待って「更新」を押してください。 / Sent. Refresh later.'
        : '送信結果を確認できません。再送せず「更新」で確認してください。 / Result unknown. Refresh only.';
    } catch {
      message='復旧処理を確認できません。「更新」で残量を確認してください。 / Check usage with Refresh.';
    } finally {
      busy=false;
      if (!signal.aborted) progress(false,message);
    }
  };
}
