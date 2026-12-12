@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  py -3.13 -m venv .venv 2>nul || python -m venv .venv || exit /b 1
)
.venv\Scripts\python.exe -c "import flask, PIL" 2>nul || .venv\Scripts\python.exe -m pip install -r requirements.txt || exit /b 1
.venv\Scripts\python.exe app.py

