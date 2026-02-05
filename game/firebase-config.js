// Firebase 配置文件
// 使用 Firebase Realtime Database 來實現即時通訊

const firebaseConfig = {
    // 這裡需要你的 Firebase 配置
    // 訪問 https://console.firebase.google.com/ 創建項目並獲取配置
    apiKey: "your-api-key",
    authDomain: "your-project.firebaseapp.com",
    databaseURL: "https://your-project-default-rtdb.firebaseio.com/",
    projectId: "your-project",
    storageBucket: "your-project.appspot.com",
    messagingSenderId: "123456789",
    appId: "your-app-id"
};

// 如果沒有 Firebase 配置，使用本地存儲模擬
const USE_FIREBASE = false; // 設為 true 來啟用 Firebase

class CloudGameServer {
    constructor() {
        this.useFirebase = USE_FIREBASE && typeof firebase !== 'undefined';
        this.gameData = {
            messages: [],
            stats: {
                totalScore: 0,
                totalShots: 0,
                onlineUsers: 0,
                totalMessages: 0
            },
            users: new Set()
        };
        
        this.init();
    }
    
    init() {
        if (this.useFirebase) {
            this.initFirebase();
        } else {
            this.initLocalMode();
        }
    }
    
    initFirebase() {
        try {
            firebase.initializeApp(firebaseConfig);
            this.database = firebase.database();
            this.setupFirebaseListeners();
            console.log('Firebase 初始化成功');
        } catch (error) {
            console.error('Firebase 初始化失敗:', error);
            this.initLocalMode();
        }
    }
    
    initLocalMode() {
        console.log('使用本地存儲模式');
        this.useFirebase = false;
        
        // 使用 BroadcastChannel API 來實現跨標籤頁通訊
        if (typeof BroadcastChannel !== 'undefined') {
            this.channel = new BroadcastChannel('game-channel');
            this.channel.onmessage = (event) => {
                this.handleMessage(event.data);
            };
        }
        
        // 定期同步本地存儲
        setInterval(() => {
            this.syncLocalStorage();
        }, 1000);
    }
    
    setupFirebaseListeners() {
        // 監聽消息
        this.database.ref('messages').on('child_added', (snapshot) => {
            const message = snapshot.val();
            this.handleMessage({ type: 'message', data: message });
        });
        
        // 監聽統計數據
        this.database.ref('stats').on('value', (snapshot) => {
            const stats = snapshot.val();
            if (stats) {
                this.handleMessage({ type: 'stats', data: stats });
            }
        });
        
        // 監聽在線用戶
        this.database.ref('users').on('value', (snapshot) => {
            const users = snapshot.val() || {};
            const userCount = Object.keys(users).length;
            this.handleMessage({ type: 'userCount', data: userCount });
        });
    }
    
    sendMessage(username, message) {
        const messageData = {
            username: username,
            message: message,
            timestamp: Date.now(),
            id: this.generateId()
        };
        
        if (this.useFirebase) {
            this.database.ref('messages').push(messageData);
        } else {
            this.sendLocalMessage({ type: 'message', data: messageData });
        }
    }
    
    updateStats(stats) {
        if (this.useFirebase) {
            this.database.ref('stats').update(stats);
        } else {
            this.sendLocalMessage({ type: 'stats', data: stats });
        }
    }
    
    addUser(username) {
        if (this.useFirebase) {
            const userRef = this.database.ref(`users/${username}`);
            userRef.set({
                joinTime: Date.now(),
                lastSeen: Date.now()
            });
            
            // 用戶離線時自動移除
            userRef.onDisconnect().remove();
        } else {
            this.gameData.users.add(username);
            this.sendLocalMessage({ 
                type: 'userCount', 
                data: this.gameData.users.size 
            });
        }
    }
    
    removeUser(username) {
        if (this.useFirebase) {
            this.database.ref(`users/${username}`).remove();
        } else {
            this.gameData.users.delete(username);
            this.sendLocalMessage({ 
                type: 'userCount', 
                data: this.gameData.users.size 
            });
        }
    }
    
    sendLocalMessage(data) {
        // 使用 BroadcastChannel
        if (this.channel) {
            this.channel.postMessage(data);
        }
        
        // 同時更新 localStorage
        this.updateLocalStorage(data);
        
        // 觸發 storage 事件
        window.dispatchEvent(new StorageEvent('storage', {
            key: 'gameData',
            newValue: JSON.stringify(data)
        }));
    }
    
    updateLocalStorage(data) {
        switch (data.type) {
            case 'message':
                const messages = JSON.parse(localStorage.getItem('gameMessages') || '[]');
                messages.push(data.data);
                if (messages.length > 100) {
                    messages.splice(0, messages.length - 100);
                }
                localStorage.setItem('gameMessages', JSON.stringify(messages));
                break;
                
            case 'stats':
                localStorage.setItem('gameStats', JSON.stringify(data.data));
                break;
                
            case 'userCount':
                const stats = JSON.parse(localStorage.getItem('gameStats') || '{}');
                stats.onlineUsers = data.data;
                localStorage.setItem('gameStats', JSON.stringify(stats));
                break;
        }
    }
    
    syncLocalStorage() {
        // 定期同步本地存儲數據
        const messages = JSON.parse(localStorage.getItem('gameMessages') || '[]');
        const stats = JSON.parse(localStorage.getItem('gameStats') || '{}');
        
        this.gameData.messages = messages;
        this.gameData.stats = stats;
    }
    
    handleMessage(data) {
        // 由子類實現
        if (this.onMessage) {
            this.onMessage(data);
        }
    }
    
    generateId() {
        return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
    }
}

// 全域實例
window.gameServer = new CloudGameServer();