@echo off
rem Hope World launcher for Windows (double-click)
cd /d "%~dp0"
where py >nul 2>nul && (py -3 hope.py %* & goto :end)
where python >nul 2>nul && (python hope.py %* & goto :end)
echo.
echo Python 3 not found. Install from https://www.python.org/downloads/
echo (tick "Add python.exe to PATH"), then double-click start.cmd again.
echo Or open app\index.html via a web host - see README.md
:end
pause
