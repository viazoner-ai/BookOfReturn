@echo off
chcp 65001 >nul
setlocal EnableExtensions
title Книга Возвращения — установка и запуск
cd /d "%~dp0"

echo ============================================================
echo   КНИГА ВОЗВРАЩЕНИЯ — ХРОНИКИ РАЗЛОМА
echo   Автоматическая проверка, установка и запуск игры
echo ============================================================
echo.

set "SERVE_DIR="
set "NEED_BUILD=0"
set "PORT=4173"

if exist "package.json" goto :SOURCE_MODE
if exist "index.html" goto :DIST_ONLY_MODE

echo [ОШИБКА] Не найдены файлы игры (package.json или index.html).
echo Распакуйте архив полностью в отдельную папку и запустите start_game.bat оттуда.
pause
exit /b 1

:SOURCE_MODE
echo [1/4] Проверка Node.js и npm...
call :REFRESH_NODE_PATH
where node >nul 2>nul
if errorlevel 1 goto :INSTALL_NODE
where npm >nul 2>nul
if errorlevel 1 goto :INSTALL_NODE
goto :NODE_READY

:INSTALL_NODE
echo Node.js не найден. Пробую установить Node.js LTS автоматически...
where winget >nul 2>nul
if errorlevel 1 goto :INSTALL_NODE_PS

echo Установка через winget...
winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
call :REFRESH_NODE_PATH
where node >nul 2>nul
if not errorlevel 1 goto :NODE_READY

:INSTALL_NODE_PS
echo Пробую скачать официальный установщик Node.js LTS...
set "NODE_MSI=%TEMP%\nodejs_lts_installer.msi"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $idx=Invoke-RestMethod 'https://nodejs.org/dist/index.json'; $lts=$idx | Where-Object { $_.lts -ne $false } | Select-Object -First 1; $v=$lts.version; $arch=if([Environment]::Is64BitOperatingSystem){'x64'}else{'x86'}; $url='https://nodejs.org/dist/'+$v+'/node-'+$v+'-'+$arch+'.msi'; Write-Host ('Скачивание '+$url); Invoke-WebRequest -Uri $url -OutFile $env:NODE_MSI"
if exist "%NODE_MSI%" (
    echo Запуск установщика Node.js...
    msiexec /i "%NODE_MSI%" /passive /norestart
    del /f /q "%NODE_MSI%" >nul 2>nul
    call :REFRESH_NODE_PATH
)
where node >nul 2>nul
if not errorlevel 1 goto :NODE_READY

if exist "dist\index.html" (
    echo [ИНФО] Node.js установить не удалось, но найдена готовая сборка dist\index.html.
    set "SERVE_DIR=%~dp0dist"
    goto :LAUNCH_FALLBACK
)

echo.
echo [ОШИБКА] Не удалось установить Node.js автоматически.
echo Скачайте и установите Node.js LTS с сайта https://nodejs.org/
echo После установки снова запустите start_game.bat.
start "" "https://nodejs.org/"
pause
exit /b 1

:NODE_READY
for /f "delims=" %%V in ('node -v') do echo       Найден Node.js %%V

echo [2/4] Проверка зависимостей проекта...
if not exist "node_modules\vite" set "NEED_BUILD=1"
if not exist "node_modules\three" set "NEED_BUILD=1"
if not exist "node_modules\@dimforge\rapier3d-compat" set "NEED_BUILD=1"
if "%NEED_BUILD%"=="1" (
    echo       Установка пакетов через npm install...
    call npm install --no-audit --no-fund
    if errorlevel 1 (
        echo [ОШИБКА] Ошибка при выполнении npm install. Проверьте подключение к интернету.
        pause
        exit /b 1
    )
) else (
    echo       Все зависимости уже установлены.
)

echo [3/4] Проверка сборки dist\index.html...
if /i "%~1"=="--rebuild" set "NEED_BUILD=1"
if not exist "dist\index.html" set "NEED_BUILD=1"
if "%NEED_BUILD%"=="1" (
    echo       Сборка игры через npm run build...
    call npm run build
    if errorlevel 1 (
        echo [ОШИБКА] Сборка не удалась.
        pause
        exit /b 1
    )
) else (
    echo       Готовая сборка dist\index.html найдена.
)

set "SERVE_DIR=%~dp0dist"
goto :LAUNCH_NODE

