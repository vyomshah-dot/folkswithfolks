@echo off
REM Re-render every 3D model to game sprites with your local Blender (4.x).
REM Edit do-bhai\blender\assets.py, then double-click this file.
set BLENDER="C:\Program Files\Blender Foundation\Blender 4.2\blender.exe"
if not exist %BLENDER% set BLENDER=blender
cd /d "%~dp0\.."
%BLENDER% -b -P blender\assets.py -- tiles buildings stalls props vehicles items chars
echo Done. Refresh game\index.html in your browser.
pause
