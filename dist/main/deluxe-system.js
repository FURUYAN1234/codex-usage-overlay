import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import path from 'node:path'
import os from 'node:os'

const run=promisify(execFile)
// Only hardware counters. Do not enumerate files, running app names or network addresses.
const query=String.raw`
$ErrorActionPreference='SilentlyContinue'
$drives=@(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Where-Object { $_.Size -gt 0 } | ForEach-Object { @{letter=$_.DeviceID;size=$_.Size;free=$_.FreeSpace} })
$disk=Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter "Name='_Total'"
$idx=@((Get-CimInstance -Namespace root/StandardCimv2 -ClassName MSFT_NetAdapter -Filter 'HardwareInterface=TRUE AND InterfaceOperationalStatus=1').InterfaceIndex)
$links=@(foreach($a in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()){
 $index=$a.GetIPProperties().GetIPv4Properties().Index
 if($index -and $idx -contains $index -and $a.OperationalStatus -eq 'Up'){
   $stats=$a.GetIPStatistics()
   if($stats){@{index=$index;rx=$stats.BytesReceived;tx=$stats.BytesSent;speed=$a.Speed}}
 }
})
$cpu=Get-CimInstance Win32_Processor
@{drives=$drives;links=$links;read=$disk.DiskReadBytesPersec;write=$disk.DiskWriteBytesPersec;cores=($cpu | Measure-Object NumberOfCores -Sum).Sum;processes=[Diagnostics.Process]::GetProcesses().Length;os=[Environment]::OSVersion.Version.ToString()} | ConvertTo-Json -Depth 4 -Compress
`

export function rate(current,previous,field){
 const dt=(current.at-previous?.at)/1000
 if(!(dt>0&&dt<60)||!current.links.length)return null
 let bytes=0
 for(const link of current.links){
  const last=previous.links.find(l=>l.index===link.index)
  if(!Number.isFinite(last?.[field])||!Number.isFinite(link[field])||link[field]<last[field])return null
  bytes+=link[field]-last[field]
 }
 return Math.round(bytes/dt)
}

export function createSystemProbe(){
 let previous
 return async signal=>{
  const exe=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const {stdout}=await run(exe,['-NoProfile','-NonInteractive','-Command',query],{signal,windowsHide:true,timeout:12000})
  const row={...JSON.parse(stdout),at:Date.now()}
  const {links,...data}=row
  const measured={...data,os:os.version()+' · '+os.release(),system:process.env.SystemDrive||'C:',
   rx:rate(row,previous,'rx'),tx:rate(row,previous,'tx'),adapters:links.length,
   speed:links.reduce((sum,l)=>sum+Math.max(0,l.speed),0)}
  previous=row
  return measured
 }
}
