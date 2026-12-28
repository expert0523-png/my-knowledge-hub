import { addDays, setHours, setMinutes } from 'date-fns';
import type {
  AiSkill,
  CalendarEvent,
  CalendarMemo,
  PersonalSkill,
  PromptTemplate,
  SharedCalendar,
} from '../types/hub';

export function createDemoCalendars(): SharedCalendar[] {
  const now = Date.now();
  return [
    {
      id: 'cal-work',
      name: '工作排程',
      color: '#10b981',
      inviteCode: 'WORK2026DEMO',
      createdBy: 'demo-owner',
      memberIds: ['demo-owner'],
      createdAt: now - 86400_000 * 30,
    },
    {
      id: 'cal-family',
      name: '家庭共享',
      color: '#f43f5e',
      inviteCode: 'FAM2026DEMO1',
      createdBy: 'demo-owner',
      memberIds: ['demo-owner'],
      createdAt: now - 86400_000 * 25,
    },
    {
      id: 'cal-health',
      name: '個人健康與運動',
      color: '#06b6d4',
      inviteCode: 'HLTH2026DEMO',
      createdBy: 'demo-owner',
      memberIds: ['demo-owner'],
      createdAt: now - 86400_000 * 20,
    },
    {
      id: 'cal-study',
      name: '學習與專案',
      color: '#f59e0b',
      inviteCode: 'STDY2026DEMO',
      createdBy: 'demo-owner',
      memberIds: ['demo-owner'],
      createdAt: now - 86400_000 * 10,
    },
  ];
}

function isoAt(base: Date, dayOffset: number, hour: number, minute: number): string {
  const d = setMinutes(setHours(addDays(base, dayOffset), hour), minute);
  return d.toISOString();
}

export function createDemoEvents(today = new Date()): CalendarEvent[] {
  const now = Date.now();
  return [
    {
      id: 'ev-1',
      calendarId: 'cal-work',
      title: 'MingHub 架構與資料層檢視',
      description: '確認 treecal-ming-2026 雙層 firestore.rules 與 Garmin 排程切換清單',
      location: '線上會議室',
      startAt: isoAt(today, 0, 10, 0),
      endAt: isoAt(today, 0, 11, 30),
      allDay: false,
      createdBy: 'demo-owner',
      createdByName: 'Ming',
      createdAt: now - 3600_000,
      updatedAt: now - 3600_000,
    },
    {
      id: 'ev-2',
      calendarId: 'cal-health',
      title: '河濱復跑 5K 輕鬆配速',
      description: '維持心率區間 Zone 2，跑完伸展 10 分鐘',
      location: '河濱公園自行車道',
      startAt: isoAt(today, 0, 18, 0),
      endAt: isoAt(today, 0, 19, 0),
      allDay: false,
      createdBy: 'demo-owner',
      createdByName: 'Ming',
      createdAt: now - 3600_000,
      updatedAt: now - 3600_000,
    },
    {
      id: 'ev-3',
      calendarId: 'cal-family',
      title: '週末家庭聚餐',
      description: '提前預約訂位，確認停車位',
      location: '台北信義區',
      startAt: isoAt(today, 2, 18, 30),
      endAt: isoAt(today, 2, 20, 30),
      allDay: false,
      createdBy: 'demo-owner',
      createdByName: 'Ming',
      createdAt: now - 7200_000,
      updatedAt: now - 7200_000,
    },
    {
      id: 'ev-4',
      calendarId: 'cal-study',
      title: '整理本機 Antigravity Skills 清單',
      description: '執行 npm run sync-skills 匯入最新技能描述與常用指令模板',
      location: '書房',
      startAt: isoAt(today, 1, 20, 30),
      endAt: isoAt(today, 1, 21, 30),
      allDay: false,
      createdBy: 'demo-owner',
      createdByName: 'Ming',
      createdAt: now - 7200_000,
      updatedAt: now - 7200_000,
    },
    {
      id: 'ev-5',
      calendarId: 'cal-work',
      title: 'Q1 專案里程碑同步',
      description: '追蹤進度與風險項目',
      location: '會議室 A',
      startAt: isoAt(today, 4, 14, 0),
      endAt: isoAt(today, 4, 15, 30),
      allDay: false,
      createdBy: 'demo-owner',
      createdByName: 'Ming',
      createdAt: now - 7200_000,
      updatedAt: now - 7200_000,
    },
    {
      id: 'ev-6',
      calendarId: 'cal-health',
      title: 'Garmin 生理週報檢視與血壓紀錄',
      description: '檢查 7 日睡眠深層比例、靜息心率與 HRV 趨勢',
      location: '居家',
      startAt: isoAt(today, -2, 21, 0),
      endAt: isoAt(today, -2, 21, 30),
      allDay: false,
      createdBy: 'demo-owner',
      createdByName: 'Ming',
      createdAt: now - 86400_000 * 3,
      updatedAt: now - 86400_000 * 3,
    },
  ];
}

