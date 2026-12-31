; Papierkontor – Windows-Setup (ohne Administratorrechte, je Benutzer)
; Papiere, Verzeichnis und Einstellungen liegen woanders (Datenordner und %APPDATA%\papierkontor) und werden nie angefasst.
; JK Soft · Jens Kutzscher, Leipzig · Apache 2.0
Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!define NAME "Papierkontor"
!define EXE "Papierkontor.exe"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\de.jksoft.papierkontor"
Name "${NAME} ${VERSION}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${NAME}"
RequestExecutionLevel user
BrandingText "${NAME} ${VERSION} – JK Soft · Jens Kutzscher"
VIProductVersion "${VERSION4}"
VIAddVersionKey /LANG=1031 "ProductName" "${NAME}"
VIAddVersionKey /LANG=1031 "CompanyName" "JK Soft · Jens Kutzscher, Leipzig"
VIAddVersionKey /LANG=1031 "FileDescription" "${NAME} – Installation"
VIAddVersionKey /LANG=1031 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "LegalCopyright" "© 2026 JK Soft · Jens Kutzscher – Apache 2.0"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Willkommen bei ${NAME} ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "Papier rein, Ordnung raus. Alles bleibt auf diesem Rechner.$\r$\n$\r$\nDieser Assistent installiert ${NAME} auf diesem Computer und legt ein Symbol auf den Desktop. Lief ${NAME} hier schon, bleiben Papiere, Verzeichnis und Einstellungen erhalten."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "${NAME} jetzt starten"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "German"

; Läuft Papierkontor noch (installiert oder aus dem Quellordner)? Dann höflich schließen lassen, nie abwürgen:
; beim Beenden schreibt es noch die Datenbank zu Ende.
!macro SCHLIESSEN un
Function ${un}WarteBisZu
  StrCpy $R8 0
  nochmal:
    nsExec::Exec `powershell -NoProfile -NonInteractive -Command "if (Get-Process Papierkontor,electron -ErrorAction SilentlyContinue | Where-Object { $$_.Name -eq 'Papierkontor' -or $$_.Path -like '*\papierkontor\node_modules\electron\*' }) { exit 7 } else { exit 0 }"`
    Pop $0
    ${If} $0 != 7
      Return
    ${EndIf}
    ${If} $R8 = 0
      nsExec::Exec 'taskkill /IM "${EXE}"'
      Pop $0
    ${EndIf}
    ; Hängt es ohne Fenster im Speicher, kann niemand es schließen. Dann, und nur dann, wird es beendet. Gespeichert wird immer erst fertig und dann umbenannt.
    ${If} $R8 = 4
      nsExec::Exec `powershell -NoProfile -NonInteractive -Command "$$p = Get-Process Papierkontor -ErrorAction SilentlyContinue; if ($$p -and -not ($$p | Where-Object { $$_.MainWindowHandle -ne 0 })) { $$p | Stop-Process -Force }"`
      Pop $0
    ${EndIf}
    IntOp $R8 $R8 + 1
    ${If} $R8 < 8
      Sleep 1500
      Goto nochmal
    ${EndIf}
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Papierkontor ist noch geöffnet.$\r$\n$\r$\nBitte das Fenster von Papierkontor schließen und dann auf „Wiederholen“ klicken." /SD IDCANCEL IDRETRY wieder
    Abort
  wieder:
    StrCpy $R8 1
    Goto nochmal
FunctionEnd
!macroend
!insertmacro SCHLIESSEN ""
!insertmacro SCHLIESSEN "un."

Section "Programm" SecMain
  SetShellVarContext current
  Call WarteBisZu
  RMDir /r "$LOCALAPPDATA\Programs\${NAME}"
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*.*"
  WriteUninstaller "$INSTDIR\Deinstallieren.exe"
  CreateShortCut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateDirectory "$SMPROGRAMS\${NAME}"
  CreateShortCut "$SMPROGRAMS\${NAME}\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateShortCut "$SMPROGRAMS\${NAME}\${NAME} deinstallieren.lnk" "$INSTDIR\Deinstallieren.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "JK Soft · Jens Kutzscher, Leipzig"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Deinstallieren.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ; Windows zeigt sonst noch das alte Symbol aus seinem Zwischenspeicher
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" $0
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Call un.WarteBisZu
  Delete "$DESKTOP\${NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${NAME}"
  RMDir /r "$LOCALAPPDATA\Programs\${NAME}"
  DeleteRegKey HKCU "${KEY}"
  ; Papiere, Verzeichnis und Einstellungen bleiben bewusst erhalten
SectionEnd
