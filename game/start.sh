#!/bin/bash

echo "🚀 啟動 OBS 彈射主播互動遊戲服務器"
echo ""

# 檢查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 未找到 Node.js，請先安裝 Node.js"
    echo "下載地址: https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js 已安裝"
echo ""

# 檢查依賴
if [ ! -d "node_modules" ]; then
    echo "📦 安裝依賴中..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ 依賴安裝失敗"
        exit 1
    fi
fi

echo "✅ 依賴已就緒"
echo ""
echo "🎮 啟動遊戲服務器..."
echo ""
echo "📱 觀眾互動頁面: http://localhost:8080/viewer.html"
echo "🎯 遊戲畫面 (OBS用): http://localhost:8080/index.html"
echo ""
echo "按 Ctrl+C 停止服務器"
echo ""

node websocket-server.js