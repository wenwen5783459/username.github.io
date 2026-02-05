# 🌐 部署到網路的方法

## 方法一：GitHub Pages (推薦，免費)

### 步驟：
1. 在 GitHub 創建新的 repository
2. 上傳所有文件到 repository
3. 在 repository 設定中啟用 GitHub Pages
4. 選擇 main branch 作為來源
5. 等待幾分鐘後，你的網站就會在 `https://你的用戶名.github.io/repository名稱` 上線

### 觀眾訪問：
- 遊戲頁面：`https://你的用戶名.github.io/repository名稱/cloud-game.html`
- 觀眾頁面：`https://你的用戶名.github.io/repository名稱/cloud-viewer.html`

## 方法二：Netlify (免費)

### 步驟：
1. 訪問 [netlify.com](https://netlify.com)
2. 註冊帳號
3. 拖拽整個文件夾到 Netlify
4. 等待部署完成
5. 獲得免費的 `.netlify.app` 網址

## 方法三：Vercel (免費)

### 步驟：
1. 訪問 [vercel.com](https://vercel.com)
2. 註冊帳號
3. 連接 GitHub repository 或直接上傳文件
4. 自動部署並獲得網址

## 方法四：Firebase Hosting (免費)

### 步驟：
1. 安裝 Firebase CLI: `npm install -g firebase-tools`
2. 登入：`firebase login`
3. 初始化：`firebase init hosting`
4. 部署：`firebase deploy`

## 本地測試

如果你有 Python：
```bash
# Python 3
python -m http.server 8000

# Python 2
python -m SimpleHTTPServer 8000
```

如果你有 Node.js：
```bash
npx serve .
```

然後訪問 `http://localhost:8000/cloud-viewer.html`

## 使用說明

### 主播端：
1. 在 OBS 中添加瀏覽器來源
2. URL 設為：`https://你的網址/cloud-game.html`
3. 寬度：800，高度：600

### 觀眾端：
1. 分享觀眾頁面連結：`https://你的網址/cloud-viewer.html`
2. 觀眾在手機或電腦上打開連結
3. 輸入暱稱開始互動

## 自定義域名

大部分免費服務都支援自定義域名：
- GitHub Pages: 在 repository 設定中添加 custom domain
- Netlify: 在 domain settings 中添加
- Vercel: 在 project settings 中添加

## 注意事項

1. **HTTPS**: 現代瀏覽器需要 HTTPS 才能使用某些功能
2. **跨域**: 如果遇到跨域問題，確保所有文件都在同一個域名下
3. **緩存**: 更新文件後可能需要清除瀏覽器緩存
4. **手機支援**: 確保在手機上測試所有功能

## 故障排除

### 常見問題：
1. **頁面無法載入**: 檢查文件路徑是否正確
2. **功能不工作**: 檢查瀏覽器控制台的錯誤訊息
3. **手機顯示異常**: 確保使用現代瀏覽器 (Chrome, Safari, Firefox)
4. **數據不同步**: 確保所有頁面都在同一個域名下

### 測試清單：
- [ ] 遊戲頁面可以正常載入
- [ ] 觀眾頁面可以正常載入
- [ ] 可以輸入暱稱並加入遊戲
- [ ] 點擊按鈕可以發射球
- [ ] 聊天功能正常工作
- [ ] 手機上操作正常
- [ ] OBS 中顯示正常

## 進階配置

### 啟用 Firebase (可選)：
1. 在 [Firebase Console](https://console.firebase.google.com/) 創建項目
2. 啟用 Realtime Database
3. 複製配置到 `firebase-config.js`
4. 將 `USE_FIREBASE` 設為 `true`

### 自定義樣式：
- 修改 CSS 變數來改變顏色主題
- 調整按鈕大小和佈局
- 添加自定義背景圖片

### 添加新功能：
- 更多射擊模式
- 音效支援
- 排行榜系統
- 成就系統