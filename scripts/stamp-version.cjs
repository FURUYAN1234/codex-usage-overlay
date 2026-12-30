// Apply the app version only to the unpacked Windows product. The original
// Electron distribution and the previously installed executable are untouched.
const fs=require('node:fs');
const path=require('node:path');
const {NtExecutable,NtExecutableResource,Resource}=require('resedit');
const {version}=require('../package.json');
if(!/^\d\.\d\.\d$/.test(version))throw Error('Invalid app version');
const dest=process.argv[2]||'release-build/win-unpacked';
if(!['release-build/win-unpacked','release-build/deluxe-local/win-unpacked','release-build/council-local/win-unpacked','release-build/council-next/win-unpacked','release-build/council-follow/win-unpacked','release-build/council-copy/win-unpacked','release-build/council-result/win-unpacked','release-build/council-links/win-unpacked','release-build/council-switch/win-unpacked','release-build/single-stage/win-unpacked'].includes(dest))throw Error('Unexpected build path');
const file=path.resolve(__dirname,'..',dest,'Codex Usage.exe');
const exe=NtExecutable.from(fs.readFileSync(file));
const resources=NtExecutableResource.from(exe);
const metadata=Resource.VersionInfo.fromEntries(resources.entries);
if(!metadata.length)throw Error('Missing PE metadata');
for(const info of metadata){
  info.setFileVersion(version);
  info.setProductVersion(version);
  for(const language of info.getAllLanguagesForStringValues()){
    info.setStringValues(language,{
      FileVersion:version,ProductVersion:version,FileDescription:'AI Usage',ProductName:'AI Usage',
      InternalName:'Codex Usage.exe',OriginalFilename:'Codex Usage.exe',CompanyName:'FURU'
    });
  }
  info.outputToResourceEntries(resources.entries);
}
resources.outputResource(exe);
fs.writeFileSync(file,Buffer.from(exe.generate()));
console.log('AI Usage',version);