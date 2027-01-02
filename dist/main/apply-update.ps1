# Windows PowerShell 5.1. Run this copy outside the live application directory.
param(
    [Parameter(Mandatory=$true)][string]$InstallDir,
    [Parameter(Mandatory=$true)][string]$CurrentVersion,
    [Parameter(Mandatory=$true)][string]$NextVersion,
    [Parameter(Mandatory=$true)][string]$ExpectedHash,
    [Parameter(Mandatory=$true)][int]$OwnerPid,
    [int]$LauncherPid = 0
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$exeName = 'Codex Usage.exe'
$manifestName = 'SHA256SUMS.json'
$required = @($exeName,'resources/app.asar','README.md','FURU-LICENSE.txt',
    'LICENSE.electron.txt','LICENSES.chromium.html','docs/AI_Usage_Manual_JA.pdf',
    'docs/assets/app-screen.png','docs/assets/availability-screen.png')
$utf8 = [Text.UTF8Encoding]::new($false,$true)
$work = [IO.Path]::GetFullPath($PSScriptRoot)
$workName = [IO.Path]::GetFileName($work)
$stage = [IO.Path]::Combine($work,'stage')
$previous = [IO.Path]::Combine($work,'previous')
$archive = [IO.Path]::Combine($work,'update.zip')
$deadlineStep = 250

# Cloud placeholders are not path redirects. Deny unknown tags and name surrogates.
function Assert-CloudTag([string]$Path) {
    if (-not ('UsageUpdateFile' -as [type])) {
        Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
public static class UsageUpdateFile {
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern SafeFileHandle CreateFile(string name, uint access, uint share, IntPtr sec, uint disposition, uint flags, IntPtr template);
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool GetFileInformationByHandleEx(SafeFileHandle h, int kind, [Out] uint[] tags, uint bytes);
    public static bool IsCloud(string path) {
        using (var f=CreateFile(path,0,7,IntPtr.Zero,3,0x02200000,IntPtr.Zero)) {
            var data=new uint[2];
            return !f.IsInvalid && GetFileInformationByHandleEx(f,9,data,8) && (data[1]&0xffff0fffU)==0x9000001aU;
        }
    }
}
"@
    }
    if (![UsageUpdateFile]::IsCloud($Path)) { throw 'linked-path' }
}

function Assert-PlainPath([string]$Path) {
    # Check the entire chain, including the installation's parent.
    while ($Path) {
        if ([IO.File]::GetAttributes($Path) -band [IO.FileAttributes]::ReparsePoint) {
            Assert-CloudTag $Path
        }
        $Path = [IO.Path]::GetDirectoryName($Path)
    }
}

function Assert-EntryName([string]$Name) {
    # Windows treats case variants, device names and trailing dots specially.
    # Only the portable package's ASCII filename subset is supported.
    if (!$Name -or $Name.Length -gt 200) { throw 'entry' }
    foreach ($part in $Name.Split('/')) {
        if ($part -cnotmatch '^[A-Za-z0-9_][A-Za-z0-9_. -]*\z' -or
            $part -match '[ .]\z' -or
            $part -match '^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\.|$)') {
            throw 'entry'
        }
    }
}

function Get-StreamDigest([IO.Stream]$Stream) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($Stream)).Replace('-','').ToLowerInvariant() }
    finally { $sha.Dispose() }
}

function Get-FileDigest([string]$Path) {
    $stream = [IO.File]::OpenRead($Path)
    try { return Get-StreamDigest $stream }
    finally { $stream.Dispose() }
}

