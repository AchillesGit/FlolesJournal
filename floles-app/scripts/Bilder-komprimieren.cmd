@echo off
setlocal
set "FLOLES_BASE=%USERPROFILE%\floles-private"
echo Floles - Bildkopien komprimieren und Upload-Pakete erstellen
echo Originalbilder werden nicht veraendert.
echo.
if not exist "%FLOLES_BASE%\bilder\image-manifest.json" (
  echo Das Bildmanifest fehlt unter "%FLOLES_BASE%\bilder\image-manifest.json".
  goto failed
)
if not exist "%FLOLES_BASE%\bild-tools\Scripts\python.exe" (
  py -m venv "%FLOLES_BASE%\bild-tools"
  if errorlevel 1 goto failed
)
"%FLOLES_BASE%\bild-tools\Scripts\python.exe" -m pip install "Pillow==13.0.0"
if errorlevel 1 goto failed
"%FLOLES_BASE%\bild-tools\Scripts\python.exe" -X utf8 "%~dp0compress-images.py" "%FLOLES_BASE%\bilder\image-manifest.json" "%FLOLES_BASE%\komprimiert" --pack
if errorlevel 1 goto failed
echo.
echo Fertig. Bitte compression-report.json und die ZIP-Dateien aus pakete hochladen.
explorer "%FLOLES_BASE%\komprimiert"
pause
exit /b 0
:failed
echo.
echo Der Vorgang wurde nicht vollstaendig abgeschlossen.
echo Bitte die Fehlermeldung oder compression-report.json im Chat zeigen.
pause
exit /b 1
