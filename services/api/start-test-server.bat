@echo off
rem Starts the test server on this computer. Phones on the same Wi-Fi can then use it. Nothing is paid or public.
cd /d "%~dp0"
where python >nul 2>nul || (echo Install Python 3.12 or later from python.org first, and tick "Add python.exe to PATH". & pause & exit /b 1)
if not exist .venv python -m venv .venv || (pause & exit /b 1)
call .venv\Scripts\activate.bat
python -m pip install -q -r requirements.txt || (pause & exit /b 1)
if not exist btlas-dev.db (
  echo Choose one password for the three test accounts. It stays on this computer.
  python -m app.manage demo || (del btlas-dev.db 2>nul & pause & exit /b 1)
)
echo.
echo Server address for the phones: use the IPv4 Address below, followed by :8000
ipconfig | findstr /c:"IPv4"
echo Example: 192.168.0.105:8000    (allow access if Windows Firewall asks, private networks only)
echo Keep this window open. Close it to stop the server.
echo.
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
pause
