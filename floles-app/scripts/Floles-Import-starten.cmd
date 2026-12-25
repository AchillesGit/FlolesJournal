@echo off
setlocal
set "FLOLES_IMPORT_SCRIPT=%~dp0run-local-import.py"
if not exist "%FLOLES_IMPORT_SCRIPT%" set "FLOLES_IMPORT_SCRIPT=%~dp0floles-app\scripts\run-local-import.py"
echo Floles - geprueften Datenimport starten
echo Der private Supabase-Schluessel wird nur lokal und verdeckt abgefragt.
py -X utf8 "%FLOLES_IMPORT_SCRIPT%"
if errorlevel 1 (
  echo Der Import wurde nicht vollstaendig abgeschlossen.
  echo Bitte die Meldung und ggf. import-report.json im Chat zeigen. Keinen Schluessel posten.
)
pause
