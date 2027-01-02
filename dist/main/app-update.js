import {createHash} from 'node:crypto';
import {createWriteStream,writeFileSync} from 'node:fs';
import {readFile,writeFile,mkdtemp,unlink,rmdir,lstat,access} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {get} from 'node:https';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {setTimeout as sleep} from 'node:timers/promises';
import path from 'node:path';

const repo='FURUYAN1234/codex-usage-overlay';
export const repository='https://github.com/'+repo;
const latest='https://api.github.com/repos/'+repo+'/releases/latest';
const maxSize=400*1024*1024;
const versionPattern=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

export function selectRelease(data,current,single=false){
  const version=data?.tag_name?.slice(1);
  if(!versionPattern.test(current)||!versionPattern.test(version)||data.tag_name!=='v'+version||
     data.draft!==false||data.prerelease!==false)throw Error('release');
  const installed=current.split('.').map(Number);
  const delta=version.split('.').map((v,i)=>Number(v)-installed[i]).find(x=>x!==0);
  if(!(delta>0))return null;
  const name=single?'AI-Usage-'+version+'-windows-x64.exe':'CodexUsage-v'+version+'-windows-x64.zip';
  const url='https://github.com/'+repo+'/releases/download/v'+version+'/'+name;
  const matches=data.assets.filter(item=>item.name===name);
  const asset=matches[0];
  if(matches.length!==1||asset.state!=='uploaded'||asset.browser_download_url!==url||
    !Number.isSafeInteger(asset.size)||asset.size<=0||asset.size>maxSize||
    !/^sha256:[a-f0-9]{64}$/.test(asset.digest))throw Error('asset');
  return {version,url,size:asset.size,sha256:asset.digest.slice(7),single};
}

function response(url,signal){
  return new Promise((resolve,reject)=>{
    const req=get(url,{headers:{'User-Agent':'AI-Usage-Updater','Accept-Encoding':'identity','Cache-Control':'no-cache'},signal},resolve);
    req.on('error',reject);
    req.setTimeout(30000,()=>req.destroy(Error('timeout')));
  });
}

export async function findUpdate(current,single=false){
  const res=await response(latest,AbortSignal.timeout(18000));
  if(res.statusCode!==200){res.destroy();throw Error('unavailable');}
  const chunks=[];
  let bytes=0;
  for await(const chunk of res){
    if((bytes+=chunk.length)>1024*1024)throw Error('oversize');
    chunks.push(chunk);
  }
  return selectRelease(JSON.parse(Buffer.concat(chunks).toString('utf8')),current,single);
}

export function assetRedirect(location){
  const url=new URL(location);
  if(url.protocol!=='https:'||url.port||url.username||url.password||
    !['release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(url.hostname))throw Error('redirect');
  return url;
}

export async function saveVerified(stream,filename,asset){
  let total=0;
  const hash=createHash('sha256');
  const guard=new Transform({transform(chunk,_encoding,next){
    total+=chunk.length;
    if(total>asset.size)return next(Error('size'));
    hash.update(chunk);
    next(null,chunk);
  }});
  await pipeline(stream,guard,createWriteStream(filename,{flags:'wx',mode:0o600}));
  if(total!==asset.size||hash.digest('hex')!==asset.sha256)throw Error('integrity');
}

export async function downloadUpdate(asset,filename){
  const signal=AbortSignal.timeout(1200000);
  let res=await response(asset.url,signal);
  for(let n=0;n<3&&[301,302,303,307,308].includes(res.statusCode);n++){
    res.destroy();
    res=await response(assetRedirect(res.headers.location),signal);
  }
  if(res.statusCode!==200){res.destroy();throw Error('download');}
  await saveVerified(res,filename,asset);
}

const exists=async file=>access(file).then(()=>true,()=>false);
const workPattern=/^\.ai-usage-[a-zA-Z0-9]{6}$/;
const marker=(dir,name)=>path.join(dir,name);
async function cleanup(dir){
  if(!workPattern.test(path.basename(dir)))return;
  const info=await lstat(dir).catch(()=>null);
  if(!info?.isDirectory()||info.isSymbolicLink())return;
  // Never recursively remove an old installation or an unrecognized file.
  for(const item of ['update.zip','update.exe','apply-update.ps1','hidden-update.js','ready','commit','failed','started.json','success']){
    await unlink(marker(dir,item)).catch(()=>{});
  }
  await rmdir(dir).catch(()=>{});
}

export async function acknowledgeUpdate(install,version,flag){
  if(!workPattern.test(flag))return false;
  const dir=path.join(path.dirname(install),flag);
  const stat=await lstat(dir);
  if(!stat.isDirectory()||stat.isSymbolicLink()||await readFile(marker(dir,'commit'),'utf8')!=='commit')return false;
  await writeFile(marker(dir,'started.json'),JSON.stringify({pid:process.pid,version}),{flag:'wx'});
  for(let n=0;n<240;n++){
    await sleep(500);
    if(await exists(marker(dir,'success'))){await sleep(1000);await cleanup(dir);return true;}
  }
  return false;
}

export async function prepareUpdate({install,current,asset,canCommit}){
  if(asset.single){
    if(!path.isAbsolute(install)||path.extname(install).toLowerCase()!=='.exe'||!(await lstat(install)).isFile())throw Error('layout');
  }else{
    const manifest=JSON.parse(await readFile(path.join(install,'SHA256SUMS.json'),'utf8'));
    if(manifest.version!==current||manifest.platform!=='windows-x64')throw Error('layout');
  }
  const dir=await mkdtemp(path.join(path.dirname(install),'.ai-usage-'));
  let child,ended=false,abandoned=false;
  try{
    await downloadUpdate(asset,marker(dir,asset.single?'update.exe':'update.zip'));
    if(!canCommit())throw Error('busy');
    const script=marker(dir,'apply-update.ps1');
    await writeFile(script,await readFile(new URL('./apply-update.ps1',import.meta.url)),{flag:'wx'});
    const host=marker(dir,'hidden-update.js');
    await writeFile(host,await readFile(new URL('./hidden-update.js',import.meta.url)),{flag:'wx'});
    // A directly detached PowerShell can exit before executing a script on Windows.
    const executable=path.join(process.env.SystemRoot,'System32','wscript.exe');
    child=spawn(executable,['//B','//Nologo',host,install,current,asset.version,asset.sha256,String(process.pid),String(asset.single?process.ppid:0)],
      {windowsHide:true,detached:true,shell:false,cwd:dir,stdio:'ignore'});
    child.once('error',()=>{ended=true;});
    child.once('exit',()=>{ended=true;if(abandoned)void cleanup(dir);});
    child.unref();
    const end=Date.now()+300000;
    while(!ended&&Date.now()<end){
      if(await exists(marker(dir,'failed')))break;
      if(await exists(marker(dir,'ready'))){
        if(ended)throw Error('helper');
        if(!canCommit())throw Error('busy');
        // Do not yield between the final busy check and the decision to quit.
        writeFileSync(marker(dir,'commit'),'commit',{flag:'wx'});
        return;
      }
      await sleep(250);
    }
    throw Error('helper');
  }catch(error){
    abandoned=true;
    if(!child||ended)await cleanup(dir);
    throw error;
  }
}
