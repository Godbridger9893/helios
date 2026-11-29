; HELIOS installer for Windows. Built with: makensis -DARCH=x64 -DSRC=<app folder> -DOUT=<file> helios.nsi
Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!include "MUI2.nsh"
!include "FileFunc.nsh"
!define APP "HELIOS"
!define VERSION "2.4.0"
!define UNINST "Software\Microsoft\Windows\CurrentVersion\Uninstall\HELIOS"
Name "${APP}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\HELIOS"
InstallDirRegKey HKCU "Software\HELIOS" "InstallDir"
RequestExecutionLevel user
BrandingText "HELIOS ${VERSION}"
VIProductVersion "2.4.0.0"
VIAddVersionKey "ProductName" "HELIOS"
VIAddVersionKey "FileDescription" "HELIOS installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "HELIOS"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Install HELIOS"
!define MUI_WELCOMEPAGE_TEXT "Every control on your computer, on one sheet of glass, plus 31 built-in apps and Face Unlock.$\r$\n$\r$\nHELIOS lives in the system tray. Open it with Ctrl+Alt+Space. Quit it any time with the Quit HELIOS button, Ctrl+Q, or the tray menu.$\r$\n$\r$\nClick Next to continue."
!define MUI_FINISHPAGE_RUN "$INSTDIR\HELIOS.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open HELIOS now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "HELIOS" SecMain
  SectionIn RO
  ; close a running copy first so its files can be replaced
  nsExec::Exec 'taskkill /F /T /IM HELIOS.exe'
  Sleep 800
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall HELIOS.exe"
  CreateDirectory "$SMPROGRAMS\HELIOS"
  CreateShortcut "$SMPROGRAMS\HELIOS\HELIOS.lnk" "$INSTDIR\HELIOS.exe"
  CreateShortcut "$SMPROGRAMS\HELIOS\Quit HELIOS.lnk" "$SYSDIR\taskkill.exe" "/IM HELIOS.exe" "$INSTDIR\HELIOS.exe" 0
  CreateShortcut "$SMPROGRAMS\HELIOS\Uninstall HELIOS.lnk" "$INSTDIR\Uninstall HELIOS.exe"
  CreateShortcut "$DESKTOP\HELIOS.lnk" "$INSTDIR\HELIOS.exe"
  WriteRegStr HKCU "Software\HELIOS" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINST}" "DisplayName" "HELIOS"
  WriteRegStr HKCU "${UNINST}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINST}" "Publisher" "HELIOS"
  WriteRegStr HKCU "${UNINST}" "DisplayIcon" "$INSTDIR\HELIOS.exe"
  WriteRegStr HKCU "${UNINST}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST}" "URLInfoAbout" "https://helios-ui-app.vercel.app/"
  WriteRegStr HKCU "${UNINST}" "UninstallString" '"$INSTDIR\Uninstall HELIOS.exe"'
  WriteRegStr HKCU "${UNINST}" "QuietUninstallString" '"$INSTDIR\Uninstall HELIOS.exe" /S'
  WriteRegDWORD HKCU "${UNINST}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${UNINST}" "EstimatedSize" "$0"
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /T /IM HELIOS.exe'
  Sleep 800
  Delete "$DESKTOP\HELIOS.lnk"
  RMDir /r "$SMPROGRAMS\HELIOS"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "HELIOS"
  DeleteRegKey HKCU "${UNINST}"
  DeleteRegKey HKCU "Software\HELIOS"
  RMDir /r "$INSTDIR"
SectionEnd
