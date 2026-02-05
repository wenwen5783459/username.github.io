class CloudViewerInterface {
    constructor() {
        this.username = '';
        this.isConnected = false;
        this.myShots = 0;
        this.cooldowns = {
            '!shoot': 0,
            '!power': 0,
            '!multi': 0,
            '!rainbow': 0
        };
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.startCooldownUpdater();
        this.setupGameServer();
        this.showShareUrl();
        
        // 檢查是否有保存的用戶名
        const savedUsername = localStorage.getItem('viewerUsername');
        if (savedUsername) {
            this.username = savedUsername;
            document.getElementById('usernameInput').style.display = 'none';
            this.joinGame();
        }
    }
    
    setupGameServer() {
        // 設置遊戲服務器消息處理
        if (window.gameServer) {
            window.gameServer.onMessage = (data) => {
                this.handleServerMessage(data);
            };
        }
        
        // 監聽本地存儲變化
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
        }, 2000);
        
        // 初始同步
        setTimeout(() => {
            this.syncMessages();
            this.syncStats();
            this.updateConnectionStatus('雲端模式', 'connected');
            this.isConnected = true;
        }, 1000);
    }
    
    showShareUrl() {
        const currentUrl = window.location.href;
        const shareSection = document.getElementById('shareSection');
        const shareUrl = document.getElementById('shareUrl');
        
        shareUrl.textContent = currentUrl;
        
        // 如果是本地文件，顯示提示
        if (currentUrl.startsWith('file://')) {
            shareUrl.textContent = '請將此頁面部署到網路服務器後分享連結';
        } else {
            shareSection.style.display = 'block';
        }
    }
    
    handleServerMessage(data) {
        switch (data.type) {
            case 'message':
                this.addChatMessage(data.data.username, data.data.message, data.data.username === this.username);
                break;
            case 'stats':
                this.updateGameStats(data.data);
                break;
            case 'userCount':
                document.getElementById('onlineUsers').textContent = data.data;
                break;
        }
    }
    
    syncMessages() {
        const messages = JSON.parse(localStorage.getItem('gameMessages') || '[]');
        const chatContainer = document.getElementById('chatMessages');
        
        // 只添加新消息
        const currentMessages = chatContainer.children.length - 1; // 減去系統消息
        const newMessages = messages.slice(currentMessages);
        
        newMessages.forEach(msg => {
            this.addChatMessage(msg.username, msg.message, msg.username === this.username, false);
        });
    }
    
    syncStats() {
        const stats = JSON.parse(localStorage.getItem('gameStats') || '{}');
        this.updateGameStats(stats);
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
        this.preventZoom();
    }
    
    preventZoom() {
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
        const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left - size / 2;
        const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top - size / 2;
        
        ripple.style.width = ripple.style.height = size + 'px';
        ripple.style.left = x + 'px';
        ripple.style.top = y + 'px';
        ripple.classList.add('ripple');
        
        button.appendChild(ripple);
        
        setTimeout(() => {
            ripple.remove();
        }, 600);
    }
    
    setUsername() {
        const input = document.getElementById('usernameField');
        const username = input.value.trim();
        
        if (username.length < 2) {
            this.showToast('暱稱至少需要2個字符');
            return;
        }
        
        if (username.length > 20) {
            this.showToast('暱稱不能超過20個字符');
            return;
        }
        
        // 檢查是否包含不當字符
        if (!/^[a-zA-Z0-9\u4e00-\u9fa5_-]+$/.test(username)) {
            this.showToast('暱稱只能包含中英文、數字、底線和連字符');
            return;
        }
        
        this.username = username;
        localStorage.setItem('viewerUsername', username);
        document.getElementById('usernameInput').style.display = 'none';
        
        this.joinGame();
        this.addSystemMessage(`歡迎 ${username}！你可以開始互動了`);
    }
    
    joinGame() {
        if (window.gameServer) {
            window.gameServer.addUser(this.username);
        }
        
        if (!this.isConnected) {
            this.isConnected = true;
            this.updateConnectionStatus('雲端模式', 'connected');
        }
    }
    
    quickShoot(command) {
        if (!this.username) {
            this.showToast('請先設置暱稱');
            return;
        }
        
        if (!this.isConnected) {
            this.showToast('請先設置暱稱');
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
        
        // 觸覺反饋 (如果支援)
        if (navigator.vibrate) {
            navigator.vibrate(50);
        }
    }
    
    sendMessage() {
        const input = document.getElementById('messageInput');
        const message = input.value.trim();
        
        if (!message) return;
        
        if (!this.username) {
            this.showToast('請先設置暱稱');
            return;
        }
        
        if (!this.isConnected) {
            this.showToast('請先設置暱稱');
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
        
        if (window.gameServer) {
            window.gameServer.sendMessage(this.username, message);
        }
        
        input.value = '';
        
        // 如果是指令，增加射擊計數
        if (message.startsWith('!')) {
            this.myShots++;
            document.getElementById('myShots').textContent = this.myShots;
            
            // 更新統計
            this.updateStats();
        }
    }
    
    sendCommand(command) {
        if (window.gameServer) {
            window.gameServer.sendMessage(this.username, command);
        }
        
        this.myShots++;
        document.getElementById('myShots').textContent = this.myShots;
        
        // 更新統計
        this.updateStats();
    }
    
    updateStats() {
        const stats = JSON.parse(localStorage.getItem('gameStats') || '{}');
        stats.totalShots = (stats.totalShots || 0) + 1;
        stats.totalMessages = (stats.totalMessages || 0) + 1;
        
        localStorage.setItem('gameStats', JSON.stringify(stats));
        
        if (window.gameServer) {
            window.gameServer.updateStats(stats);
        }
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
        statusElement.innerHTML = `<div class="status-indicator"></div>${status}`;
        statusElement.className = `status ${className}`;
    }
    
    updateGameStats(stats) {
        if (stats.totalScore !== undefined) {
            document.getElementById('totalScore').textContent = stats.totalScore;
        }
        if (stats.onlineUsers !== undefined) {
            document.getElementById('onlineUsers').textContent = stats.onlineUsers;
        }
        if (stats.totalMessages !== undefined) {
            document.getElementById('totalMessages').textContent = stats.totalMessages;
        }
    }
    
    showToast(message) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 2000);
    }
}

// 全域函數
function setUsername() {
    window.cloudViewer.setUsername();
}

function quickShoot(command) {
    window.cloudViewer.quickShoot(command);
}

function sendMessage() {
    window.cloudViewer.sendMessage();
}

function copyUrl() {
    const shareUrl = document.getElementById('shareUrl');
    const url = shareUrl.textContent;
    
    if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(() => {
            window.cloudViewer.showToast('連結已複製到剪貼板');
        });
    } else {
        // 備用方法
        const textArea = document.createElement('textarea');
        textArea.value = url;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        window.cloudViewer.showToast('連結已複製到剪貼板');
    }
}

// 啟動應用
window.addEventListener('load', () => {
    window.cloudViewer = new CloudViewerInterface();
});

// PWA 支援
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then((registration) => {
                console.log('SW registered: ', registration);
            })
            .catch((registrationError) => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}