export function createDemoMemos(): CalendarMemo[] {
  const now = Date.now();
  return [
    {
      id: 'memo-1',
      calendarId: 'cal-work',
      title: '確認 Firebase Preview Channel 網址並於 iPhone 16 Pro 實測',
      notes: '檢查 safe-top 與 100dvh 底部導覽列間距',
      checked: false,
      createdBy: 'demo-owner',
      createdByName: 'Ming',
      createdAt: now - 7200_000,
    },
    {
      id: 'memo-2',
      calendarId: 'cal-health',
      title: '切換 VitalPulse GitHub Actions 金鑰至 treecal-ming-2026',
      notes: '切換後手動觸發一次 days=90 補抓歷史數據',
      checked: false,
      createdBy: 'demo-owner',
      createdByName: 'Ming',
      createdAt: now - 3600_000,
    },
    {
      id: 'memo-3',
      calendarId: 'cal-family',
      title: '購買下週家庭露營物資',
      notes: '咖啡豆、防風外套、行動電源',
      checked: true,
      createdBy: 'demo-owner',
      createdByName: 'Ming',
      createdAt: now - 86400_000,
    },
  ];
}

export function createDemoAiSkills(): AiSkill[] {
  const now = Date.now();
  return [
    {
      id: 'local-web-app-preferences',
      name: 'web-app-preferences',
      category: '工作流與偏好',
      source: '個人自訂',
      description: '個人 Web App 設計與工程標準：Stitch 雙風格預覽、Desktop / iPhone 16 Pro / iPad RWD、台灣在地化、單頁 A4 列印與 Firebase 遠端部署流程。',
      triggerHint: '開發或優化任何網頁／儀表板時自動套用',
      path: '/home/ming/.gemini/config/skills/web-app-preferences/SKILL.md',
      favorite: true,
      updatedAt: now,
    },
    {
      id: 'local-publish-knowledge-hub',
      name: 'publish-knowledge-hub',
      category: '工作流與偏好',
      source: '個人自訂',
      description: '將教學指南、研究報告、SOP 或乾淨專案原始碼同步發布至 GitHub 個人知識庫（my-knowledge-hub）。',
      triggerHint: '完成專案或筆記後同步發布至 my-knowledge-hub',
      path: '/home/ming/.gemini/config/skills/publish-knowledge-hub/SKILL.md',
      favorite: true,
      updatedAt: now,
    },
    {
      id: 'local-stitch-generate-design',
      name: 'stitch::generate-design',
      category: 'Stitch 設計與建置',
      source: '外掛 (stitch-design)',
      description: '使用 Stitch MCP 從文字或草圖生成新介面、微調既有畫面並產出多款視覺風格變體。',
      triggerHint: '新頁面視覺定案前，生成 2 款風格變體挑選',
      favorite: true,
      updatedAt: now,
    },
    {
      id: 'local-taste-design',
      name: 'taste-design',
      category: 'Stitch 設計與建置',
      source: '外掛 (stitch-utilities)',
      description: '產出高質感反套版 DESIGN.md 語意設計系統，嚴格控管字體、邊框、配色與反 AI 廉價感規範。',
      triggerHint: '建立或重整專案 DESIGN.md 設計憲法',
      favorite: false,
      updatedAt: now,
    },
    {
      id: 'local-site-md',
      name: 'site-md',
      category: 'Stitch 設計與建置',
      source: '外掛 (stitch-utilities)',
      description: '將訪談或需求摘要收斂為專案憲法 SITE.md（目標、視覺語彙、站點地圖與開發 Backlog）。',
      triggerHint: '/grill-me 結束後產出 SITE.md',
      favorite: false,
      updatedAt: now,
    },
    {
      id: 'local-react-vite-dashboard',
      name: 'react-vite-dashboard',
      category: 'Stitch 設計與建置',
      source: '外掛 (stitch-build)',
      description: '將 Stitch 設計轉換為 React + Vite 生產級儀表板與元件架構。',
      triggerHint: '視覺定案後進入 React + Vite 儀表板實作',
      favorite: false,
      updatedAt: now,
    },
  ];
}