function Read-Inventory([IO.Stream]$Stream,[string]$Version) {
    $reader = [IO.StreamReader]::new($Stream,$utf8,$false,4096,$true)
    try {
        $json = $reader.ReadToEnd()
        if ($json.Length -gt 2MB -or $json.TrimStart()[0] -ne '{') { throw 'manifest' }
        $manifest = ConvertFrom-Json -InputObject $json -ErrorAction Stop
    } finally { $reader.Dispose() }
    if ($manifest.platform -cne 'windows-x64' -or $manifest.version -cne $Version -or
        $manifest.files -isnot [array] -or $manifest.files.Count -gt 4095) { throw 'manifest' }
    $files = [Collections.Generic.Dictionary[string,object]]::new([StringComparer]::OrdinalIgnoreCase)
    $dirs = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    [long]$total = 0
    foreach ($file in $manifest.files) {
        if ($file.path -isnot [string] -or $file.path -ieq $manifestName -or
            $file.sha256 -isnot [string] -or $file.sha256 -cnotmatch '^[a-f0-9]{64}\z' -or
            ($file.size -isnot [int] -and $file.size -isnot [long]) -or
            $file.size -lt 0 -or $file.size -gt 512MB) { throw 'manifest' }
        Assert-EntryName $file.path
        $total += $file.size
        if ($total -gt 1GB) { throw 'size' }
        $files.Add($file.path,$file)
        $prefix = $file.path
        while ($prefix.Contains('/')) {
            $prefix = $prefix.Substring(0,$prefix.LastIndexOf('/'))
            [void]$dirs.Add($prefix)
        }
    }
    foreach ($name in $required) {
        if (!$files.ContainsKey($name) -or $files[$name].path -cne $name -or
            $files[$name].size -eq 0) { throw 'incomplete' }
    }
    return @{ Files=$files; Dirs=$dirs }
}

