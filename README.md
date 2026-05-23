# Tick Tick Duck Pro - Vercel 專用版

## 本機測試

```bash
npm install
npm run dev
npm run build
```

## Vercel 部署

1. 將整個專案上載到 GitHub。
2. 到 Vercel 新增 Project，選擇該 GitHub repository。
3. Framework Preset 選 `Vite`。
4. Build Command 使用 `npm run build`。
5. Output Directory 使用 `dist`。
6. Node.js Version 選 `20.x`。
7. 按 Deploy。

## 注意

此版本是 Vercel 專用版，`vite.config.js` 沒有 `base: './'`，避免 GitHub Pages path 設定影響 Vercel。

資料全部儲存在瀏覽器 LocalStorage，不會上傳到伺服器。
