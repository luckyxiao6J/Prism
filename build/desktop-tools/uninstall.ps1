$ErrorActionPreference='Stop'
$env:TEMP='D:\DevTools\temp'
$env:TMP=$env:TEMP
Add-Type -AssemblyName PresentationFramework
$uninstaller= 'D:\Programs\Prism\Uninstall Prism.exe'
if(-not(Test-Path -LiteralPath $uninstaller)) {
  $uninstaller=$null
  foreach($registryRoot in @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall','HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall','HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall')) {
    foreach($entry in @(Get-ItemProperty -Path ($registryRoot+'\*') -ErrorAction SilentlyContinue)) {
      if($entry.DisplayName -eq 'Prism') {
        $command=[string]$entry.UninstallString
        if($command -match '^"([^"]+\.exe)"') { $candidate=$Matches[1] }
        elseif($command -match '^(.+\.exe)$') { $candidate=$Matches[1] } else { continue }
        if(Test-Path -LiteralPath $candidate){$uninstaller=$candidate;break}
      }
    }
    if($uninstaller){break}
  }
}
if($uninstaller) { Start-Process -FilePath $uninstaller -Wait }
else { [System.Windows.MessageBox]::Show('尚未找到已安装的 Prism。请先运行同文件夹中的安装包。','Prism') | Out-Null }
