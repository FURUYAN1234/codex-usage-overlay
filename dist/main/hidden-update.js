// Windows Script Host. Run only the sibling PowerShell helper, with a hidden window.
var shell = new ActiveXObject('WScript.Shell');
var args = WScript.Arguments;
var parent = new ActiveXObject('Scripting.FileSystemObject').GetParentFolderName(WScript.ScriptFullName);
function quote(value) {
  if (/["%\r\n]/.test(value)) WScript.Quit(2);
  return '"' + value + '"';
}
if (args.length !== 6 || !/\\\.ai-usage-[a-zA-Z0-9]{6}$/.test(parent)) WScript.Quit(2);
var exe = shell.ExpandEnvironmentStrings('%SystemRoot%') + '\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
var cmd = quote(exe) + ' -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -WindowStyle Hidden -File ' + quote(parent + '\\apply-update.ps1');
var keys = ['InstallDir', 'CurrentVersion', 'NextVersion', 'ExpectedHash', 'OwnerPid', 'LauncherPid'];
for (var i = 0; i < keys.length; i++) cmd += ' -' + keys[i] + ' ' + quote(String(args.Item(i)));
WScript.Quit(shell.Run(cmd, 0, true));
