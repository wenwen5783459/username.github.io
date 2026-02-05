class ViewerInterface {
    constructor() {
        this.ws = null;
        this.username = '';
        this.isConnected = false;
        this.myShots = 0;
        this.cooldowns = {
            '!shoot': 0,
            '!power': 0,
            '!multi': 0,
            '!rainbow': 0
        };
        this.cooldownTimers = {};
        this.useLocalStorage = true; // 使用本地存儲模式
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        
        // 嘗試連接WebSocket，失敗則使用本地存儲
        this.connectWebSocket();
        this.startCooldownUpdater();
        this.startLocalStorageSync();
        
        // 檢查是否有保存的用戶名
        const savedUsername = localStorage.getItem('viewerUsername');
        if (savedUsername) {
            this.username = savedUsername;
            document.getElementById('usernameInput').style.display = 'none';
            this.updateConnectionStatus('本地模式', 'connected');
            this.isConnected = true;
        }
    }
    
    startLocalStorageSync() {
        // 監聽localStorage變化來同步數據
        window.addEventListener('storage', (e) => {
            if (e.key === 'gameMessages') {
                this.syncMessages();
            } else if (e.key === 'gameStats') {
                this.syncStats();
            }
        });
        
        // 定期同步數據
        setInterval(() => {
            this.syncMessages();
            this.syncStats();
        }, 1000);
        
        // 初始同步
        this.syncMessages();
        this.syncStats();
    }
    
    syncMessages() {
        const messages = JSON.parse(localStorage.getItem('gameMessages') || '[]');
        const chatContainer = document.getElementById('chatMessages');
        
        // 清空現有消息
        chatContainer.innerHTML = '<div class="message"><span class="username">系統</span>: 歡迎來到彈射主播遊戲！輸入指令或點擊按鈕來互動</div>';
        
        // 添加最近的消息
        messages.slice(-20).forEach(msg => {
            this.addChatMessage(msg.username, msg.message, msg.username === this.username, false);
        });
    }
    
    syncStats() {
        const stats = JSON.parse(localStorage.getItem('gameStats') || '{}');
        if (stats.totalScore !== undefined) {
            document.getElementById('totalScore').textContent = stats.totalScore;
        }
        if (stats.onlineUsers !== undefined) {
            document.getElementById('onlineUsers').textContent = stats.onlineUsers;
        }
    }
    
    setupEventListeners() {
        // 回車發送消息
        document.getElementById('messageInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendMessage();
            }
        });
        
        // 用戶名輸入回車
        document.getElementById('usernameField').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.setUsername();
            }
        });
        
        // 觸摸反饋
        document.querySelectorAll('.action-btn').forEach(btn => {
            btn.addEventListener('touchstart', this.createRipple);
            btn.addEventListener('click', this.createRipple);
        });
        
        // 防止雙擊縮放
        document.addEventListener('touchstart', function(event) {
            if (event.touches.length > 1) {
                event.preventDefault();
            }
        });
        
        let lastTouchEnd = 0;
        document.addEventListener('touchend', function(event) {
            const now = (new Date()).getTime();
            if (now - lastTouchEnd <= 300) {
                event.preventDefault();
            }
            lastTouchEnd = now;
        }, false);
    }
    
    createRipple(e) {
        const button = e.currentTarget;
        const ripple = document.createElement('span');
        const rect = button.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const x = (e.clientX || e.touches[0].clientX) - rect.left - size / 2;
        const y = (e.clientY || e.touches[0].clientY) - rect.top - size / 2;
        
        ripple.style.width = ripple.style.height = size + 'px';
        ripple.style.left = x + 'px';
        ripple.style.top = y + 'px';
        ripple.classList.add('ripple');
        
        button.appendChild(ripple);
        
        setTimeout(() => {
            ripple.remove();
        }, 600);
    }
    
    connectWebSocket() {
        try {
            this.ws = new WebSocket('ws://localhost:8080');
            
            this.ws.onopen = () => {
                this.isConnected = true;
                this.useLocalStorage = false;
                this.updateConnectionStatus('已連接服務器', 'connected');
                console.log('WebSocket 連接成功');
                
                // 發送用戶加入消息
                if (this.username) {
                    this.sendToServer({
                        type: 'user_join',
                        username: this.username
                    });
                }
            };
            
            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleServerMessage(data);
                } catch (error) {
                    console.error('處理服務器消息錯誤:', error);
                }
            };
            
            this.ws.onclose = () => {
                this.isConnected = false;
                this.useLocalStorage = true;
                this.updateConnectionStatus('本地模式', 'connected');
                console.log('WebSocket 連接關閉，切換到本地模式');
            };
            
            this.ws.onerror = (error) => {
                console.error('WebSocket 錯誤:', error);
                this.useLocalStorage = true;
                this.updateConnectionStatus('本地模式', 'connected');
                this.isConnected = true;
            };
            
        } catch (error) {
            console.error('WebSocket 連接失敗:', error);
            this.useLocalStorage = true;
            this.updateConnectionStatus('本地模式', 'connected');
            this.isConnected = true;
        }
        
        // 3秒後如果還沒連接成功，切換到本地模式
        setTimeout(() => {
            if (!this.isConnected || this.useLocalStorage) {
                this.useLocalStorage = true;
                this.updateConnectionStatus('本地模式', 'connected');
                this.isConnected = true;
            }
        }, 3000);
    }
    
    handleServerMessage(data) {
        switch (data.type) {
            case 'chat':
                this.addChatMessage(data.username, data.message, data.username === this.username);
                break;
            case 'game_stats':
                this.updateGameStats(data);
                break;
            case 'user_count':
                document.getElementById('onlineUsers').textContent = data.count;
                break;
            case 'system':
                this.addSystemMessage(data.message);
                break;
        }
    }
    
    sendToServer(data) {
        if (this.useLocalStorage) {
            // 使用localStorage模擬服務器
            this.handleLocalMessage(data);
        } else if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }
    
    handleLocalMessage(data) {
        switch (data.type) {
            case 'chat':
                // 保存到localStorage
                const messages = JSON.parse(localStorage.getItem('gameMessages') || '[]');
                messages.push({
                    username: data.username,
                    message: data.message,
                    timestamp: data.timestamp
                });
                
                // 只保留最近100條消息
                if (messages.length > 100) {
                    messages.splice(0, messages.length - 100);
                }
                
                localStorage.setItem('gameMessages', JSON.stringify(messages));
                
                // 更新統計
                const stats = JSON.parse(localStorage.getItem('gameStats') || '{}');
                stats.totalMessages = (stats.totalMessages || 0) + 1;
                if (data.message.startsWith('!')) {
                    stats.totalShots = (stats.totalShots || 0) + 1;
                }
                localStorage.setItem('gameStats', JSON.stringify(stats));
                
                // 觸發storage事件
                window.dispatchEvent(new StorageEvent('storage', {
                    key: 'gameMessages',
                    newValue: JSON.stringify(messages)
                }));
                
                break;
                
            case 'user_join':
                // 更新在線用戶數
                const currentStats = JSON.parse(localStorage.getItem('gameStats') || '{}');
                currentStats.onlineUsers = (currentStats.onlineUsers || 0) + 1;
                localStorage.setItem('gameStats', JSON.stringify(currentStats));
                break;
        }
    }
    
    setUsername() {
        const input = document.getElementById('usernameField');
        const username = input.value.trim();
        
        if (username.length < 2) {
            alert('暱稱至少需要2個字符');
            return;
        }
        
        if (username.length > 20) {
            alert('暱稱不能超過20個字符');
            return;
        }
        
        // 檢查是否包含不當字符
        if (!/^[a-zA-Z0-9\u4e00-\u9fa5_-]+$/.test(username)) {
            alert('暱稱只能包含中英文、數字、底線和連字符');
            return;
        }
        
        this.username = username;
        localStorage.setItem('viewerUsername', username);
        document.getElementById('usernameInput').style.display = 'none';
        
        // 發送用戶加入消息
        this.sendToServer({
            type: 'user_join',
            username: this.username
        });
        
        this.addSystemMessage(`歡迎 ${username}！你可以開始互動了`);
        
        if (!this.isConnected) {
            this.isConnected = true;
            this.updateConnectionStatus('本地模式', 'connected');
        }
    }
    
    quickShoot(command) {
        if (!this.username) {
            alert('請先設置暱稱');
            return;
        }
        
        if (!this.isConnected) {
            alert('請先設置暱稱');
            return;
        }
        
        // 檢查冷卻時間
        if (this.cooldowns[command] > Date.now()) {
            const remaining = Math.ceil((this.cooldowns[command] - Date.now()) / 1000);
            this.showToast(`請等待 ${remaining} 秒`);
            return;
        }
        
        this.sendCommand(command);
        this.setCooldown(command);
    }
    
    sendMessage() {
        const input = document.getElementById('messageInput');
        const message = input.value.trim();
        
        if (!message) return;
        
        if (!this.username) {
            alert('請先設置暱稱');
            return;
        }
        
        if (!this.isConnected) {
            alert('請先設置暱稱');
            return;
        }
        
        // 檢查是否為指令
        if (message.startsWith('!')) {
            const command = message.split(' ')[0];
            if (['!shoot', '!power', '!multi', '!rainbow'].includes(command)) {
                // 檢查冷卻時間
                if (this.cooldowns[command] > Date.now()) {
                    const remaining = Math.ceil((this.cooldowns[command] - Date.now()) / 1000);
                    this.showToast(`請等待 ${remaining} 秒`);
                    return;
                }
                this.setCooldown(command);
            }
        }
        
        this.sendToServer({
            type: 'chat',
            username: this.username,
            message: message,
            timestamp: Date.now()
        });
        
        input.value = '';
        
        // 如果是指令，增加射擊計數
        if (message.startsWith('!')) {
            this.myShots++;
            document.getElementById('myShots').textContent = this.myShots;
        }
    }
    
    sendCommand(command) {
        this.sendToServer({
            type: 'chat',
            username: this.username,
            message: command,
            timestamp: Date.now()
        });
        
        this.myShots++;
        document.getElementById('myShots').textContent = this.myShots;
    }
    
    setCooldown(command) {
        const cooldownTimes = {
            '!shoot': 2000,   // 2秒
            '!power': 5000,   // 5秒
            '!multi': 8000,   // 8秒
            '!rainbow': 10000 // 10秒
        };
        
        this.cooldowns[command] = Date.now() + cooldownTimes[command];
        
        // 禁用按鈕
        const btnId = command.replace('!', '') + 'Btn';
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.disabled = true;
        }
    }
    
    startCooldownUpdater() {
        setInterval(() => {
            Object.keys(this.cooldowns).forEach(command => {
                const remaining = this.cooldowns[command] - Date.now();
                const btnId = command.replace('!', '') + 'Btn';
                const cooldownId = command.replace('!', '') + 'Cooldown';
                const btn = document.getElementById(btnId);
                const cooldownBar = document.getElementById(cooldownId);
                
                if (remaining > 0) {
                    const totalTime = {
                        '!shoot': 2000,
                        '!power': 5000,
                        '!multi': 8000,
                        '!rainbow': 10000
                    }[command];
                    
                    const progress = (totalTime - remaining) / totalTime * 100;
                    if (cooldownBar) {
                        cooldownBar.style.width = progress + '%';
                    }
                } else {
                    if (btn) btn.disabled = false;
                    if (cooldownBar) cooldownBar.style.width = '0%';
                }
            });
        }, 100);
    }
    
    addChatMessage(username, message, isOwn = false, scroll = true) {
        const messagesContainer = document.getElementById('chatMessages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${isOwn ? 'own' : ''}`;
        
        const usernameSpan = document.createElement('span');
        usernameSpan.className = 'username';
        usernameSpan.textContent = username;
        
        const messageText = document.createTextNode(': ');
        
        messageDiv.appendChild(usernameSpan);
        messageDiv.appendChild(messageText);
        
        // 高亮顯示指令
        if (message.startsWith('!')) {
            const commandSpan = document.createElement('span');
            commandSpan.className = 'command';
            commandSpan.textContent = message;
            messageDiv.appendChild(commandSpan);
        } else {
            messageDiv.appendChild(document.createTextNode(message));
        }
        
        messagesContainer.appendChild(messageDiv);
        
        if (scroll) {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }
        
        // 限制消息數量
        while (messagesContainer.children.length > 50) {
            messagesContainer.removeChild(messagesContainer.firstChild);
        }
    }
    
    addSystemMessage(message) {
        this.addChatMessage('系統', message);
    }
    
    updateConnectionStatus(status, className) {
        const statusElement = document.getElementById('connectionStatus');
        statusElement.textContent = status;
        statusElement.className = `status ${className}`;
    }
    
    updateGameStats(stats) {
        if (stats.totalScore !== undefined) {
            document.getElementById('totalScore').textContent = stats.totalScore;
        }
        if (stats.onlineUsers !== undefined) {
            document.getElementById('onlineUsers').textContent = stats.onlineUsers;
        }
    }
    
    showToast(message) {
        // 創建簡單的提示
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0, 0, 0, 0.8);
            color: white;
            padding: 10px 20px;
            border-radius: 20px;
            z-index: 10000;
            font-size: 14px;
        `;
        toast.textContent = message;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 2000);
    }
}

// 全域函數
function setUsername() {
    window.viewerInterface.setUsername();
}

function quickShoot(command) {
    window.viewerInterface.quickShoot(command);
}

function sendMessage() {
    window.viewerInterface.sendMessage();
}

// 啟動應用
window.addEventListener('load', () => {
    window.viewerInterface = new ViewerInterface();
});