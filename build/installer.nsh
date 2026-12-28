!ifndef BUILD_UNINSTALLER
  !include FileFunc.nsh
  !include LogicLib.nsh

  ; Accept a drive as the parent. Only the resolved subfolder is installed.
  AllowRootDirInstall true
  Var PawPalDestination

  ; Launch the interactive shell before electron-builder takes its installer
  ; mutex. The shell runs this same setup payload with /S and a resolved /D.
  !macro preInit
    ${IfNot} ${Silent}
    ${AndIfNot} ${isUpdated}
      InitPluginsDir
      File "/oname=$PLUGINSDIR\PawPalSetup.exe" "${PROJECT_DIR}\.generated\PawPalSetup.exe"
      !insertmacro GetDParameter $R0
      System::Call 'kernel32::SetEnvironmentVariable(t "PAWPAL_INSTALL_FOLDER", t R0)'
      StrCpy $R1 "auto"
      ${GetParameters} $R2
      ${GetOptions} $R2 "/currentuser" $R3
      ${IfNot} ${Errors}
        StrCpy $R1 "user"
      ${EndIf}
      ${GetOptions} $R2 "/allusers" $R3
      ${IfNot} ${Errors}
        StrCpy $R1 "all"
      ${EndIf}
      ClearErrors
      ExecWait '"$PLUGINSDIR\PawPalSetup.exe" "$EXEPATH" "${APP_GUID}" "${VERSION}" "$R1"' $R0
      ${IfNot} ${Errors}
        ${If} $R0 == 0
        ${OrIf} $R0 == 1
          SetErrorLevel $R0
          Quit
        ${EndIf}
      ${EndIf}
      ClearErrors
    ${EndIf}
  !macroend

  !macro customInit
    ; Silent installs skip the wizard, including the directory callback.
    Call PawPalSetDestination
  !macroend

  ; Use the standard localized directory page in place of electron-builder's
  ; substring check. Keep its update and shortcut handling intact.
  !macro customPageAfterChangeDir
    !define allowToChangeInstallationDirectory
    !insertmacro skipPageIfUpdated
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW PawPalOpenDirectory
    !insertmacro MUI_PAGE_DIRECTORY
    !define MUI_PAGE_CUSTOMFUNCTION_PRE PawPalSetDestination
  !macroend

  !macro customHeader
    ; Only the final path component counts. StrCmp ignores case on Windows.
    Function PawPalResolveDestination
      Push $0
      StrCpy $PawPalDestination "$INSTDIR"
      trimSeparator:
        StrCpy $0 "$PawPalDestination" 1 -1
        StrCmp $0 "\" 0 checkName
        StrCpy $PawPalDestination "$PawPalDestination" -1
        Goto trimSeparator
      checkName:
        ${GetFileName} "$PawPalDestination" $0
        StrCmp $0 "${APP_FILENAME}" done
        StrCpy $PawPalDestination "$PawPalDestination\${APP_FILENAME}"
      done:
      Pop $0
    FunctionEnd

    Function PawPalSetDestination
      Push $0
      ${GetRoot} "$INSTDIR" $0
      ${IfNot} ${isUpdated}
      ${OrIf} $INSTDIR == "$0\"
      ${OrIf} $INSTDIR == "$0"
        Call PawPalResolveDestination
        StrCpy $INSTDIR "$PawPalDestination"
      ${EndIf}
      Pop $0
    FunctionEnd

    Function PawPalPreviewDestination
      Call PawPalResolveDestination
      Push $0
      ${If} $LANGUAGE == ${LANG_SIMPCHINESE}
        StrCpy $0 "选择安装位置后，将自动补上 ${APP_FILENAME} 文件夹。$\r$\n$\r$\n实际安装路径"
      ${ElseIf} $LANGUAGE == ${LANG_TRADCHINESE}
        StrCpy $0 "選擇安裝位置後，會自動補上 ${APP_FILENAME} 資料夾。$\r$\n$\r$\n實際安裝路徑"
      ${ElseIf} $LANGUAGE == ${LANG_ENGLISH}
        StrCpy $0 "Setup adds the ${APP_FILENAME} folder automatically.$\r$\n$\r$\nInstallation path"
      ${Else}
        StrCpy $0 "$(^DirText)"
      ${EndIf}
      SendMessage $mui.DirectoryPage.Text ${WM_SETTEXT} 0 "STR:$0$\r$\n$PawPalDestination"
      Pop $0
    FunctionEnd

    ; The install-mode page may reapply a path from /D or the registry.
    Function PawPalOpenDirectory
      Call PawPalPreviewDestination
      ${If} $INSTDIR != $PawPalDestination
        SendMessage $mui.DirectoryPage.Directory ${WM_SETTEXT} 0 "STR:$PawPalDestination"
      ${EndIf}
    FunctionEnd

    Function .onVerifyInstDir
      StrCmp $mui.DirectoryPage.Directory "" done
      Push $0
      System::Call 'user32::GetFocus()p.r0'
      ${If} $0 == $mui.DirectoryPage.Directory
        ; While typing, show the result above the field without moving the caret.
        Call PawPalPreviewDestination
      ${Else}
        ; Browse should put the complete path in the field immediately.
        Call PawPalOpenDirectory
      ${EndIf}
      Pop $0
      done:
    FunctionEnd
  !macroend
!endif
