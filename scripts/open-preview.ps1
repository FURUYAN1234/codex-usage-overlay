# Desktop smoke test for an unpacked Deluxe preview. Run after the hidden QA checks.
# .\scripts\open-preview.ps1 <absolute path to win-unpacked>
param([Parameter(Mandatory)][string]$Directory)
$ErrorActionPreference = 'Stop'
$folder = (Get-Item -LiteralPath $Directory).FullName
$exe = Get-Item -LiteralPath (Join-Path $folder 'Codex Usage.exe')
$version = (Get-Content -LiteralPath "$PSScriptRoot\..\package.json" -Raw -Encoding UTF8 | ConvertFrom-Json).version
if ($exe.VersionInfo.ProductName -ne 'AI Usage' -or $exe.VersionInfo.ProductVersion -ne $version) {
    throw "Expected AI Usage $version"
}
foreach ($file in 'AI-Usage.preview', 'resources\app.asar') {
    if (!(Test-Path -LiteralPath (Join-Path $folder $file) -PathType Leaf)) { throw "Missing $file" }
}
if ($env:CODEX_USAGE_USER_DATA_DIR -or $env:CODEX_USAGE_DELUXE_QA -or $env:CODEX_USAGE_VERIFY_DIR -or $env:PORTABLE_EXECUTABLE_FILE) {
    throw 'Use a normal Windows session without test or portable overrides.'
}

$desktop = [Environment]::GetFolderPath('DesktopDirectory')
if (!$desktop) { throw 'Windows Desktop not available' }
$path = Join-Path $desktop 'AI Usage 試用版.lnk'
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($path)
if (Test-Path -LiteralPath $path) {
    if ((Get-Item -LiteralPath $path).LinkType -or $link.Arguments -ne '--deluxe' -or
        $link.Description -notmatch '^AI Usage [0-9]\.[0-9]\.[0-9] 試用版（利用枠の並べ替え）$') {
        throw 'Refusing to overwrite an unrelated shortcut.'
    }
}
$link.TargetPath = $exe.FullName
$link.WorkingDirectory = $folder
$link.IconLocation = "$($exe.FullName),0"
$link.Description = "AI Usage $version 試用版（利用枠の並べ替え）"
$link.Arguments = '--deluxe'
$link.WindowStyle = 1
$link.Save()
$saved = $shell.CreateShortcut($path)
if ($saved.TargetPath -ne $exe.FullName -or $saved.Arguments -ne '--deluxe' -or $saved.WorkingDirectory -ne $folder) {
    throw 'Shortcut readback failed.'
}

# Developer terminals can inherit Electron's Node mode. Do not change system settings.
$nodeMode = $env:ELECTRON_RUN_AS_NODE
try {
    $env:ELECTRON_RUN_AS_NODE = $null
    Start-Process -FilePath $path -WorkingDirectory $folder -WindowStyle Normal
} finally {
    $env:ELECTRON_RUN_AS_NODE = $nodeMode
}
if (!('UsagePreviewWindow' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class UsagePreviewWindow {
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
}
'@
}
$started = [DateTime]::UtcNow
$deadline = $started.AddSeconds(50)
do {
    Start-Sleep -Milliseconds 300
    foreach ($process in Get-Process -Name 'Codex Usage' -ErrorAction SilentlyContinue) {
        $hwnd = $process.MainWindowHandle
        if ($process.Path -eq $exe.FullName -and $process.MainWindowTitle -eq 'AI Usage Deluxe' -and
            [UsagePreviewWindow]::IsWindowVisible($hwnd) -and ![UsagePreviewWindow]::IsIconic($hwnd)) {
            # Windows can leave another application in front. Never steal focus in a loop.
            $focused = [UsagePreviewWindow]::GetForegroundWindow() -eq $hwnd
            if (!$focused -and [DateTime]::UtcNow -lt $started.AddSeconds(4)) { continue }
            if (!$focused) { Write-Warning 'Preview window exists behind another app. Check the running window before handoff.' }
            return [pscustomobject]@{Shortcut=$path; Target=$exe.FullName; Version=$version; ProcessId=$process.Id; Window=$hwnd.ToInt64(); Foreground=$focused}
        }
    }
} while ([DateTime]::UtcNow -lt $deadline)
throw 'No visible preview window. Check the preview process and window before handoff.'
