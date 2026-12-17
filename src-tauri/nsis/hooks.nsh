; Custom NSIS hooks for Notchiey
; Ensures smooth in-place upgrades and clean previous-version removal
; while strictly preserving user settings and data in %APPDATA%\Notchiey.

!macro NSIS_HOOK_PREINSTALL
  ; Gracefully terminate any running Notchiey instance (even from another path or autostart)
  nsExec::ExecToStack 'taskkill /F /IM "${MAINBINARYNAME}.exe" /T'
  Pop $0
  Pop $1
  Sleep 350

  ; If upgrading across different install paths, remove the old version binaries/uninstaller
  ; without passing /DELETEAPPDATA so %APPDATA%\Notchiey\config.json is preserved.
  ${If} $PreviousInstallDir != ""
  ${AndIf} $PreviousInstallDir != $INSTDIR
    ${If} ${FileExists} "$PreviousInstallDir\uninstall.exe"
      ExecWait '"$PreviousInstallDir\uninstall.exe" /S _?=$PreviousInstallDir' $0
      Delete "$PreviousInstallDir\uninstall.exe"
    ${EndIf}
    Delete "$PreviousInstallDir\${MAINBINARYNAME}.exe"
    RMDir "$PreviousInstallDir"
  ${EndIf}
!macroend