function Assert-Tree([string]$Root,[string]$Version,[string]$PinnedHash,[switch]$Live) {
    Assert-PlainPath $Root
    $manifestPath = [IO.Path]::Combine($Root,$manifestName)
    Assert-PlainPath $manifestPath
    $stream = [IO.File]::OpenRead($manifestPath)
    try {
        if ($stream.Length -gt 2MB) { throw 'manifest' }
        $hash = Get-StreamDigest $stream
        if ($PinnedHash -and $PinnedHash -cne $hash) { throw 'changed' }
        $stream.Position = 0
        $index = Read-Inventory $stream $Version
    } finally { $stream.Dispose() }
    $index.Files.Add($manifestName,@{path=$manifestName;sha256=$hash;size=([IO.FileInfo]::new($manifestPath)).Length})
    if ($Live) {
        # Some Windows display drivers create these empty folders on launch.
        # Walk them too: extra files, subfolders and links are still rejected.
        [void]$index.Dirs.Add('NVIDIA Corporation')
        [void]$index.Dirs.Add('NVIDIA Corporation/umdlogs')
    }
    $pending = [Collections.Generic.Stack[string]]::new()
    $pending.Push($Root)
    $count = 0
    while ($pending.Count) {
        $dir = $pending.Pop()
        Assert-PlainPath $dir
        foreach ($item in ([IO.DirectoryInfo]::new($dir)).GetFileSystemInfos()) {
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { Assert-CloudTag $item.FullName }
            $name = $item.FullName.Substring($Root.Length+1).Replace('\','/')
            if ($item.Attributes -band [IO.FileAttributes]::Directory) {
                if (!$index.Dirs.Contains($name)) { throw 'extra-directory' }
                $pending.Push($item.FullName)
                continue
            }
            if (!$index.Files.ContainsKey($name)) { throw 'extra-file' }
            $record = $index.Files[$name]
            if ($record.path -cne $name -or $record.size -ne $item.Length -or
                (Get-FileDigest $item.FullName) -cne $record.sha256) { throw 'changed' }
            $count++
        }
    }
    if ($count -ne $index.Files.Count) { throw 'missing' }
    return @{ Hash=$hash; Files=$index.Files; Dirs=$index.Dirs }
}

function Copy-ZipEntry($Entry,[IO.Stream]$Output) {
    # Bound actual decompressed bytes, not just the ZIP central directory.
    $source = $Entry.Open()
    try {
        $bytes = [byte[]]::new(131072)
        [long]$remaining = $Entry.Length
        while (($n = $source.Read($bytes,0,$bytes.Length)) -gt 0) {
            $remaining -= $n
            if ($remaining -lt 0) { throw 'size' }
            $Output.Write($bytes,0,$n)
        }
        if ($remaining -ne 0) { throw 'size' }
    } finally { $source.Dispose() }
}

function Expand-Update {
    Add-Type -AssemblyName System.IO.Compression
    Assert-PlainPath $archive
    $stream = [IO.File]::OpenRead($archive)
    try {
        if ($stream.Length -gt 512MB -or (Get-StreamDigest $stream) -cne $ExpectedHash) { throw 'hash' }
        $stream.Position = 0
        $zip = [IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Read,$true)
        try {
            if ($zip.Entries.Count -gt 4096) { throw 'count' }
            $manifest = $zip.GetEntry($manifestName)
            if (!$manifest -or $manifest.Length -gt 2MB) { throw 'manifest' }
            $buffer = [IO.MemoryStream]::new()
            try {
                Copy-ZipEntry $manifest $buffer
                $buffer.Position = 0
                $hash = Get-StreamDigest $buffer
                $buffer.Position = 0
                $index = Read-Inventory $buffer $NextVersion
            } finally { $buffer.Dispose() }
            $index.Files.Add($manifestName,@{path=$manifestName;sha256=$hash;size=$manifest.Length})
            $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
            foreach ($entry in $zip.Entries) {
                $name = $entry.FullName
                Assert-EntryName $name
                $type = ($entry.ExternalAttributes -shr 16) -band 0xf000
                if (($type -ne 0 -and $type -ne 0x8000) -or ($entry.ExternalAttributes -band 0x410) -or
                    !$seen.Add($name) -or !$index.Files.ContainsKey($name) -or
                    $index.Files[$name].path -cne $name -or $index.Files[$name].size -ne $entry.Length) {
                    throw 'archive'
                }
            }
            if ($seen.Count -ne $index.Files.Count) { throw 'incomplete' }
            Assert-PlainPath $work
            if (Test-Path -LiteralPath $stage) { throw 'stage' }
            [void][IO.Directory]::CreateDirectory($stage)
            $script:stageCreated = $true
            $script:stageIndex = $index
            foreach ($entry in $zip.Entries) {
                $outPath = [IO.Path]::GetFullPath([IO.Path]::Combine($stage,$entry.FullName))
                if (!$outPath.StartsWith($stage + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'entry' }
                $parent = [IO.Path]::GetDirectoryName($outPath)
                [void][IO.Directory]::CreateDirectory($parent)
                Assert-PlainPath $parent
                $outFile = [IO.File]::Open($outPath,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
                try { Copy-ZipEntry $entry $outFile }
                finally { $outFile.Dispose() }
            }
            return $hash
        } finally { $zip.Dispose() }
    } finally { $stream.Dispose() }
}

function Remove-OwnedTree([string]$Root,$Index) {
    # Only delete known, unchanged files; never recursively delete a directory.
    if (($Root -cne $stage -and $Root -cne $previous) -or !$Index) { throw 'cleanup' }
    Assert-PlainPath $Root
    foreach ($file in $Index.Files.Values) {
        $path = [IO.Path]::GetFullPath([IO.Path]::Combine($Root,$file.path))
        if (!$path.StartsWith($Root + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'cleanup' }
        if (![IO.File]::Exists($path)) { continue }
        Assert-PlainPath $path
        if ((Get-FileDigest $path) -cne $file.sha256) { throw 'changed' }
        [IO.File]::Delete($path)
    }
    foreach ($dir in ($Index.Dirs | Sort-Object -Property Length -Descending)) {
        $path = [IO.Path]::GetFullPath([IO.Path]::Combine($Root,$dir))
        if (!$path.StartsWith($Root + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'cleanup' }
        if (![IO.Directory]::Exists($path)) { continue }
        Assert-PlainPath $path
        [IO.Directory]::Delete($path,$false)
    }
    [IO.Directory]::Delete($Root,$false)
}

function Write-Marker([string]$Name,[string]$Value) {
    Assert-PlainPath $work
    $path = [IO.Path]::Combine($work,$Name)
    $pending = $path + '.writing'
    $bytes = $utf8.GetBytes($Value)
    $stream = [IO.File]::Open($pending,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
    try { $stream.Write($bytes,0,$bytes.Length) }
    finally { $stream.Dispose() }
    [IO.File]::Move($pending,$path)
}

function Read-Marker([string]$Name) {
    $path = [IO.Path]::Combine($work,$Name)
    if (![IO.File]::Exists($path)) { return $null }
    Assert-PlainPath $path
    if (([IO.FileInfo]::new($path)).Length -gt 4096) { throw 'marker' }
    try { return [IO.File]::ReadAllText($path,$utf8).Trim() }
    catch [IO.IOException] { return $null }
}

function Move-Tree([string]$From,[string]$To) {
    # An exiting Electron subprocess or a scanner can still have a file open.
    $elapsed = [Diagnostics.Stopwatch]::StartNew()
    while ($true) {
        Assert-PlainPath $From
        Assert-PlainPath ([IO.Path]::GetDirectoryName($To))
        if (Test-Path -LiteralPath $To) { throw 'occupied' }
        try { [IO.Directory]::Move($From,$To); return }
        catch {
            if ($elapsed.Elapsed.TotalSeconds -ge 15) { throw 'move' }
            Start-Sleep -Milliseconds $deadlineStep
        }
    }
}

function Start-Usage([string]$Argument) {
    Assert-PlainPath $exe
    $info = [Diagnostics.ProcessStartInfo]::new()
    $info.FileName = $exe
    $info.WorkingDirectory = [IO.Path]::GetDirectoryName($exe)
    foreach ($key in @('PORTABLE_EXECUTABLE_FILE','PORTABLE_EXECUTABLE_DIR','PORTABLE_EXECUTABLE_APP_FILENAME')) {
        $info.EnvironmentVariables.Remove($key)
    }
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.Arguments = $Argument
    $process = [Diagnostics.Process]::Start($info)
    if (!$process) { throw 'start' }
    return $process
}

function Wait-Startup([Diagnostics.Process]$Child) {
    $elapsed = [Diagnostics.Stopwatch]::StartNew()
    while (!$Child.HasExited -and $elapsed.Elapsed.TotalSeconds -lt 120) {
        $json = Read-Marker 'started.json'
        if ($json) {
            try { $notice = ConvertFrom-Json -InputObject $json -ErrorAction Stop }
            catch {
                Start-Sleep -Milliseconds $deadlineStep
                continue
            }
            if ($notice -is [array] -or $notice.version -cne $NextVersion -or
                ($notice.pid -isnot [int] -and $notice.pid -isnot [long]) -or
                $notice.pid -ne $Child.Id -or $Child.MainModule.FileName -ine $exe) { throw 'startup' }
            if ($Child.WaitForExit(1500)) { throw 'startup' }
            return
        }
        Start-Sleep -Milliseconds $deadlineStep
    }
    throw 'startup'
}


# A portable EXE stays alive while its temporary Electron child runs. Pin the
# parent process and both file identities before letting that child exit.
function Assert-Launcher([string]$File,[string]$Version,[string]$Digest) {
    Assert-PlainPath $File
    $info = [Diagnostics.FileVersionInfo]::GetVersionInfo($File)
    if ($info.ProductName -cne 'Codex Usage' -or $info.ProductVersion -cne $Version) { throw 'version' }
    $actual = Get-FileDigest $File
    if ($Digest -and $Digest -cne $actual) { throw 'hash' }
    return $actual
}

function Test-DirectChild([int]$ChildId,[int]$ParentId) {
    $record = Get-CimInstance Win32_Process -Filter "ProcessId = $ChildId" -ErrorAction Stop
    return ($record -and $record.ParentProcessId -eq $ParentId -and $record.Name -ieq 'Codex Usage.exe')
}

function Install-Launcher {
    $exe = $install
    $download = [IO.Path]::Combine($work,'update.exe')
    $backup = [IO.Path]::Combine($work,'previous.exe')
    $launcher = [Diagnostics.Process]::GetProcessById($LauncherPid)
    $launched = $null
    $replaced = $false
    $restart = $false
    try {
        [void]$launcher.Handle
        if ($launcher.HasExited -or $launcher.MainModule.FileName -ine $exe -or
            !($exe.EndsWith('.exe',[StringComparison]::OrdinalIgnoreCase)) -or
            !(Test-DirectChild $OwnerPid $LauncherPid) -or (Test-Path -LiteralPath $backup)) { throw 'owner' }
        $original = Assert-Launcher $exe $CurrentVersion ''
        [void](Assert-Launcher $download $NextVersion $ExpectedHash)
        Write-Marker 'ready' 'ready'
        $watch = [Diagnostics.Stopwatch]::StartNew()
        while ((Read-Marker 'commit') -cne 'commit') {
            if ($watch.Elapsed.TotalSeconds -ge 90 -or $launcher.HasExited) { throw 'cancelled' }
            Start-Sleep -Milliseconds 200
        }
        if (!$launcher.WaitForExit(120000)) { throw 'timeout' }
        $restart = $true
        [void](Assert-Launcher $exe $CurrentVersion $original)
        [void](Assert-Launcher $download $NextVersion $ExpectedHash)
        if (Test-Path -LiteralPath $backup) { throw 'stale' }
        $watch.Restart()
        while (!$replaced) {
            try {
                [IO.File]::Replace($download,$exe,$backup)
                $replaced = $true
            } catch {
                if ($watch.Elapsed.TotalSeconds -ge 15 -or [IO.File]::Exists($backup)) { throw }
                Start-Sleep -Milliseconds 300
                [void](Assert-Launcher $exe $CurrentVersion $original)
                [void](Assert-Launcher $download $NextVersion $ExpectedHash)
            }
        }
        [void](Assert-Launcher $exe $NextVersion $ExpectedHash)
        $launched = Start-Usage ('--ai-usage-updated=' + $workName)
        $watch.Restart()
        while (!$launched.HasExited -and $watch.Elapsed.TotalSeconds -lt 120) {
            $json = Read-Marker 'started.json'
            if ($json) {
                $notice = ConvertFrom-Json -InputObject $json
                if ($notice.version -cne $NextVersion -or !(Test-DirectChild $notice.pid $launched.Id) -or
                    $launched.WaitForExit(1500)) { throw 'startup' }
                $restart = $false
                try {
                    [void](Assert-Launcher $backup $CurrentVersion $original)
                    [IO.File]::Delete($backup)
                } catch { }
                Write-Marker 'success' 'success'
                return
            }
            Start-Sleep -Milliseconds 250
        }
        throw 'startup'
    } catch {
        if ($restart) {
            if ($launched -and !$launched.HasExited) {
                # Only stop the new launcher's own verified Electron child.
                $children = @(Get-CimInstance Win32_Process -Filter "ParentProcessId = $($launched.Id)")
                foreach ($child in $children) {
                    if ($child.Name -ine 'Codex Usage.exe') { continue }
                    $proc = [Diagnostics.Process]::GetProcessById($child.ProcessId)
                    [void]$proc.Handle
                    if (!$launched.HasExited -and (Test-DirectChild $proc.Id $launched.Id)) { $proc.Kill() }
                    $proc.Dispose()
                }
                if (!$launched.WaitForExit(15000)) { throw 'busy' }
            }
            # ReplaceFile may move the old file before reporting failure.
            if ([IO.File]::Exists($backup)) {
                [void](Assert-Launcher $backup $CurrentVersion $original)
                if (![IO.File]::Exists($exe)) {
                    [IO.File]::Move($backup,$exe)
                } elseif ((Get-FileDigest $exe) -ceq $ExpectedHash) {
                    [void](Assert-Launcher $exe $NextVersion $ExpectedHash)
                    [IO.File]::Replace($backup,$exe,[IO.Path]::Combine($work,'rejected.exe'))
                }
            }
            [void](Assert-Launcher $exe $CurrentVersion $original)
            [void](Start-Usage '--ai-usage-rollback')
        }
        throw
    } finally {
        $launcher.Dispose()
        if ($launched) { $launched.Dispose() }
    }
}

$failure = 'layout'
$canReport = $false
$stageCreated = $false
$stageIndex = $null
$oldMoved = $false
$newInPlace = $false
$resumeOld = $false
$candidate = $null
$owner = $null
try {
    if ($workName -cnotmatch '^\.ai-usage-[A-Za-z0-9_-]{6,64}\z') { throw 'work' }
    Assert-PlainPath $work
    $canReport = $true
    if ($InstallDir -notmatch '^[a-z]:[\\/]' -or $InstallDir.Substring(2).Contains(':')) { throw 'layout' }
    $install = [IO.Path]::GetFullPath($InstallDir).TrimEnd('\')
    if ($install -ieq $work -or [IO.Path]::GetDirectoryName($install) -ine [IO.Path]::GetDirectoryName($work)) {
        throw 'layout'
    }
    Assert-PlainPath $install
    foreach ($name in @('ready','commit','started.json','failed','success','previous','stage')) {
        if (Test-Path -LiteralPath ([IO.Path]::Combine($work,$name))) { throw 'stale' }
    }
    $versionPattern = '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\z'
    if ($CurrentVersion -cnotmatch $versionPattern -or $NextVersion -cnotmatch $versionPattern -or
        [version]$NextVersion -le [version]$CurrentVersion -or $ExpectedHash -cnotmatch '^[a-f0-9]{64}\z') {
        throw 'version'
    }

    if ($LauncherPid -gt 0) {
        $failure = 'launcher'
        Install-Launcher
        exit 0
    }
    $failure = 'owner'
    $exe = [IO.Path]::Combine($install,$exeName)
    $owner = [Diagnostics.Process]::GetProcessById($OwnerPid)
    # Retain a handle to the original process throughout the handshake.
    [void]$owner.Handle
    if ($owner.HasExited -or $owner.MainModule.FileName -ine $exe) { throw 'owner' }

    $failure = 'current'
    $old = Assert-Tree $install $CurrentVersion '' -Live
    $failure = 'archive'
    $newHash = Expand-Update
    $failure = 'stage'
    [void](Assert-Tree $stage $NextVersion $newHash)
    $failure = 'commit'
    if ($owner.HasExited -or (Read-Marker 'commit')) { throw 'cancelled' }
    Write-Marker 'ready' 'ready'
    $waitCommit = [Diagnostics.Stopwatch]::StartNew()
    while ((Read-Marker 'commit') -cne 'commit') {
        if ($waitCommit.Elapsed.TotalSeconds -ge 90 -or $owner.HasExited) { throw 'cancelled' }
        Start-Sleep -Milliseconds $deadlineStep
    }
    $failure = 'shutdown'
    if (!$owner.WaitForExit(120000)) { throw 'timeout' }
    $resumeOld = $true

    $failure = 'changed'
    [void](Assert-Tree $install $CurrentVersion $old.Hash -Live)
    [void](Assert-Tree $stage $NextVersion $newHash)
    $failure = 'switch'
    Move-Tree $install $previous
    $oldMoved = $true
    Move-Tree $stage $install
    $newInPlace = $true
    $stageCreated = $false
    $failure = 'start'
    if (Test-Path -LiteralPath ([IO.Path]::Combine($work,'started.json'))) { throw 'stale' }
    $candidate = Start-Usage ('--ai-usage-updated=' + $workName)
    Wait-Startup $candidate
} catch {
    if ($resumeOld) {
        try {
            # Never terminate the owner or another running instance.
            if ($candidate -and !$candidate.HasExited) {
                if ($candidate.MainModule.FileName -ine $exe) { throw 'owner' }
                $candidate.Kill()
                if (!$candidate.WaitForExit(15000)) { throw 'busy' }
            }
            if ($newInPlace) {
                Move-Tree $install $stage
                $stageCreated = $true
            }
            if ($oldMoved) { Move-Tree $previous $install }
            [void](Assert-Tree $install $CurrentVersion $old.Hash -Live)
            [void](Start-Usage '--ai-usage-rollback')
        } catch { $failure = 'rollback' }
    }
    if ($stageCreated) {
        try { Remove-OwnedTree $stage $stageIndex } catch { }
    }
    if ($canReport) {
        try { Write-Marker 'failed' $failure } catch { }
    }
    exit 1
} finally {
    if ($owner) { $owner.Dispose() }
    if ($candidate) { $candidate.Dispose() }
}

# Do not roll back a working update if a locked old file prevents cleanup.
try {
    $backup = Assert-Tree $previous $CurrentVersion $old.Hash -Live
    Remove-OwnedTree $previous $backup
} catch { }
try { Write-Marker 'success' 'success' }
catch { exit 1 }
exit 0
