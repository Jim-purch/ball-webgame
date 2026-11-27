# 🎱 台球大师 (Ball WebGame)

一款基于 **Next.js 16 + React 19 + TypeScript + Tailwind CSS 4 + HTML5 Canvas / Matter.js** 构建的现代网页台球游戏，支持 **8 球、9 球与斯诺克** 三大玩法，提供 **本地双人、AI 对战** 与 **Supabase 实时在线联机**。

> **Zero-Config Demo Ready**：无需配置任何数据库或环境变量，即可直接运行并部署到 Vercel 畅玩「本地双人」与「AI 对战」；按需配置 Supabase 后自动启用「在线联机」房间对战。

---

## ✨ 功能特性 (Features)

### 🎱 三大台球玩法与多套规则预设
- **8 球 (8-Ball)**：支持 `WPA Standard (Pro)`、`APA (League)`、`Chinese 8-Ball (Heyball)`、`Pub / Bar Rules` 规则变体，包含开球判罚、自由球（全桌 / 开球线后 Kitchen）、目标球组自动分配与黑 8 胜负判定。
- **9 球 (9-Ball)**：支持 `WPA Standard` 与 `Casual 9-Ball`，按最小号球顺序击打，支持合法打进 9 号球获胜与犯规复位。
- **斯诺克 (Snooker)**：按比例还原 12ft × 6ft 球台尺寸与 D 区，支持 `Standard Snooker` / `Casual Snooker`、红球与彩球交替计分、彩球回置与清台（Clearance）流程。

### 🎮 三种对战模式
- **👥 本地双人 (Local 2-Player)**：与好友在同一台设备上轮流击球。
- **🤖 AI 对战 (AI Battle)**：内置目标球筛选与击球角度/力度计算，支持 AI 自动摆自由球与策略出杆。
- **🌐 在线联机 (Online Multiplayer)**：基于 **Supabase Postgres + Realtime** 与 `/api/room/[id]` 接口实现 6 位房间码创建、加入与状态同步；未配置 Supabase 环境变量时自动优雅降级，并引导玩家一键畅玩本地/AI 模式。

### 📐 拟真物理与视觉辅助
- 自定义 2D 台球碰撞物理引擎：支持库边反弹、袋口弧角（Pocket Jaws）、滚动摩擦、高杆/低杆（跟球/缩球）、左右加塞（English / Squirt 偏移与走位）。
- 实时瞄准线、幽灵球（Ghost Ball）撞击预览、目标球出射方向箭头以及合法/犯规目标球高亮提示。

---

## 🕹️ 操作说明 (Controls & Shortcuts)

| 操作 | 说明 |
| --- | --- |
| **移动鼠标** | 围绕母球旋转球杆并实时预览瞄准线与目标球走向 |
| **鼠标左键点击 / 拖拽** | 若已通过力度条或滚轮预设力度，左键直接击球；否则按住拖拽拉杆蓄力，松开击球 |
| **鼠标滚轮 / 底部力度条** | 滚轮微调击球力度（每次 ±5%），或直接点击/拖动力度条精确设定 |
| **击球点面板 / 方向键 `↑ ↓ ← →`** | 调节母球击球点：高杆（跟球）、低杆（缩球）、左塞、右塞及 9 宫格快捷预设 |
| **鼠标右键** | 蓄力拖拽过程中取消本次击球 |
| **自由球放置 (Ball-in-Hand)** | 犯规或斯诺克开局时，移动鼠标在合法区域（全桌 / Kitchen / D 区）预览并左键放置母球 |
| **`ESC` 键** | 打开游戏菜单（继续游戏 / 重新开始 / 退出） |

---

## 🚀 本地运行 (Getting Started)

### 1. 克隆并安装依赖

```bash
git clone https://github.com/Jim-purch/ball-webgame.git
cd ball-webgame
npm install
```

### 2. 启动开发服务器（无需配置环境变量即可玩本地/AI 模式）

```bash
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000) 即可开始游戏。

---

## 🌐 配置 Supabase 启用在线联机（可选）

如果希望开启「在线联机」房间对战功能，只需完成以下 3 步：

1. 在 [Supabase](https://supabase.com) 创建一个免费项目。
2. 打开 Supabase 控制台的 **SQL Editor**，复制并执行 [`supabase/schema.sql`](./supabase/schema.sql) 创建 `game_rooms` 表、索引以及 Realtime 发布配置。
3. 复制 `.env.example` 为 `.env.local`，并填入你的 Supabase 凭据（位于 **Project Settings → API**）：

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

重启开发服务器后，首页与 `/lobby` 将自动解锁在线创建/加入房间功能。

---

## ☁️ 部署到 Vercel (Deployment)

本项目完全兼容 **Vercel** 一键部署：

1. 将仓库导入 [Vercel](https://vercel.com/new)。
2. 框架自动识别为 **Next.js**，直接点击 **Deploy** 即可完成部署（即使不填写任何环境变量也能 100% 正常构建并运行本地双人 & AI 对战）。
3. 如需在线联机，在 Vercel 项目的 **Settings → Environment Variables** 中添加 `NEXT_PUBLIC_SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_ANON_KEY` 后重新部署即可。

---

## 📁 项目结构 (Project Structure)

```text
ball-webgame/
├── src/
│   ├── app/
│   │   ├── api/room/[id]/route.ts   # 在线房间状态查询 API
│   │   ├── game/page.tsx            # 游戏主界面（本地 / AI / 在线同步）
│   │   ├── lobby/page.tsx           # 在线联机大厅（创建 / 加入 / 优雅降级）
│   │   └── page.tsx                 # 首页玩法与模式选择
│   ├── components/                  # 球桌 Canvas、力度条、加塞控制器、计分板、规则选择器等
│   ├── hooks/useGame.ts             # 游戏主循环、8球/9球/斯诺克规则与 AI 调度
│   └── lib/
│       ├── physics.ts               # 球桌尺寸、碰撞、袋口与旋转物理
│       ├── rules.ts                 # 多种赛制规则预设
│       ├── ai.ts                    # AI 击球决策
│       ├── supabase.ts              # Supabase 客户端与 isSupabaseConfigured 守卫
│       └── multiplayer.ts           # 房间 CRUD 与 Realtime 订阅封装
├── supabase/schema.sql              # Supabase 数据库表与 Realtime 初始化脚本
├── .env.example                     # 环境变量示例
└── LICENSE                          # MIT License
```

---

## 📄 开源协议 (License)

本项目基于 [MIT License](./LICENSE) 开源。