export function createDemoPersonalSkills(): PersonalSkill[] {
  const now = Date.now();
  return [
    {
      id: 'ps-1',
      title: 'MingHub 個人中控台整合上線',
      category: 'Side Project',
      status: 'active',
      progress: 75,
      nextMilestone: '完成 Firebase Preview Channel 實機驗證並切換 Garmin 金鑰',
      notes: '收斂 TreeCal 與 VitalPulse 至單一入口，保留雙層權限隔離。',
      updatedAt: now,
    },
    {
      id: 'ps-2',
      title: '復跑 5K 有氧耐力與睡眠優化',
      category: '健康與運動',
      status: 'active',
      progress: 60,
      nextMilestone: '連續 4 週達成每週 3 次 Zone 2 慢跑與平均睡眠評分 >= 82',
      notes: '透過 Garmin 每日三次同步追蹤 HRV 與靜息心率恢復曲線。',
      updatedAt: now - 86400_000,
    },
    {
      id: 'ps-3',
      title: 'Antigravity 工作流與 Skill 自動化',
      category: 'AI 生產力',
      status: 'learning',
      progress: 45,
      nextMilestone: '建立常用斜線指令模板庫與本機 Skills 一鍵同步機制',
      notes: '善用 /grill-me、/plan 與 /learn 沉澱個人工程標準。',
      updatedAt: now - 86400_000 * 2,
    },
    {
      id: 'ps-4',
      title: 'TreeCal 台灣補班日與 A4 單頁列印',
      category: 'Side Project',
      status: 'completed',
      progress: 100,
      nextMilestone: '已上線穩定運行',
      notes: '已完成多人共享、邀請碼加密查詢與 FCM 免費推播。',
      updatedAt: now - 86400_000 * 12,
    },
  ];
}

export function createDemoPromptTemplates(): PromptTemplate[] {
  const now = Date.now();
  return [
    {
      id: 'tpl-1',
      title: '新功能需求深度訪談（/grill-me）',
      command: '/grill-me',
      skillNames: ['web-app-preferences', 'site-md'],
      goal: '釐清一個新網頁功能的完整需求、資料層與介面邊界',
      context: '部署於 Firebase 免費方案，需同時支援 Desktop、iPad 與 iPhone 16 Pro',
      constraints: '沿用現有設計系統，避免重複設定項與過度設計',
      expectedOutput: '透過 2-3 輪精準提問收斂規格，最後產出 SITE.md 與 DESIGN.md',
      usageCount: 12,
      updatedAt: now,
    },
    {
      id: 'tpl-2',
      title: '架構規劃與安全重構（/plan）',
      command: '/plan',
      skillNames: ['web-app-preferences'],
      goal: '在不動既有線上功能的前提下，規劃模組整合與權限規則升級',
      context: '既有專案位於 Firebase treecal-ming-2026',
      constraints: '維持 Demo Mode 可獨立測試、所有測試與 tsc 必須通過',
      expectedOutput: '分階段實作計畫與風險檢核清單，確認後再動工',
      usageCount: 8,
      updatedAt: now - 86400_000,
    },
    {
      id: 'tpl-3',
      title: '跨裝置實機驗證（/browser）',
      command: '/browser',
      skillNames: ['web-app-preferences'],
      goal: '驗證部署後的網頁在 1440px / 820px / 393px 是否零溢位與零錯誤',
      context: '檢查頂部工具列單行對齊、100dvh 底部導覽列與深淺色切換',
      constraints: '列出所有發現的 UI 或 console 問題並附上截圖',
      expectedOutput: '跨裝置驗收報告與修補建議',
      usageCount: 5,
      updatedAt: now - 86400_000 * 2,
    },
  ];
}
