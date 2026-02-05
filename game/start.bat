@echo off
echo 🚀 啟動 OBS 彈射主播互動遊戲服務器
echo.
echo 正在檢查 Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 未找到 Node.js，請先安裝 Node.js
    echo 下載地址: https://nodejs.org/
    pause
    exit /b 1
)

echo ✅ Node.js 已安裝
echo.
echo 正在檢查依賴...
if not exist node_modules (
    echo 📦 安裝依賴中...
    npm install
    if errorlevel 1 (
        echo ❌ 依賴安裝失敗
        pause
        exit /b 1
    )
)

echo ✅ 依賴已就緒
echo.
echo 🎮 啟動遊戲服務器...
echo.
echo 📱 觀眾互動頁面: http://localhost:8080/viewer.html
echo 🎯 遊戲畫面 (OBS用): http://localhost:8080/index.html
echo.
echo 按 Ctrl+C 停止服務器
echo.

node websocket-server.js

pause