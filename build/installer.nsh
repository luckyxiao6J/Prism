!macro customInit
  StrCpy $INSTDIR "D:\Programs\Prism"
!macroend

!macro customInstall
  CreateDirectory "$DESKTOP\Prism"
  CreateDirectory "$DESKTOP\Prism\工具"
  CopyFiles /SILENT "$INSTDIR\resources\desktop-tools\*.*" "$DESKTOP\Prism\工具"
  CreateShortCut "$DESKTOP\Prism\打开 Prism.lnk" "$INSTDIR\Prism.exe" "" "$INSTDIR\Prism.exe" 0
  CreateShortCut "$DESKTOP\Prism\卸载 Prism.lnk" "$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" '-NoProfile -ExecutionPolicy Bypass -File $\"$DESKTOP\Prism\工具\uninstall.ps1$\"' "$DESKTOP\Prism\工具\icon.ico" 0
!macroend

!macro customUnInstall
  Delete "$DESKTOP\Prism\打开 Prism.lnk"
!macroend