:DIST_ONLY_MODE
set "SERVE_DIR=%~dp0"
if "%SERVE_DIR:~-1%"=="\" set "SERVE_DIR=%SERVE_DIR:~0,-1%"
echo Найдена готовая сборка index.html.
call :REFRESH_NODE_PATH
where node >nul 2>nul
if not errorlevel 1 goto :LAUNCH_NODE
goto :LAUNCH_FALLBACK

:LAUNCH_NODE
echo [4/4] Запуск локального сервера и открытие index.html...
echo.
echo Не закрывайте это окно, пока играете.
echo Чтобы остановить сервер, закройте окно или нажмите Ctrl+C.
echo.
node -e "const http=require('http'),fs=require('fs'),path=require('path'),cp=require('child_process');const root=path.resolve(process.argv[1]);const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.ico':'image/x-icon'};const srv=http.createServer((req,res)=>{const u=(req.url||'/').split('?')[0];let rel=decodeURIComponent(u==='/'?'/index.html':u);let fp=path.join(root,rel);if(!fp.startsWith(root)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){fp=path.join(root,'index.html');}fs.readFile(fp,(err,data)=>{if(err){res.writeHead(404);res.end('Not found');return;}res.writeHead(200,{'Content-Type':mime[path.extname(fp).toLowerCase()]||'application/octet-stream'});res.end(data);});});let port=Number(process.argv[2])||4173;srv.on('error',()=>{port++;srv.listen(port,'127.0.0.1');});srv.listen(port,'127.0.0.1',()=>{const url='http://localhost:'+port+'/index.html';console.log('Игра запущена: '+url);if(process.platform==='win32'){cp.spawn('cmd.exe',['/c','start','',url],{detached:true,stdio:'ignore'}).unref();}});" "%SERVE_DIR%" "%PORT%"
if errorlevel 1 goto :LAUNCH_FALLBACK
exit /b 0

:LAUNCH_FALLBACK
echo [4/4] Запуск index.html через резервный локальный сервер...
where py >nul 2>nul
if not errorlevel 1 (
    start "" "http://localhost:%PORT%/index.html"
    py -3 -m http.server %PORT% --bind 127.0.0.1 --directory "%SERVE_DIR%"
    exit /b 0
)
where python >nul 2>nul
if not errorlevel 1 (
    start "" "http://localhost:%PORT%/index.html"
    python -m http.server %PORT% --bind 127.0.0.1 --directory "%SERVE_DIR%"
    exit /b 0
)

echo Запуск встроенного сервера PowerShell...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$root=$env:SERVE_DIR; $port=4173; $l=New-Object System.Net.HttpListener; $l.Prefixes.Add('http://localhost:'+$port+'/'); try{$l.Start()}catch{Start-Process (Join-Path $root 'index.html'); exit 0}; $url='http://localhost:'+$port+'/index.html'; Write-Host ('Игра запущена: '+$url); Start-Process $url; $m=@{'.html'='text/html; charset=utf-8';'.js'='application/javascript';'.css'='text/css';'.svg'='image/svg+xml';'.webmanifest'='application/manifest+json';'.wasm'='application/wasm';'.png'='image/png'}; while($l.IsListening){$c=$l.GetContext(); $p=$c.Request.Url.LocalPath.TrimStart('/'); if([string]::IsNullOrEmpty($p)){$p='index.html'}; $f=Join-Path $root $p; if(-not (Test-Path $f -PathType Leaf)){$f=Join-Path $root 'index.html'}; $b=[IO.File]::ReadAllBytes($f); $ext=[IO.Path]::GetExtension($f).ToLower(); $c.Response.ContentType=if($m.ContainsKey($ext)){$m[$ext]}else{'application/octet-stream'}; $c.Response.ContentLength64=$b.Length; $c.Response.OutputStream.Write($b,0,$b.Length); $c.Response.Close()}"
if errorlevel 1 (
    echo Открываю index.html напрямую в браузере...
    start "" "%SERVE_DIR%\index.html"
)
pause
exit /b 0

:REFRESH_NODE_PATH
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%"
if exist "%LocalAppData%\Programs\nodejs\node.exe" set "PATH=%LocalAppData%\Programs\nodejs;%PATH%"
if exist "%AppData%\npm" set "PATH=%AppData%\npm;%PATH%"
exit /b 0
