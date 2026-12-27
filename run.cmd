@echo off
setlocal
pushd "%~dp0" || exit /b 1

if not exist "venv\Scripts\python.exe" (
    echo Verwrity's Python environment is missing. Run these commands in this folder:
    echo   py -3 -m venv venv
    echo   .\venv\Scripts\python.exe -m pip install -e .
    popd
    pause
    exit /b 1
)

"venv\Scripts\python.exe" -u -m scripts.start
set "verwrity_exit_code=%errorlevel%"
popd
if not "%verwrity_exit_code%"=="0" pause
exit /b %verwrity_exit_code%
