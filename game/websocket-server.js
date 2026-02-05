// Node.js WebSocket 服務器範例 - 支援觀眾互動
// 需要安裝: npm install ws
// 運行: node websocket-server.js

const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

// 遊戲狀態
const gameState = {
    totalScore: 0,
    onlineUsers: 0,
    userList: new Set(),
    chatHistory: []
};

// 創建 HTTP 服務器來提供靜態文件
const server = http.createServer((req, res) => {
    let filePath = '.' + req.url;
    if (filePath === './') {
        filePath = './index.html';
    }
    
    const extname = String(path.extname(filePath)).toLowerCase();
    const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.wav': 'audio/wav',
        '.mp4': 'video/mp4',
        '.woff': 'application/font-woff',
        '.ttf': 'application/font-ttf',
        '.eot': 'application/vnd.ms-fontobject',
        '.otf': 'application/font-otf',
        '.wasm': 'application/wasm'
    };
    
    const contentType = mimeTypes[extname] || 'application/octet-stream';
    
    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 - 文件未找到</h1>', 'utf-8');
            } else {
                res.writeHead(500);
                res.end('服務器錯誤: ' + error.code + ' ..\n');
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

// 創建 WebSocket 服務器
const wss = new WebSocket.Server({ server });

// 存儲連接的客戶端
const clients = new Map(); // 使用 Map 來存儲客戶端信息

wss.on('connection', (ws, req) => {
    const clientId = generateClientId();
    const clientInfo = {
        id: clientId,
        ws: ws,
        username: null,
        joinTime: Date.now(),
        isGame: false // 區分遊戲客戶端和觀眾客戶端
    };
    
    clients.set(clientId, clientInfo);
    console.log(`新的客戶端連接: ${clientId}`);
    
    // 發送歡迎消息
    ws.send(JSON.stringify({
        type: 'connection',
        message: '已連接到遊戲服務器',
        clientId: clientId
    }));
    
    // 處理收到的消息
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            handleClientMessage(clientId, data);
        } catch (error) {
            console.error('解析消息錯誤:', error);
        }
    });
    
    // 處理連接關閉
    ws.on('close', () => {
        const client = clients.get(clientId);
        if (client && client.username) {
            gameState.userList.delete(client.username);
            gameState.onlineUsers = gameState.userList.size;
            
            // 通知其他用戶
            broadcast({
                type: 'system',
                message: `${client.username} 離開了遊戲`
            }, clientId);
            
            // 更新用戶數量
            broadcast({
                type: 'user_count',
                count: gameState.onlineUsers
            });
        }
        
        clients.delete(clientId);
        console.log(`客戶端斷開連接: ${clientId}`);
    });
    
    // 處理錯誤
    ws.on('error', (error) => {
        console.error(`WebSocket 錯誤 (${clientId}):`, error);
        clients.delete(clientId);
    });
});

// 處理客戶端消息
function handleClientMessage(clientId, data) {
    const client = clients.get(clientId);
    if (!client) return;
    
    console.log(`收到消息 (${clientId}):`, data);
    
    switch (data.type) {
        case 'user_join':
            handleUserJoin(clientId, data);
            break;
            
        case 'chat':
            handleChatMessage(clientId, data);
            break;
            
        case 'game_client':
            // 標記為遊戲客戶端
            client.isGame = true;
            sendGameStats(clientId);
            break;
            
        case 'score_update':
            // 來自遊戲客戶端的分數更新
            if (client.isGame) {
                gameState.totalScore = data.score;
                broadcastGameStats();
            }
            break;
    }
}

