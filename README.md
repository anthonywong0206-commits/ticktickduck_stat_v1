# Tick Tick Duck 活動出席紀錄系統（統計版）

## 本機測試
```bash
npm install
npm run dev
npm run build
```

## 部署
- Vercel：直接匯入 GitHub repo，Node 20.x。
- GitHub Pages：`npm run build` 後部署 `dist`，已設定 `base: './'`。

所有資料只儲存在瀏覽器 LocalStorage，不會上傳伺服器。
