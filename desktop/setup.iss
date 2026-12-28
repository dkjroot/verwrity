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

[Messages]
ReadyLabel1=Verwrity will download Python and the CPU packages from their publishers (about {#Transfer} MB). Allow a few GB of free space for setup. You can work offline afterwards. AI models are separate downloads.

[Files]
Source: "{#Payload}"; Flags: dontcopy
Source: "{tmp}\runtime\*"; DestDir: "{app}\{#Build}"; Flags: external recursesubdirs createallsubdirs ignoreversion
Source: "..\verwrity\web\static\favicon.ico"; DestDir: "{app}"; DestName: "Verwrity.ico"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\Verwrity"; Filename: "{app}\{#Build}\pythonw.exe"; Parameters: "-I -B -X utf8 -m verwrity.desktop"; WorkingDir: "{app}"; IconFilename: "{app}\Verwrity.ico"

[Run]
Filename: "{app}\{#Build}\pythonw.exe"; Parameters: "-I -B -X utf8 -m verwrity.desktop"; Description: "Open Verwrity"; Flags: nowait postinstall skipifsilent

[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ExitCode: Integer;
  Args, TarProgram, Temp: String;
  Page: TOutputProgressWizardPage;
begin
  Result := '';
  Temp := ExpandConstant('{tmp}');
  Page := CreateOutputProgressPage('Setting up Verwrity', 'You need an internet connection for this step.');
  Page.Show;
  try
    try
      Page.SetText('Downloading and checking Python...', 'Please leave this window open.');
      DownloadTemporaryFile('{#PythonURL}', 'python.tar.gz', '{#PythonHash}', nil);
      TarProgram := ExpandConstant('{sysnative}\tar.exe');
      if not FileExists(TarProgram) then TarProgram := ExpandConstant('{sys}\tar.exe');
      if not Exec(TarProgram, '-xzf python.tar.gz', Temp, SW_HIDE, ewWaitUntilTerminated, ExitCode)
          or (ExitCode <> 0) then
      begin
        Result := 'Windows could not unpack Python. Check that tar.exe is available and you have enough disk space.';
        Exit;
      end;
      ExtractTemporaryFile('setup.pyz');
      Page.SetText('Preparing Verwrity and its CPU packages...', 'This can take several minutes.');
      Args := '-I -B -X utf8 setup.pyz "' + Temp + '\runtime"';
      if WizardSilent then Args := Args + ' --unattended';
      if not Exec(Temp + '\python\pythonw.exe', Args, Temp, SW_HIDE, ewWaitUntilTerminated, ExitCode)
          or (ExitCode <> 0) then
        Result := 'Setup could not finish. Check your connection and disk space and try again.';
    except
      Result := GetExceptionMessage;
    end;
  finally
    Page.Hide;
  end;
end;
