@echo off
rem Legt auf dem Desktop die Verknuepfung "AD-Mod" an (oeffnet AD-Mod {{VERSION}} als eigenes Edge-Fenster).
rem Nach dem Verschieben des Ordners einfach noch einmal ausfuehren.
setlocal
set "HTML=%~dp0AD-Mod.html"
if exist "%HTML%" goto found
echo AD-Mod.html wurde nicht gefunden: %HTML%
pause
exit /b 1

:found
set "URL=file:///%HTML:\=/%"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" goto make
set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" goto make
rem ohne Edge: Verknuepfung direkt auf die Datei (Standardbrowser)
set "EDGE=%HTML%"
set "URL="

:make
set "ADM_ICON="
if exist "%~dp0AD-Mod.ico" set "ADM_ICON=%~dp0AD-Mod.ico"
set "ADM_TARGET=%EDGE%"
set "ADM_URL=%URL%"
powershell -NoProfile -Command "$w = New-Object -ComObject WScript.Shell; $p = Join-Path ([Environment]::GetFolderPath('Desktop')) 'AD-Mod.lnk'; $s = $w.CreateShortcut($p); $s.TargetPath = $env:ADM_TARGET; if ($env:ADM_URL) { $s.Arguments = '--app=\"' + $env:ADM_URL + '\"'; $s.IconLocation = $env:ADM_TARGET + ',0' }; if ($env:ADM_ICON) { $s.IconLocation = $env:ADM_ICON + ',0' }; $s.WorkingDirectory = Split-Path $env:ADM_TARGET; $s.Description = 'AD-Mod - Modellierungshilfe'; $s.Save(); Write-Host ('Verknuepfung angelegt: ' + $p)"
if errorlevel 1 (
  echo Die Verknuepfung konnte nicht angelegt werden. AD-Mod laesst sich weiter mit "AD-Mod starten.cmd" oeffnen.
  pause
  exit /b 1
)
timeout /t 3 >nul
exit /b 0