// 處理用戶加入
function handleUserJoin(clientId, data) {
    const client = clients.get(clientId);
    if (!client) return;
    
    const username = data.username.trim();
    
    // 檢查用戶名是否已存在
    if (gameState.userList.has(username)) {
        client.ws.send(JSON.stringify({
            type: 'error',
            message: '用戶名已存在，請選擇其他名稱'
        }));
        return;
    }
    
    // 設置用戶信息
    client.username = username;
    gameState.userList.add(username);
    gameState.onlineUsers = gameState.userList.size;
    
    // 發送歡迎消息
    broadcast({
        type: 'system',
        message: `${username} 加入了遊戲！`
    }, clientId);
    
    // 發送當前遊戲狀態
    sendGameStats(clientId);
    
    // 更新所有客戶端的用戶數量
    broadcast({
        type: 'user_count',
        count: gameState.onlineUsers
    });
    
    // 發送最近的聊天記錄
    const recentChats = gameState.chatHistory.slice(-10);
    recentChats.forEach(chat => {
        client.ws.send(JSON.stringify(chat));
    });
}

// 處理聊天消息
function handleChatMessage(clientId, data) {
    const client = clients.get(clientId);
    if (!client || !client.username) return;
    
    const message = data.message.trim();
    if (!message) return;
    
    // 創建聊天消息
    const chatMessage = {
        type: 'chat',
        username: client.username,
        message: message,
        timestamp: data.timestamp || Date.now()
    };
    
    // 添加到聊天歷史
    gameState.chatHistory.push(chatMessage);
    if (gameState.chatHistory.length > 100) {
        gameState.chatHistory.shift();
    }
    
    // 廣播聊天消息
    broadcast(chatMessage);
    
    // 如果是遊戲指令，處理特殊邏輯
    if (message.startsWith('!')) {
        handleGameCommand(client.username, message);
    }
}

// 處理遊戲指令
function handleGameCommand(username, command) {
    const validCommands = ['!shoot', '!power', '!multi', '!rainbow'];
    const baseCommand = command.split(' ')[0];
    
    if (validCommands.includes(baseCommand)) {
        console.log(`遊戲指令: ${username} 使用了 ${baseCommand}`);
        
        // 這裡可以添加指令統計、冷卻檢查等邏輯
        // 例如：記錄用戶使用指令的頻率，防止刷屏等
    }
}

// 發送遊戲統計信息
function sendGameStats(clientId) {
    const client = clients.get(clientId);
    if (!client) return;
    
    client.ws.send(JSON.stringify({
        type: 'game_stats',
        totalScore: gameState.totalScore,
        onlineUsers: gameState.onlineUsers
    }));
}

// 廣播遊戲統計信息
function broadcastGameStats() {
    broadcast({
        type: 'game_stats',
        totalScore: gameState.totalScore,
        onlineUsers: gameState.onlineUsers
    });
}

// 廣播消息給所有客戶端
function broadcast(data, excludeClientId = null) {
    const message = JSON.stringify(data);
    clients.forEach((client, clientId) => {
        if (clientId !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
            client.ws.send(message);
        }
    });
}

// 生成客戶端ID
function generateClientId() {
    return Math.random().toString(36).substr(2, 9);
}

// 定期清理斷開的連接
setInterval(() => {
    clients.forEach((client, clientId) => {
        if (client.ws.readyState === WebSocket.CLOSED) {
            clients.delete(clientId);
        }
    });
}, 30000);

// 啟動服務器
const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
    console.log(`🚀 服務器運行在 http://localhost:${PORT}`);
    console.log(`📱 觀眾頁面: http://localhost:${PORT}/viewer.html`);
    console.log(`🎮 遊戲頁面: http://localhost:${PORT}/index.html`);
    console.log('WebSocket 服務器已啟動');
});

// 優雅關閉
process.on('SIGINT', () => {
    console.log('\n正在關閉服務器...');
    
    // 通知所有客戶端服務器即將關閉
    broadcast({
        type: 'system',
        message: '服務器即將重啟，請稍後重新連接'
    });
    
    // 關閉所有WebSocket連接
    clients.forEach(client => {
        client.ws.close();
    });
    
    server.close(() => {
        console.log('服務器已關閉');
        process.exit(0);
    });
});