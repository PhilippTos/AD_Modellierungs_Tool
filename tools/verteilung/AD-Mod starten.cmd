@echo off
rem AD-Mod {{VERSION}} in einem eigenen Edge-Fenster oeffnen (App-Modus: ohne Adressleiste und Tabs).
rem Ohne Edge oeffnet sich AD-Mod.html im Standardbrowser.
setlocal
set "HTML=%~dp0AD-Mod.html"
if exist "%HTML%" goto found
echo AD-Mod.html wurde nicht gefunden: %HTML%
echo Bitte die Startdatei im selben Ordner wie AD-Mod.html lassen.
pause
exit /b 1

:found
set "URL=file:///%HTML:\=/%"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" goto edge
set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" goto edge
start "" "%HTML%"
exit /b 0

:edge
start "" "%EDGE%" --app="%URL%"
exit /b 0
