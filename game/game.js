class OBSInteractiveGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.score = 0;
        this.viewerShots = 0;
        this.scoreElement = document.getElementById('score');
        this.viewerShotsElement = document.getElementById('viewerShots');
        this.connectionStatus = document.getElementById('connectionStatus');
        
        // WebSocket 連接 (可選)
        this.ws = null;
        this.isConnected = false;
        
        // 遊戲物件
        this.balls = [];
        this.particles = [];
        this.streamer = {
            x: 400,
            y: 300,
            width: 60,
            height: 80,
            vx: 0,
            vy: 0,
            color: '#ff6b6b',
            isHit: false,
            hitTime: 0,
            health: 100,
            maxHealth: 100
        };
        
        // 發射器
        this.launcher = {
            x: 50,
            y: 550,
            width: 40,
            height: 30,
            angle: -45
        };
        
        // 聊天指令佇列
        this.commandQueue = [];
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.setupWebSocket();
        this.setupKeyboardFallback();
        this.gameLoop();
        
        // 模擬觀眾指令 (測試用)
        this.simulateViewerCommands();
    }
    
    bindEvents() {
        // 鍵盤控制 (測試用)
        document.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            switch(key) {
                case 'a': this.shootBall('normal'); break;
                case 's': this.shootBall('power'); break;
                case 'd': this.shootBall('multi'); break;
                case 'f': this.shootBall('rainbow'); break;
            }
        });
        
        this.canvas.tabIndex = 1;
        this.canvas.focus();
    }
    
    setupWebSocket() {
        // 嘗試連接到 WebSocket 服務器
        try {
            this.ws = new WebSocket('ws://localhost:8080');
            
            this.ws.onopen = () => {
                this.isConnected = true;
                this.connectionStatus.textContent = '已連接服務器';
                this.connectionStatus.className = 'connected';
                console.log('WebSocket 連接成功');
                
                // 標記為遊戲客戶端
                this.ws.send(JSON.stringify({
                    type: 'game_client'
                }));
            };
            
            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    if (data.type === 'chat' && data.message.startsWith('!')) {
                        this.processCommand(data.message, data.username);
                    }
                } catch (error) {
                    console.error('處理 WebSocket 消息錯誤:', error);
                }
            };
            
            this.ws.onclose = () => {
                this.isConnected = false;
                this.connectionStatus.textContent = '本地模式';
                this.connectionStatus.className = 'connected';
                console.log('WebSocket 連接關閉，切換到本地模式');
                this.setupLocalMode();
            };
            
            this.ws.onerror = (error) => {
                console.error('WebSocket 錯誤:', error);
                this.setupLocalMode();
            };
            
        } catch (error) {
            console.log('WebSocket 連接失敗，使用本地模式');
            this.setupLocalMode();
        }
        
        // 3秒後如果還沒連接成功，切換到本地模式
        setTimeout(() => {
            if (!this.isConnected) {
                this.setupLocalMode();
            }
        }, 3000);
    }
    
    setupLocalMode() {
        this.isConnected = true;
        this.connectionStatus.textContent = '本地模式';
        this.connectionStatus.className = 'connected';
        
        // 監聽localStorage變化來接收觀眾指令
        window.addEventListener('storage', (e) => {
            if (e.key === 'gameMessages') {
                this.handleLocalMessages();
            }
        });
        
        // 定期檢查新消息
        setInterval(() => {
            this.handleLocalMessages();
        }, 500);
        
        this.lastMessageCount = 0;
    }
    
    handleLocalMessages() {
        const messages = JSON.parse(localStorage.getItem('gameMessages') || '[]');
        
        // 處理新消息
        if (messages.length > this.lastMessageCount) {
            const newMessages = messages.slice(this.lastMessageCount);
            newMessages.forEach(msg => {
                if (msg.message.startsWith('!')) {
                    this.processCommand(msg.message, msg.username);
                }
            });
            this.lastMessageCount = messages.length;
        }
    }
    
    // 發送分數更新到服務器或本地存儲
    sendScoreUpdate() {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({
                type: 'score_update',
                score: this.score
            }));
        } else {
            // 本地模式：更新localStorage
            const stats = JSON.parse(localStorage.getItem('gameStats') || '{}');
            stats.totalScore = this.score;
            localStorage.setItem('gameStats', JSON.stringify(stats));
        }
    }
    
    simulateConnection() {
        setTimeout(() => {
            this.isConnected = true;
            this.connectionStatus.textContent = '模擬連接';
            this.connectionStatus.className = 'connected';
        }, 1000);
    }
    
    setupKeyboardFallback() {
        // 為測試提供鍵盤快捷鍵
        document.addEventListener('keydown', (e) => {
            if (e.key >= '1' && e.key <= '4') {
                const commands = ['!shoot', '!power', '!multi', '!rainbow'];
                this.processCommand(commands[parseInt(e.key) - 1], `測試觀眾${e.key}`);
            }
        });
    }
    
    simulateViewerCommands() {
        // 模擬觀眾指令 (用於演示)
        const commands = ['!shoot', '!power', '!multi', '!rainbow'];
        const viewers = ['觀眾A', '觀眾B', '觀眾C', '觀眾D', '觀眾E'];
        
        setInterval(() => {
            if (Math.random() < 0.3) { // 30% 機率
                const command = commands[Math.floor(Math.random() * commands.length)];
                const viewer = viewers[Math.floor(Math.random() * viewers.length)];
                this.processCommand(command, viewer);
            }
        }, 2000);
    }
    
    processCommand(command, username) {
        this.commandQueue.push({ command, username, timestamp: Date.now() });
        this.viewerShots++;
        this.viewerShotsElement.textContent = this.viewerShots;
        
        // 顯示指令通知
        this.showCommandNotification(command, username);
        
        switch(command.toLowerCase()) {
            case '!shoot':
                this.shootBall('normal', username);
                break;
            case '!power':
                this.shootBall('power', username);
                break;
            case '!multi':
                this.shootBall('multi', username);
                break;
            case '!rainbow':
                this.shootBall('rainbow', username);
                break;
        }
    }
    
    showCommandNotification(command, username) {
        // 創建浮動通知
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: absolute;
            top: 100px;
            right: 10px;
            background: rgba(76, 175, 80, 0.9);
            color: white;
            padding: 8px 12px;
            border-radius: 20px;
            font-size: 12px;
            z-index: 1000;
            animation: slideIn 0.3s ease-out;
        `;
        notification.textContent = `${username}: ${command}`;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease-in';
            setTimeout(() => notification.remove(), 300);
        }, 2000);
    }
    
    shootBall(type = 'normal', username = '') {
        const baseAngle = this.launcher.angle;
        const baseSpeed = 12;
        
        switch(type) {
            case 'normal':
                this.createBall(baseAngle, baseSpeed, '#4ecdc4', username);
                break;
                
            case 'power':
                this.createBall(baseAngle, baseSpeed * 1.5, '#e74c3c', username, 1.5);
                break;
                
            case 'multi':
                for (let i = -1; i <= 1; i++) {
                    this.createBall(baseAngle + i * 15, baseSpeed, '#9b59b6', username);
                }
                break;
                
            case 'rainbow':
                const colors = ['#ff0000', '#ff8000', '#ffff00', '#00ff00', '#0080ff', '#8000ff'];
                colors.forEach((color, index) => {
                    setTimeout(() => {
                        this.createBall(baseAngle + (index - 2.5) * 5, baseSpeed, color, username);
                    }, index * 100);
                });
                break;
        }
    }
    
    createBall(angle, speed, color, username, size = 1) {
        const ball = {
            x: this.launcher.x + this.launcher.width,
            y: this.launcher.y + this.launcher.height / 2,
            radius: 8 * size,
            vx: Math.cos(angle * Math.PI / 180) * speed,
            vy: Math.sin(angle * Math.PI / 180) * speed,
            color: color,
            trail: [],
            username: username,
            power: size
        };
        
        this.balls.push(ball);
    }
    
    update() {
        // 更新球的位置
        this.balls.forEach((ball, index) => {
            ball.trail.push({x: ball.x, y: ball.y});
            if (ball.trail.length > 15) {
                ball.trail.shift();
            }
            
            ball.x += ball.vx;
            ball.y += ball.vy;
            ball.vy += 0.3; // 重力
            
            // 邊界碰撞
            if (ball.x + ball.radius > this.canvas.width || ball.x - ball.radius < 0) {
                ball.vx *= -0.8;
            }
            if (ball.y + ball.radius > this.canvas.height) {
                ball.vy *= -0.7;
                ball.y = this.canvas.height - ball.radius;
            }
            
            // 檢查與主播的碰撞
            if (this.checkCollision(ball, this.streamer)) {
                this.hitStreamer(ball);
                this.balls.splice(index, 1);
            }
            
            // 移除超出邊界的球
            if (ball.x < -50 || ball.x > this.canvas.width + 50 || ball.y > this.canvas.height + 50) {
                this.balls.splice(index, 1);
            }
        });
        
        // 更新粒子
        this.particles.forEach((particle, index) => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.vy += 0.2;
            particle.life--;
            
            if (particle.life <= 0) {
                this.particles.splice(index, 1);
            }
        });
        
        // 更新主播位置
        this.updateStreamer();
    }
    
    checkCollision(ball, streamer) {
        const dx = ball.x - (streamer.x + streamer.width / 2);
        const dy = ball.y - (streamer.y + streamer.height / 2);
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        return distance < ball.radius + Math.min(streamer.width, streamer.height) / 2;
    }
    
    hitStreamer(ball) {
        const force = ball.power || 1;
        this.streamer.vx = ball.vx * 0.5 * force;
        this.streamer.vy = ball.vy * 0.5 * force;
        this.streamer.isHit = true;
        this.streamer.hitTime = Date.now();
        
        this.score += Math.floor(10 * force);
        this.scoreElement.textContent = this.score;
        
        // 發送分數更新到服務器
        this.sendScoreUpdate();
        
        // 創建粒子效果
        this.createParticles(ball.x, ball.y, ball.color);
        
        // 顯示擊中效果
        if (ball.username) {
            this.showHitEffect(ball.username, Math.floor(10 * force));
        }
    }
    
    createParticles(x, y, color) {
        for (let i = 0; i < 10; i++) {
            this.particles.push({
                x: x,
                y: y,
                vx: (Math.random() - 0.5) * 10,
                vy: (Math.random() - 0.5) * 10,
                color: color,
                life: 30
            });
        }
    }
    
    showHitEffect(username, points) {
        const effect = document.createElement('div');
        effect.style.cssText = `
            position: absolute;
            top: 200px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(255, 215, 0, 0.9);
            color: #333;
            padding: 10px 20px;
            border-radius: 25px;
            font-size: 16px;
            font-weight: bold;
            z-index: 1000;
            animation: bounceIn 0.5s ease-out;
        `;
        effect.textContent = `${username} +${points}分!`;
        
        document.body.appendChild(effect);
        
        setTimeout(() => {
            effect.style.animation = 'fadeOut 0.5s ease-in';
            setTimeout(() => effect.remove(), 500);
        }, 1500);
    }
    
    updateStreamer() {
        // 物理運動
        this.streamer.x += this.streamer.vx;
        this.streamer.y += this.streamer.vy;
        
        // 摩擦力
        this.streamer.vx *= 0.95;
        this.streamer.vy *= 0.95;
        
        // 重力
        this.streamer.vy += 0.5;
        
        // 邊界限制
        if (this.streamer.x < 0) {
            this.streamer.x = 0;
            this.streamer.vx *= -0.5;
        }
        if (this.streamer.x + this.streamer.width > this.canvas.width) {
            this.streamer.x = this.canvas.width - this.streamer.width;
            this.streamer.vx *= -0.5;
        }
        if (this.streamer.y + this.streamer.height > this.canvas.height) {
            this.streamer.y = this.canvas.height - this.streamer.height;
            this.streamer.vy *= -0.7;
        }
        
        // 重置被擊中狀態
        if (this.streamer.isHit && Date.now() - this.streamer.hitTime > 200) {
            this.streamer.isHit = false;
        }
    }
    
    draw() {
        // 清空畫布 (透明背景)
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 繪製半透明背景網格
        this.drawBackground();
        
        // 繪製發射器
        this.drawLauncher();
        
        // 繪製粒子
        this.particles.forEach(particle => this.drawParticle(particle));
        
        // 繪製球
        this.balls.forEach(ball => this.drawBall(ball));
        
        // 繪製主播
        this.drawStreamer();
    }
    
    drawBackground() {
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        this.ctx.lineWidth = 1;
        
        for (let i = 0; i < this.canvas.width; i += 50) {
            this.ctx.beginPath();
            this.ctx.moveTo(i, 0);
            this.ctx.lineTo(i, this.canvas.height);
            this.ctx.stroke();
        }
        
        for (let i = 0; i < this.canvas.height; i += 50) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, i);
            this.ctx.lineTo(this.canvas.width, i);
            this.ctx.stroke();
        }
    }
    
    drawLauncher() {
        this.ctx.save();
        this.ctx.translate(this.launcher.x + this.launcher.width/2, this.launcher.y + this.launcher.height/2);
        this.ctx.rotate(this.launcher.angle * Math.PI / 180);
        
        this.ctx.fillStyle = '#2c3e50';
        this.ctx.fillRect(-this.launcher.width/2, -this.launcher.height/2, this.launcher.width, this.launcher.height);
        
        this.ctx.restore();
        
        this.ctx.fillStyle = '#34495e';
        this.ctx.fillRect(this.launcher.x - 10, this.launcher.y + this.launcher.height, this.launcher.width + 20, 10);
    }
    
    drawParticle(particle) {
        const alpha = particle.life / 30;
        this.ctx.fillStyle = particle.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
        this.ctx.beginPath();
        this.ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
        this.ctx.fill();
    }
    
    drawBall(ball) {
        // 繪製軌跡
        if (ball.trail.length > 1) {
            this.ctx.strokeStyle = ball.color + '60';
            this.ctx.lineWidth = ball.radius / 2;
            this.ctx.beginPath();
            this.ctx.moveTo(ball.trail[0].x, ball.trail[0].y);
            for (let i = 1; i < ball.trail.length; i++) {
                this.ctx.lineTo(ball.trail[i].x, ball.trail[i].y);
            }
            this.ctx.stroke();
        }
        
        // 繪製球
        this.ctx.fillStyle = ball.color;
        this.ctx.beginPath();
        this.ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        this.ctx.fill();
        
        // 光澤效果
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        this.ctx.beginPath();
        this.ctx.arc(ball.x - ball.radius/3, ball.y - ball.radius/3, ball.radius/3, 0, Math.PI * 2);
        this.ctx.fill();
        
        // 顯示發射者名稱
        if (ball.username) {
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
            this.ctx.font = '10px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(ball.username, ball.x, ball.y - ball.radius - 5);
        }
    }
    
    drawStreamer() {
        const streamer = this.streamer;
        
        // 主播身體
        if (streamer.isHit && Math.floor(Date.now() / 100) % 2) {
            this.ctx.fillStyle = '#ffeb3b';
        } else {
            this.ctx.fillStyle = streamer.color;
        }
        
        this.ctx.fillRect(streamer.x, streamer.y + 20, streamer.width, streamer.height - 20);
        
        // 頭部
        this.ctx.fillStyle = '#fdbcb4';
        this.ctx.beginPath();
        this.ctx.arc(streamer.x + streamer.width/2, streamer.y + 15, 15, 0, Math.PI * 2);
        this.ctx.fill();
        
        // 眼睛
        this.ctx.fillStyle = '#000';
        this.ctx.beginPath();
        this.ctx.arc(streamer.x + streamer.width/2 - 5, streamer.y + 12, 2, 0, Math.PI * 2);
        this.ctx.arc(streamer.x + streamer.width/2 + 5, streamer.y + 12, 2, 0, Math.PI * 2);
        this.ctx.fill();
        
        // 嘴巴
        this.ctx.strokeStyle = '#000';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        if (streamer.isHit) {
            this.ctx.arc(streamer.x + streamer.width/2, streamer.y + 18, 4, 0, Math.PI);
        } else {
            this.ctx.arc(streamer.x + streamer.width/2, streamer.y + 18, 2, 0, Math.PI);
        }
        this.ctx.stroke();
        
        // 手臂
        this.ctx.fillStyle = '#fdbcb4';
        this.ctx.fillRect(streamer.x - 10, streamer.y + 30, 10, 30);
        this.ctx.fillRect(streamer.x + streamer.width, streamer.y + 30, 10, 30);
        
        // 主播名稱
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
        this.ctx.lineWidth = 3;
        this.ctx.strokeText('主播', streamer.x + streamer.width/2, streamer.y - 5);
        this.ctx.fillText('主播', streamer.x + streamer.width/2, streamer.y - 5);
    }
    
    gameLoop() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.gameLoop());
    }
}

// 啟動遊戲
window.addEventListener('load', () => {
    new OBSInteractiveGame();
    
    // 添加 CSS 動畫
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        
        @keyframes slideOut {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(100%); opacity: 0; }
        }
        
        @keyframes bounceIn {
            0% { transform: translateX(-50%) scale(0); }
            50% { transform: translateX(-50%) scale(1.2); }
            100% { transform: translateX(-50%) scale(1); }
        }
        
        @keyframes fadeOut {
            from { opacity: 1; }
            to { opacity: 0; }
        }
    `;
    document.head.appendChild(style);
});