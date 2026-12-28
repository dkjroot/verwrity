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
Source: "{#Bundled}"; Flags: dontcopy
Source: "{#Licences}\*"; DestDir: "{app}\LICENCES"; Flags: recursesubdirs createallsubdirs ignoreversion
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
  Documents: TNewMemo;
  ToggleButton: TNewButton;
  ShowingLicences: Boolean;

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

procedure ToggleDocuments(Sender: TObject);
begin
  ShowingLicences := not ShowingLicences;
  if ShowingLicences then
  begin
    Documents.Lines.LoadFromFile(ExpandConstant('{tmp}\Bundled.txt'));
    ToggleButton.Caption := 'Back to downloads';
  end
  else
  begin
    Documents.Lines.LoadFromFile(ExpandConstant('{tmp}\Downloads.txt'));
    ToggleButton.Caption := 'Read licences';
  end;
  Documents.SelStart := 0;
  Acknowledged.Enabled := not ShowingLicences;
  WizardForm.NextButton.Enabled := (not ShowingLicences) and DownloadsAllowed;
end;

procedure InitializeWizard;
begin
  Downloads := CreateCustomPage(wpSelectTasks, 'What will Verwrity download?',
    'Review the list and tick the box below to continue.');
  ExtractTemporaryFile('Downloads.txt');
  ExtractTemporaryFile('Bundled.txt');
  Documents := TNewMemo.Create(Downloads);
  Documents.Parent := Downloads.Surface;
  Documents.Width := Downloads.SurfaceWidth;
  Documents.Height := Downloads.SurfaceHeight - ScaleY(68);
  Documents.ReadOnly := True;
  Documents.ScrollBars := ssVertical;
  Documents.WordWrap := True;
  ToggleButton := TNewButton.Create(Downloads);
  ToggleButton.Parent := Downloads.Surface;
  ToggleButton.Width := ScaleX(160);
  ToggleButton.Height := ScaleY(24);
  ToggleButton.Top := Documents.Height + ScaleY(5);
  ToggleButton.OnClick := @ToggleDocuments;
  Acknowledged := TNewCheckBox.Create(Downloads);
  Acknowledged.Parent := Downloads.Surface;
  Acknowledged.Top := Documents.Height + ScaleY(36);
  Acknowledged.Width := Downloads.SurfaceWidth;
  Acknowledged.Height := ScaleY(32);
  Acknowledged.Caption := '{#Acknowledgement}';
  Acknowledged.Checked := False;
  Acknowledged.OnClick := @CheckChanged;
  ShowingLicences := True;
  ToggleDocuments(nil);
  if WizardSilent then
  begin
    ToggleDocuments(nil);
    if Documents.Lines.Count < 100 then RaiseException('The bundled notices are incomplete.');
    ToggleDocuments(nil);
  end;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = Downloads.ID then
    WizardForm.NextButton.Enabled := (not ShowingLicences) and DownloadsAllowed
  else if CurPageID < wpPreparing then
    WizardForm.NextButton.Enabled := True;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := (CurPageID <> Downloads.ID) or ((not ShowingLicences) and DownloadsAllowed);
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
