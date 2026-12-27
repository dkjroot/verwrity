[Setup]
AppId=org.verwrity.desktop
AppName=Verwrity
AppVersion=0.1.0-beta
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DefaultDirName={localappdata}\Programs\Verwrity
DisableProgramGroupPage=yes
OutputBaseFilename=Verwrity-Windows-x64-Setup
SetupIconFile=..\verwrity\web\static\favicon.ico
UninstallDisplayIcon={app}\Verwrity.ico
Compression=lzma2/max
SolidCompression=yes
CloseApplications=yes

[Files]
Source: "{#Runtime}\*"; DestDir: "{app}\{#Build}"; Flags: recursesubdirs createallsubdirs ignoreversion
Source: "..\verwrity\web\static\favicon.ico"; DestDir: "{app}"; DestName: "Verwrity.ico"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\Verwrity"; Filename: "{app}\{#Build}\pythonw.exe"; Parameters: "-I -B -X utf8 -m verwrity.desktop"; WorkingDir: "{app}"; IconFilename: "{app}\Verwrity.ico"

[Run]
Filename: "{app}\{#Build}\pythonw.exe"; Parameters: "-I -B -X utf8 -m verwrity.desktop"; Description: "Open Verwrity"; Flags: nowait postinstall skipifsilent
