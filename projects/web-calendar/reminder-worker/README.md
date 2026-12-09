# TreeCal Cloud Reminder Worker (Cloudflare Workers, 0 元免費方案)

每分鐘自動掃描 Firebase Firestore 行程提醒並透過 FCM v1 推播到電腦與 iPhone PWA。

## 一次部署指令（30 秒完成）

```bash
cd reminder-worker

# 1. 登入 Cloudflare（或設定環境變數 CLOUDFLARE_API_TOKEN）
npx wrangler login

# 2. 將本機的 Firebase Service Account JSON 設為 Cloudflare 加密密鑰（絕不進 Git）
npx wrangler secret put FIREBASE_SERVICE_ACCOUNT < /home/ming/.config/treecal-service-account.json

# 3. 部署上線（自動啟用每分鐘 Cron Trigger）
npx wrangler deploy
```
