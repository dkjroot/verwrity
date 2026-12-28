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
Source: "{#Notice}"; Flags: dontcopy
Source: "{#Payload}"; Flags: dontcopy
Source: "{tmp}\runtime\*"; DestDir: "{app}\{#Build}"; Flags: external recursesubdirs createallsubdirs ignoreversion
Source: "..\verwrity\web\static\favicon.ico"; DestDir: "{app}"; DestName: "Verwrity.ico"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\Verwrity"; Filename: "{app}\{#Build}\pythonw.exe"; Parameters: "-I -B -X utf8 -m verwrity.desktop"; WorkingDir: "{app}"; IconFilename: "{app}\Verwrity.ico"

[Run]
Filename: "{app}\{#Build}\pythonw.exe"; Parameters: "-I -B -X utf8 -m verwrity.desktop"; Description: "Open Verwrity"; Flags: nowait postinstall skipifsilent

[Code]
var
  Downloads: TWizardPage;
  Acknowledged: TNewCheckBox;

function DownloadsAllowed: Boolean;
begin
  if WizardSilent then
    Result := ExpandConstant('{param:ACKNOWLEDGEDOWNLOADS|0}') = '1'
  else
    Result := Acknowledged.Checked;
end;

function InitializeSetup: Boolean;
begin
  Result := True;
  if WizardSilent then
  begin
    Result := DownloadsAllowed;
    if not Result then Log('Verwrity setup requires download acknowledgement');
  end;
end;

procedure CheckChanged(Sender: TObject);
begin
  WizardForm.NextButton.Enabled := DownloadsAllowed;
end;

procedure InitializeWizard;
var
  List: TNewMemo;
begin
  Downloads := CreateCustomPage(wpSelectTasks, 'What will Verwrity download?',
    'Review the list and tick the box below to continue.');
  ExtractTemporaryFile('Downloads.txt');
  List := TNewMemo.Create(Downloads);
  List.Parent := Downloads.Surface;
  List.Width := Downloads.SurfaceWidth;
  List.Height := Downloads.SurfaceHeight - ScaleY(38);
  List.ReadOnly := True;
  List.ScrollBars := ssVertical;
  List.WordWrap := True;
  List.Lines.LoadFromFile(ExpandConstant('{tmp}\Downloads.txt'));
  List.SelStart := 0;
  Acknowledged := TNewCheckBox.Create(Downloads);
  Acknowledged.Parent := Downloads.Surface;
  Acknowledged.Top := List.Height + ScaleY(6);
  Acknowledged.Width := Downloads.SurfaceWidth;
  Acknowledged.Height := ScaleY(32);
  Acknowledged.Caption := '{#Acknowledgement}';
  Acknowledged.Checked := False;
  Acknowledged.OnClick := @CheckChanged;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = Downloads.ID then
    WizardForm.NextButton.Enabled := DownloadsAllowed
  else if CurPageID < wpPreparing then
    WizardForm.NextButton.Enabled := True;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := (CurPageID <> Downloads.ID) or DownloadsAllowed;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ExitCode: Integer;
  Args, TarProgram, Temp: String;
  Page: TOutputProgressWizardPage;
begin
  if not DownloadsAllowed then
  begin
    Result := 'Please review the download list and tick the box before installing.';
    Exit;
  end;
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
