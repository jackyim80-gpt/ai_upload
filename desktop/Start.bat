@echo off
setlocal
cd /d "%~dp0"
if not exist "%~dp0runtime\python.exe" (
  echo Missing portable runtime. Extract the entire ZIP first.
  pause
  exit /b 1
)
"%~dp0runtime\python.exe" "%~dp0app\app.py"
if errorlevel 1 (
  echo Application stopped with an error.
  pause
)
endlocal
