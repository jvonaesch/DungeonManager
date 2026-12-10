; Windows setup wizard for Dungeon Manager (Inno Setup 6.3+ / 7). See docs/setup/Desktop App.md#Setup wizard
; Built by scripts/package-desktop.mjs, which passes the defines below:
;   ISCC /DAppVersion=0.1.0 [/DFileVersion=0.1.0] /DSourceDir=<unpacked win32 app> /DOutputDir=<release> /DOutputName=<file name> /DIconFile=<.ico> DungeonManager.iss
#ifndef AppVersion
  #error Pass /DAppVersion=<version>
#endif
; Numbers only (0.2.0 for 0.2.0-beta.1); defaults to AppVersion.
#ifndef FileVersion
  #define FileVersion AppVersion
#endif

#define AppName "Dungeon Manager"
#define AppExe "Dungeon Manager.exe"

[Setup]
; Never change the AppId: Setup uses it to find an existing install and update it in place.
AppId={{3B1E6F2A-8C4D-4E7B-9A51-2D6C0F8E7B14}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppName}
VersionInfoVersion={#FileVersion}
; Per-user install without administrator rights by default; the first page offers "for all users" too.
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
DefaultDirName={autopf}\DungeonManager
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
UsePreviousAppDir=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
WizardStyle=modern
SetupIconFile={#IconFile}
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName}
OutputDir={#OutputDir}
OutputBaseFilename={#OutputName}
Compression=lzma2/max
SolidCompression=yes
; Updating closes a running Dungeon Manager (open files autosave) and starts it again afterwards if wanted.
CloseApplications=force
RestartApplications=no

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[InstallDelete]
; Leftovers of the old install scripts (install.ps1 / Install.cmd), in case Setup installs over such an install.
Type: files; Name: "{app}\version.txt"
Type: files; Name: "{app}\uninstall.ps1"
Type: files; Name: "{app}\Uninstall.cmd"
; Electron's files change between versions: replace the whole app instead of mixing old and new files.
Type: filesandordirs; Name: "{app}\resources"
Type: filesandordirs; Name: "{app}\locales"

[Files]
; The portable package minus its script installer (Setup brings its own uninstaller).
Source: "{#SourceDir}\*"; DestDir: "{app}"; Excludes: "Install.cmd,install.ps1,Uninstall.cmd,uninstall.ps1"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExe}"; Comment: "D&D campaign manager"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent
; The app's own updater runs Setup silently with /Relaunch=1: start the app again afterwards (as the user, not admin).
Filename: "{app}\{#AppExe}"; Flags: nowait runasoriginaluser; Check: RelaunchRequested

[Code]
const
  ScriptUninstallKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\DungeonManager';

function RelaunchRequested: Boolean;
begin
  Result := ExpandConstant('{param:Relaunch|0}') = '1';
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  // An install made with the old install.ps1 script has its own "Apps" entry: Setup's entry replaces it.
  if (CurStep = ssPostInstall) and RegKeyExists(HKCU, ScriptUninstallKey) then
    RegDeleteKeyIncludingSubkeys(HKCU, ScriptUninstallKey);
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  DataDir: String;
begin
  // Settings, layout and the recent campaigns list live in the user profile. Campaign folders are never touched.
  if CurUninstallStep = usPostUninstall then
  begin
    DataDir := ExpandConstant('{userappdata}\dungeon-manager');
    if DirExists(DataDir) and not UninstallSilent and
      (MsgBox('Also delete the Dungeon Manager settings, layout and recent campaigns list?' + #13#10#13#10 +
        'Your campaign folders are not touched.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES) then
      DelTree(DataDir, True, True, True);
  end;
end;
