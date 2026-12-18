# 後端

這份文件說明後端的組成、設定方式、部署路徑，以及**資料庫可以放哪裡**。

> **範圍**：反作弊只做 **T2**（伺服器頒發的短期憑證），不做 T1 對稱簽章、也不做 T3 伺服器端重放。

---

## 1. 現況

後端是**四個端點**，平台無關：預設跑在 Vercel Functions 上（資料庫是 **Postgres / MySQL / 本機 SQLite**），也可以跑在 EdgeOne Makers 的 `cloud-functions`（V8 邊緣執行時，用 **EdgeOne KV**，無 TCP、不能連 SQL）。

| Method | Path                | 用途                                                       |
| ------ | ------------------- | -------------------------------------------------------- |
| `POST` | `/api/run/start`    | 開一局：伺服器鑄一張短期憑證（T2 的關鍵）                                   |
| `POST` | `/api/score`        | 提交成績：驗憑證 → 驗時間 → 驗合理性 → 寫榜                                |
| `GET`  | `/api/leaderboard`  | 取榜（`?game=merge\|citybloxx` 預設 `merge`、`?category=score\|combo\|merges`、`?limit=N`，預設 100、上限 200、`?mode=all\|new\|traditional` 預設 `all`），附查詢者的自身名次   |
| `GET`  | `/api/health`       | 自我檢查：**真的問一次資料庫**，回方言名稱與玩家數                                |

**資料庫支援 Postgres、MySQL 與 SQLite 三種方言**，共用同一份業務邏輯 —— 見 §5。前兩者是**部署**選項
（Vercel 走 Neon、騰訊走 MySQL），SQLite 只服務**本機開發**，因為它是一個檔案而不是一個服務（見 §5.1.1）。

**第四種儲存層是 EdgeOne KV**：走 `STORAGE_BACKEND=kv`（EdgeOne Makers 的 `cloud-functions`）。它不經 SQL 方言，而是扁平 key→value 的掃描實作（見 §5.3）；綁定的命名空間變數名是 `ENDCHI_KV`。

**架構不變**（`design.md` §6.1）：local-first。遊玩中只寫本地，破紀錄時非同步推送；開局載入時拉
伺服器 profile 合併。

**客戶端已經接上**（見 §6.6）：`src/game/remoteLeaderboard.ts` 是走 HTTP 的那一個
`LeaderboardSource`，`src/game/leaderboard.ts` 的本機實作留著當離線／無後端的退路，兩者共用同一份
本機紀錄邏輯。

### 檔案佈局

```
api/
  run/start.ts        端點：export default vercelEndpoint(handleRunStart)
  score.ts            端點：export default vercelEndpoint(handleScore)
  leaderboard.ts      端點：export default vercelEndpoint(handleLeaderboard)
  health.ts           端點：export default vercelEndpoint(handleHealth)
  _lib/
    handlers.ts       四個端點的核心邏輯（不含平台細節）
    runtime.ts        外殼：設定、接收紀錄、CORS、500 收斂；**平台無關**
    http.ts           ApiRequest / ApiResponse / 欄位讀取；**平台無關**
    adapters/
      vercel.ts       Node 的 req/res → ApiRequest（＋ vercelEndpoint）
      fetch.ts        Web 的 Request/Response → ApiRequest（＋ EdgeOne 具名匯出）
    db/
      types.ts        Driver：query(sql, params) → { rows, affected }、transaction
      dialect.ts      **各方言之間所有差異的唯一去處** ＋ Binder
      postgres.ts     pg 驅動 ＋ Postgres 方言
      mysql.ts        mysql2 驅動 ＋ MySQL 方言
      sqlite.ts       node:sqlite 驅動 ＋ SQLite 方言（**本機開發用，不是部署選項**）
      index.ts        方言 → 驅動 → 儲存層的組裝點、ensureSchema
    sqlStore.ts       方言驅動的儲存層（邏輯只寫一次）
    store.ts          Store 介面 ＋ MemoryStore（測試用）
    store/
      kvStore.ts      KV 實作的 Store（EdgeOne Makers 的 cloud-functions，無 TCP）
      kvStoreFactory.ts  STORAGE_BACKEND=kv 的組裝點（給一份 no-op driver）
    tokens.ts         簽章、驗章、run_id 產生（Web Crypto，Node 與 V8 通用）
    limits.ts         上界（從遊戲配置推導）＋ 合理性檢查
    env.ts            環境變數 → Config（純函式，啟動時驗完）
cloud-functions/    EdgeOne Makers 的入口（薄薄一層，接上 api/_lib；V8 邊緣執行時）
  api/
    score.js         端點：createEdgeOneHandlers(endpoint(handleScore))
    health.js        端點：createEdgeOneHandlers(endpoint(handleHealth))
    leaderboard.js   端點：createEdgeOneHandlers(endpoint(handleLeaderboard))
    run/start.js     端點：createEdgeOneHandlers(endpoint(handleRunStart))
schema.sql            人看的 Postgres 版 schema（與程式的一致性由測試守住，見 §7）
vercel.json           Vercel 建置設定與函式逾時（buildCommand 含 db:migrate）
edgeone.json          EdgeOne Makers 建置設定（buildCommand 只跑 npm run build，無 db:migrate）
.env.example          環境變數的鍵名與說明（**只放鍵名，不放值**）
scripts/migrate.ts    npm run db:migrate —— 建表（任何方言）
scripts/dev.ts        npm run dev —— 前端 ＋ 後端 ＋ SQLite，見 §6.5
```

> ⚠️ **`api/**` 內每一處相對 import 都要帶 `.js`**（目錄要寫到 `/index.js`）：部署是**逐檔轉譯、
> 不打包**，而 `package.json` 是 `"type": "module"` —— 少一個副檔名在部署後就是
> `ERR_MODULE_NOT_FOUND`，本機卻完全看不出來。詳見 §6。

客戶端那一邊的兩支（都在 `src/game/`，見 §6.6）：

```
leaderboard.ts         本機的一半（身份、顯示名、分享意願、本機紀錄）＋ 榜存在本機的實作
remoteLeaderboard.ts   榜在伺服器的實作：打 /api/run/start、/api/score、/api/leaderboard
```

**分層的理由**：端點檔案只匯出一行，所有邏輯住 `_lib`。這樣單元測試可以**不碰資料庫**直接呼叫
處理器（餵 `MemoryStore` ＋ 注入時鐘），見 `tests/api.test.ts`。**平台**與**方言**各自只有一個接縫，
所以要換掉任何一個都只動一個檔案。客戶端同理：`LeaderboardSource` 是那條接縫，兩個實作共用它
（見 §6.6）。

---

## 2. 反作弊：T2

**前提認知**（`design.md` §6.7）：物理跑在客戶端，分數本質上可偽造，**不可能完全防堵**。目標是
拉高作弊成本到不划算。

T2 的核心是 **`/api/run/start` 頒發的短期憑證**。它綁 `(run_id, device_id, 頒發時刻)`，提交時：

1. **先擋速率** —— 比對憑證便宜、比讀資料庫便宜。
2. **再驗憑證** —— 是不是我們發的（簽章）、是不是同一張（資料庫裡的指紋）、是不是這個裝置、過期沒。
3. **再驗時間** —— 宣稱的時長**不能超過**憑證頒發以來的實際時間。
4. **最後驗合理性** —— 上界（見下）。

### 為什麼是 T2 而不是 T1

T1 只是把提交簽個章。它能證明「這包東西沒被改過」，**但證明不了「這一局真的打了那麼久」** ——
因為時間是作弊者自己說的。

T2 的價值在**頒發時刻**：伺服器在開局時記下時間，於是提交時可以要求「你宣稱的時長不可能超過我
看著你流逝的時間」。這是 T1 結構上做不到的事。T3（伺服器端重放整條事件流）成本高得多，本專案
的作弊收益不值得，故不做。

### 時間檢查刻意是**單邊**的

只檢查上界，**不檢查下界**（打了比流逝時間短是合法的）：切到瀏覽器背景時模擬時鐘會停住，這時
「宣稱的時長」本來就會小於「牆上時鐘流逝的時間」。設下界會誤傷誠實玩家。

容許差距 `CLOCK_TOLERANCE_MS = 5 秒`只用來吸量測噪音（網路往返、計時器合併、首幀對齊）。真正的
作弊（宣告一局不存在的兩小時）差好幾個數量級，不會躲在 5 秒裡。

### 合理性上界是**從遊戲配置推導**的

`limits.ts` 的三個常數不是隨手填的，是從 `public/config/levels*.json` 與 `src/game/combo.ts` 算
出來的（兩個模式的等級表各有一份，上界取兩邊最高的那一級 —— 寧可寬也不要誤退正常高分）：

| 常數                | 值     | 來源                                                |
| ----------------- | ----- | ------------------------------------------------- |
| `DROP_COOLDOWN_MS` | 500   | `levels*.json` 的 `settings.dropCooldownMs`        |
| `MAX_LEVEL_SCORE`  | 262144 | 最高級的 `score`：傳統表到 512，新玩法表到 262144（取較寬的）          |
| `MAX_MULTIPLIER`  | 10    | `COMBO_CURVE.cap (9) + base (1)`                   |

於是推得：投放 ≤ `⌊時長/500⌋ + 2`（+2 給不受冷卻限制的開場第一顆）、合成 ≤ 投放、分數 ≤
合成 × 262144 × 10。

> **`tests/api.test.ts` 有一條測試專門讀回那兩個檔案來比對**。上界一旦跟配置脫節就會變成**錯的
> 上界**，而錯的上界比沒有上界更糟：它會安靜地放過作弊，或誤傷誠實玩家。所以這條測試是整份檔案
> 裡最重要的一條。

**未通過檢查的提交仍然寫進 `scores`**（`verified = false`）。留著是為了審計：一次「明顯在試」的
提交比一次成功的作弊更有價值，因為前者告訴你有人在試。唯一的例外是**同一局的更新**：那一筆被退回
時只留在伺服器日誌，不會覆蓋已經驗證的那一列（見 §6.6）。

---

## 3. 環境變數

完整清單與說明見 `.env.example`。要點：

| 變數                     | 必要 | 預設          | 說明                                                     |
| ---------------------- | -- | ----------- | ------------------------------------------------------ |
| `DATABASE_URL`         | ✅  | —           | 任何 **Postgres 或 MySQL**；本機開發用 `sqlite:.mysql/endchi.db`。Neon 請用帶 **`-pooler`** 的主機名 |
| `DB_DIALECT`           |    | 從 URL 推斷     | `postgres` / `mysql` / `sqlite`；看不出 scheme 或猜錯時才需要填         |
| `RUN_TOKEN_SECRET`     | ✅  | —           | **≥ 32 字元**，短於此會被當成缺漏（短秘密等於沒有秘密）                       |
| `ALLOWED_ORIGIN`       |    | 空（只同源）      | 前端不在同一個網域時必填（例如前端在騰訊 EdgeOne Pages）                     |
| `SUBMISSIONS_PER_HOUR` |    | `20`        | 每裝置每小時提交上限（含被退回的）                                      |
| `RUNS_PER_HOUR`        |    | `120`       | 每裝置每小時開局上限（防無限鑄造憑證）                                    |

`DB_DIALECT` 認得的三個 scheme 是 `postgres://`、`mysql://`（含 `mariadb://`）與 `sqlite:`（含
`sqlite3:`）。**從 scheme 猜的預設是 Postgres** —— 保留這條路的正常結果是「只填一個 `DATABASE_URL`
就能跑」，而猜錯的兩種後果不對稱：把 Postgres 猜成 SQLite 會拿到像檔案權限問題的 `SQLITE_CANTOPEN`，
把 SQLite 猜成 Postgres 則是一行立刻看得見的語法錯誤。

`npm run dev` 會在**沒有設定時**替你填 `DATABASE_URL=sqlite:.mysql/endchi.db` 與一個公開的開發用
`RUN_TOKEN_SECRET`（見 §6.5）—— 它只補沒有設的，所以 `.env` 永遠優先。

### 身分與顯示：`device_id` 是身分，名字與玩家號只是顯示

榜上的一列顯示成 `夜芷冰#0001`，但那兩半都**不是**身分：

| | 是什麼 | 會不會變 |
| --- | --- | --- |
| `device_id` | **身分**：`profiles` 的主鍵、`game_profiles` 複合鍵之一、憑證綁定、速率限制的鍵、榜的決勝鍵 | 不變（改名、改號、換模式、換遊戲都不動） |
| `display_name` | 顯示名，**允許重名**（沒有任何唯一約束） | 隨時可改 |
| `user_tag` | 顯示用的四位數號（`0001`–`9999`），拿來把同名的人分開 | 指派一次後不變；**只有**撞到別的裝置的「同名字＋同號」才重抽 |

規則因此可以一句話講完：**同名不是問題，只有整串顯示字一模一樣才是問題**。改名只寫
`display_name`，號跟著 profile 走，所以同一個人在不同時間玩仍然是同一列。號由伺服器鑄
（`newUserTag()`，`handlers.ts` 送進 `saveScore` 的只是一個**提議**），客戶端**永遠不送號**
—— 送了就等於多一個可偽造的身分。`scores` **沒有**這一欄：那是每一局的快照，而號不是那一局的屬性。

`ensureSchema` 因此也學會「加欄位」：Postgres 有 `add column if not exists`，MySQL／SQLite 沒有
⇒ 靠 `Dialect.isDuplicateColumnError`（MySQL 1060／SQLite `duplicate column name`／PG 42701）把
「欄位已經在那裡」判為已完成，與 `isMissingColumnError`（drop 那一側）對稱。既有玩家的號由一條
`update … where user_tag = ''` 回填 —— 冪等來自它**自己的 `where`**，所以每次部署重跑都不會把已經
有號的人換掉。

### 遊戲與玩法模式：`game_profiles` 一位玩家每個遊戲每個模式一列

三個維度各有理由分開：遊戲（`merge` ＝ 方團團大作戰、`citybloxx` ＝ 團團方城市）、
玩法模式（`new` ＝ 新玩法、`traditional` ＝ 傳統模式）。不同遊戲與不同模式的分數尺度不同，
所以榜與 profile 都不能把任何兩者混成一列：

| 表 | 存什麼 | 主鍵 |
| --- | --- | --- |
| `profiles` | 身份：`display_name`、`user_tag`（跨遊戲、跨模式一份） | `device_id` |
| `game_profiles` | 該遊戲該模式的歷史最大值：分數／時長／連擊／合成 | `(device_id, game, mode)` |
| `profile_modes` | **舊版**（只有模式維度）；只作為遷移來源，不再讀寫 | `(device_id, mode)` |

`profiles.best_*` 是**更早版本留下的欄位**：升級時由 `insert … select … on conflict do nothing` 回填
到 `profile_modes`（`mode = 'new'`），再由後面的遷移整張搬進 `game_profiles`（`game = 'merge'`），
之後程式不再讀寫舊表與舊欄位。刻意**不 drop** —— 遷移失敗時留一條回頭路。

`Store` 的查詢都帶遊戲與模式（遊戲預設 `merge`、模式預設 `new`）：
`getProfile(deviceId, mode, game)`、`topProfiles(category, limit, mode, game)`／
`countProfiles(mode, game)`／`rankOf(probe, category, mode, game)`；`mode = null` 代表「該遊戲的兩個模式一起列」。
`/api/leaderboard?game=merge|citybloxx&mode=all|new|traditional` 直接把這兩層傳下去（遊戲預設 `merge`、
模式預設 `all`；不認得的遊戲值退回 `merge`）。

提交的遊戲與模式由客戶端在 `POST /api/score` 帶 `game`／`mode`（舊客戶端沒帶就當 `merge`／`new`）。
它們**沒有**綁進憑證：憑證只證明「這一局什麼時候開始」，分流與否不影響目前的任何上界檢查。
`scores` 亦補上 `game` 欄位（預設 `merge`）供審計；`POST /api/run/start` 不接收遊戲欄位。

榜序在 `device_id` 之後多 `game asc`、`mode asc` 兩個決勝鍵：一併列出同一遊戲的兩個模式時，
同一裝置的兩列才有一致的次序（`compareProfiles`、`boardOrder()` 與 `aheadOf()` 三處必須逐鍵一致，
`tests/api.test.ts` 與 `tests/db.integration.test.ts` 釘住這件事）。

> 合理性檢查已按 `game` 分流：`merge` 沿用單局規則（時長下限、投放冷卻上限）；`citybloxx` 走
> `checkCityRationality`（城市是累積存檔 —— 沒有 5 秒時長下限、不套單局投放冷卻，仍保留欄位結構、
> `merges <= drops`、`maxCombo <= merges`、時長上限與每層人口上界）。城市的提交與榜面見
> `src/city/core/leaderboard.ts`、`src/city/ui/leaderboard.ts` 與 `docs/citybloxx.md` §5.4。

### 私隱硬規則：IP 與標頭**不落庫**

`requests` 表（接收日誌）只存五個欄位：`method`、`path`、`status`、`device_id`、`run_id`。**IP、
User-Agent、地理位置等標頭一律不存** —— IP 在香港（PDPO）與歐盟（GDPR）都算個人資料，而這張表從
未被讀回，存它買不到任何東西。`IP_STORAGE_MODE`／`IP_HASH_SECRET` 兩個環境變數與
`api/_lib/requests.ts` 整個模組因此刪除；速率限制按 `device_id` 計，不依賴 IP，功能不受影響。

既有資料庫的舊標頭欄位由 `ensureSchema` 的冪等 drop 清掉（MySQL 沒有 `drop column if exists`，
由 `Dialect.isMissingColumnError` 把「欄位本來就不存在」判為已完成）。守門人是
`tests/db.integration.test.ts` 的遷移測試與 `tests/sqlStore.test.ts`／`tests/api.test.ts` 的黑名單
測試（送入憑證標頭，斷言落庫的那一列連痕跡都沒有）—— **誰把標頭加回來，測試就會紅**。
若要連舊資料頁的殘餘位元也抹掉，在 Neon 手動跑一次 `vacuum full requests`（鎖表、一次性）。

### `sslmode`：別名會被寫成 `verify-full`

`pg` 8.x 把 `sslmode=prefer`／`require`／`verify-ca` **一律當成 `verify-full`** —— 憑證鏈**有**被驗。
但 `pg` v9（＋ `pg-connection-string` v3）會讓它們改用 libpq 語意，`require` 屆時退化成「加密但不驗
憑證鏈」。換句話說：**升級 `pg` 會默默地放寬連線的安全等級**，而升級不會有任何編譯或測試錯誤提醒你 ——
唯一會發現的方式是回頭讀連線字串。

所以 `db/postgres.ts` 在建立連線池**之前**把這三個別名明確寫成 `verify-full`
（`normaliseSslMode()`）。行為與現在**完全相同**，差別只在升級那天不會無聲降級。Neon 注入的
`DATABASE_URL` 帶的正是 `?sslmode=require`，所以這條路是真的會走到的。

唯一不動的情況：連線字串帶了 `uselibpqcompat=true` —— 那是**明確**要 libpq 語意的選擇，
替它改就是推翻這個選擇。

**產生秘密**：

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

`DATABASE_URL` 或 `RUN_TOKEN_SECRET` 缺了，執行期**直接拋錯**而不是套預設 —— 少一個環境變數時大聲
壞掉，比安靜地跑一個沒有反作弊的後端好。錯誤訊息**只含鍵名、不含值**（那種字串很容易被貼進 issue）。

---

## 4. 資料庫放哪裡

### Q1：在本地 NAS 架 Postgres，可行嗎？

**可行，但有四個坑**。NAS 上的 Postgres 與雲端的 Postgres 對這個後端是完全一樣的（`pgStore.ts`
只用標準 SQL，換供應商只改一個環境變數），差別全在**網路可達性**與**連線數**。

1. **Vercel 的函式預設用動態對外 IP。** 所以**不能用 IP 白名單**擋 —— 每次部署、每個實例的來源
   IP 都可能不同。要固定 egress IP 得買 Vercel 的 **Static IPs（Pro，約 $100/月）** 或
   **Secure Compute（Enterprise）**。
   → 實務結論：NAS 上的 5432 埠**必須對外公開**（埠轉發或反向代理），靠 `sslmode=require` ＋ 強
   密碼 ＋ 非預設埠 ＋ fail2ban 這類周邊措施防護。**直接把資料庫暴露到公網是有風險的**，要接受。
2. **上游頻寬是瓶頸。** 家用寬頻的**上傳**通常遠小於下載。每次查榜都是一趟 Vercel ↔ 你家 NAS：
   延遲取決於兩地距離，吞吐取決於你的上傳。建議查榜走快取、寫入是非同步的（正好符合 local-first）。
3. **必須有連線池。** 函式實例是短命的、而且會水平擴張 —— 每個實例 `max: 2` 條。實例一多，NAS
   上的 Postgres 直連很快就撞 `too many connections`。Neon 內建 pooler；**自架的話要自己上
   PgBouncer**（transaction mode），並讓 `DATABASE_URL` 指向它。
4. **可用性。** 休眠、斷電、ISP 斷線、憑證續期都會讓榜掛掉。這是自架的固有代價。

**結論**：NAS 自架最適合當**本機開發／測試**的資料庫（免花錢、資料自己拿著），也非常適合當
**自架版發行**的預設（`design.md` §6.1 的「Docker 三容器」方向）。但**不建議當公開站的正式 DB**，
除非你願意為 Static IPs 付費並接受上述可用性風險。

### Q2：在 Vercel 架個「微服務之類的小型資料庫」？

**Vercel 已經沒有自家的資料庫了。** Vercel Postgres 於 2024/12 – 2025/6 完全退場，資料全部遷移
到 Neon，`@vercel/postgres` 也已停止維護。現在 Vercel 上的資料庫一律走 **Marketplace**：

| 選項              | 型態           | 備註                                       |
| --------------- | ------------ | ---------------------------------------- |
| **Neon**（推薦）    | Serverless **Postgres** | 免費層寬鬆、**內建 pooler**、分支／時光回溯；Vercel 原生整合    |
| **Supabase**    | **Postgres** ＋ 周邊 | 帶 Auth／Storage／Realtime；這個專案用不到那些，但也不妨礙    |
| **Upstash**     | Redis        | 是 KV 不是 SQL，**不適用**本專案（榜要排序與聚合）           |

從 Marketplace 開一個 Neon，Vercel 會**自動把 `DATABASE_URL` 注入**專案的環境變數，不必手抄。
所以「在 Vercel 架小型資料庫」的正解是：**在 Vercel 的 Marketplace 開一個 Neon**，而不是找
Vercel 自家的東西。

> ⚠️ **Neon 是 Postgres，不是 MySQL。** Vercel Marketplace 上的 Neon 與 Supabase 都只提供
> **PostgreSQL** 協議。所以「Vercel ＋ Neon」與「騰訊免費 MySQL」是**兩個不同的方言**，而那正是
> 這個後端同時實作兩個方言、並把差異抽成 `Dialect` 的原因（見 §5）。

### Q3：那到底該選哪個？

| 情境                    | 建議                                                       |
| --------------------- | -------------------------------------------------------- |
| **公開站正式部署**           | **Neon**（Marketplace 開，免費層起步）。內建 pooler、無動態 IP 問題、零維運 |
| **騰訊／國內部署**           | 腾讯云 MySQL 免費版或 TDSQL-C（`DB_DIALECT=mysql`），配 EdgeOne Pages Function |
| **本機開發／測試**           | **SQLite**（`npm run dev` 自己起，不必裝任何東西）；想貼近正式環境就指向 Neon 的開發分支 |
| **自架版發行（Docker 三容器）** | NAS 上的 Postgres 或 MySQL ＋ 連線池，`design.md` §6.1 / Q15 的方向    |

> **為什麼本機開發是 SQLite 而不是 Docker**：Docker 在 Windows 上要先裝 Docker Desktop、要先有 WSL2，
> 而且每次開機都要等它醒 —— 這些成本全部落在那個「只是想改個 UI」的人身上。SQLite 是一個檔案，
> `npm run dev` 就建好了；要測 Postgres／MySQL 專屬的行為時，`.env` 填一個真的連線字串即可（`.env`
> 永遠優先於開發預設值）。見 §5.1.1。
>
> 這對應 `design.md` 的 **Q10（DB 選型）**：Vercel 走 **Neon**、騰訊走 **MySQL**，兩者都支援；
> **Q15（託管分工）** 的可移植性因此是「換一個環境變數 ＋ 一個轉接頭」。

---

## 5. 共用程式碼：三個方言、兩個平台

這一節是整個後端設計的**理由**。同一個後端要跑在幾個角落，而它們兩兩不同：

|           | 執行環境                      | 資料庫                                   |
| --------- | ------------------------- | ------------------------------------- |
| **Vercel** | Node 函式（`req`/`res`）      | Neon ＝ **Postgres**                   |
| **EdgeOne** | Web 標準（`Request`/`Response`） | **EdgeOne KV**（Makers `cloud-functions`，V8 無 TCP） |
| **自架**     | Node ＋ Docker             | 兩者皆可（`DATABASE_URL` 決定）               |
| **本機開發**   | Node ＋ Vite（同一個行程）        | **SQLite**（一個檔案）                      |

所以切成**三個接縫**，各自只有一個檔案要知道差異：

| 接縫 | 位置 | 換掉它要動什麼 |
| --- | --- | --- |
| **平台** | `adapters/` | 一個檔案（`vercel.ts` / `fetch.ts`） |
| **方言** | `db/` | 一個檔案（`postgres.ts` / `mysql.ts` / `sqlite.ts`） |
| **儲存層** | `store/` | `kvStore.ts`（KV）或 `db/`（SQL），由 `STORAGE_BACKEND` 選 |

中間的一切 —— `handlers.ts` 的反作弊、`sqlStore.ts` 與 `kvStore.ts` 的榜的邏輯 —— **一行
都不用重複**。這不是「順便」：重複的邏輯會漂移，而漂移的症狀是「Vercel 上正常、騰訊上分數算錯」，
那是最難查的一種 bug。

### 5.1 方言：差異集中在 `Dialect`

| 項目 | Postgres | MySQL | SQLite（本機） |
| --- | --- | --- | --- |
| 佔位符 | `$1, $2` | `?` | `?` |
| 時間型別 | `timestamptz` | `datetime(3)`（UTC） | `integer`（UTC 毫秒） |
| 時間參數 | ISO 字串 ＋ `::timestamptz` | `Date` 物件 | 整數 |
| 讀時間 | `extract(epoch …) * 1000` | `Date.getTime()` | 原樣 |
| 布林 | `true` / `false` | `1` / `0` | `1` / `0` |
| JSON | `jsonb` | `json` | `text` |
| 唯一鍵衝突 | `on conflict … do nothing` | `on duplicate key update` | `on conflict … do nothing` |
| 插入是否成功 | `returning` 的行數 | `affectedRows` | `returning` 的行數 |
| 空值排序 | `nulls last` | 沒有，要寫 `best_at is null` 排在前面 | `nulls last` |
| `count(*)` | 回 bigint（字串）→ 要 `::int` | 回數字 | 回數字 |
| 逐列最大值 | `greatest(a, b)` | `greatest(a, b)` | `max(a, b)` |

**SQLite 只差三項寫法**（時間、`greatest`、`now()`）—— 它的 upsert 與 `returning` 與 Postgres 同形，
所以它也走 `insertScoreSignal = 'rows'` 那條路，不必碰 MySQL 的 `affectedRows`／`FOUND_ROWS` 地雷。

`Dialect` 提供「語法」，`sqlStore.ts` 提供「邏輯」。語法分成兩種：三個寫入語句形狀差太多，各自寫在
自己的方言裡；其餘的 SELECT 用 `Binder` 產生。

**`Binder` 是同一份 SQL 能同時餵三個方言的關鍵。** 兩種佔位符的差異不只是文字：`$1` 可以引用多次而
只傳一份值，`?` 是**位置性**的、每次出現都吃掉一個參數。所以 `rankOf` 裡「同一個分數出現三次」在
Postgres 只要一個參數、在 MySQL／SQLite 要三個 —— 修法是**每一次出現都綁一次**，Postgres 那邊多幾個
沒必要的參數，換來三邊共用一份 SQL 文字。`tests/dialect.test.ts` 與 `tests/sqlStore.test.ts` 都有針對
「佔位符數 ＝ 參數數」的斷言，而 `tests/dialect.test.ts` 的每一個迴圈都跑**三個**方言。

> **五個容易出事的細節，都有測試守住：**
> 1. **`upsertProfile` 的欄位順序在 MySQL 是有意義的** —— `on duplicate key update` 由左至右求值，
>    所以 `best_score` 必須排在拿它比較的 `best_duration_ms`／`best_at` **之後**，否則時長永遠不會
>    跟著分數更新，而且不會報錯。Postgres 與 SQLite 的 `excluded` 不受順序影響。
> 2. **不用 `insert ignore`** —— 它會把所有錯誤吞成警告，不只是重複鍵。
> 3. **一定要關掉 `FOUND_ROWS`** —— `mysql2` 的 `getDefaultFlags()` **預設就開著它**，而它把
>    `affectedRows` 由「真正寫入的行」改成「**匹配到的**行」，於是刻意的 no-op upsert
>    （`on duplicate key update run_id = run_id`）在既有列上回報 `1`，每次重試都被當成新的一局。
>    由 `mysql.ts` 的 `MYSQL_CLIENT_FLAGS = ['-FOUND_ROWS']` 關掉（`mergeFlags` 認得 `-` 前綴），
>    `tests/dialect.test.ts` 釘住「旗標在、裸的 `FOUND_ROWS` 不在」。假驅動看不出這個問題，
>    Postgres 也完全不受影響。
> 4. **`scores.device_id` 不是外鍵**，而且這是**功能性**的要求，不是風格：有外鍵的話，新裝置的第一次
>    提交（`saveScore` 先寫 `scores`、才寫 `profiles`，而冪等是由第一句的結果決定的）與被退回的提交
>    （`verified = false` 故意不建 profile，要留審計痕跡卻不進榜）都會被拒絕——也就是說有外鍵就等於
>    「拒絕留檔」。`tests/dialect.test.ts` 有一條釘住「三個方言都不可以有 `references profiles`」。
> 5. **`scores.created_at` 是綁進去的，不是靠 DDL 的預設值**。這一欄同時是速率限制的視窗
>    （`countSubmissionsSince`）與審計時間，而 `MemoryStore` 用的是呼叫端傳進來的 `atMs` —— 靠預設值
>    會讓兩個 `Store` 實作靜靜分歧，而單元測試走的正是 `MemoryStore`。SQLite 的 `strftime` 更只有
>    **秒**的解析度，靠預設值連精度都對不上。

### 5.1.1 SQLite：本機開發的資料庫

`api/_lib/db/sqlite.ts` 是一個**檔案**而不是一個服務，所以 `npm run dev` 與
`npx vitest run` 都不必先起任何東西。它用 Node 22 內建的 `node:sqlite`，**不加任何相依**；那個模組
的 API 還是 experimental（會印一行警告），對開發資料庫可以接受，要規避就換 `better-sqlite3`（同一個
`Driver` 換一個實作）。

⚠️ 它**不是**部署選項：Vercel／EdgeOne／騰訊雲的函式都跑在拋棄式檔案系統上，一個請求寫進去的檔案下
一個請求不一定看得到。所以 `connectionNotesFor()` 對它永遠回一條警告，而 `docs` 這裡再講一次。

**為什麼本機不用 MySQL**：這個 repo 的路徑含中文（`團圓大作戰`），而 `mysqld` 會**在第一個中文字
截斷路徑**：`--initialize-insecure` 成功，但啟動時讀不到自己的 error log（`Could not open file
'E:\hkust_repo\Vocaloid2048.err'` → `[MY-010119] Aborting`），而且對**相對路徑**也一樣。該目錄也沒有
8.3 短檔名可用。SQLite 走的是 Node 的 UTF-8 路徑處理，所以完全沒有這個問題。

**榜序是「每個分類各自一份」**，而且必須由**伺服器**決定。三個分類（分數／COMBO／合成）各自獨立取
最大值，所以一位「高分低連擊」的玩家在 COMBO 榜上不會出現在前 N 名裡；如果伺服器永遠照 `best_score`
排序，那個分頁就是錯的。`Dialect.boardOrder(category)` 與 `Store.topProfiles(category, …)`／
`rankOf(probe, category)` 共用同一份 `boardOrderKeys(category, timeOrder)`，所以**名次與列序必然
同源** —— 兩邊各寫一份排序遲早會漂移，而漂移的症狀（「我明明是第 3 名，榜上第 5」）只有玩家看得到。
`rankOf` 的 SQL 謂詞就是那串鍵的**前綴相等鏈**。

### 5.2 平台：EdgeOne 走 Makers `cloud-functions`（V8 ＋ KV）

EdgeOne 有**兩種**函式，差別決定了能不能連 SQL：

| | Edge Functions | **Node Functions** |
| --- | --- | --- |
| 執行環境 | V8 isolate（邊緣節點） | **完整 Node.js**（中心化機房） |
| 冷啟動 | 毫秒級 | 秒級 |
| npm 生態 | 受限 | **完整支援** |
| 能連資料庫 | **不能**（無 TCP socket） | **可以**（EdgeOne 官方 MySQL 模板用 `mysql2`） |
| 呼叫形狀 | `export onRequestGet = async (ctx) => Response` | 同左（`ctx.request` 是標準 `Request`） |

**本專案的 EdgeOne 路徑選 Makers 的 `cloud-functions`（V8 邊緣執行時）＋ EdgeOne KV**：它是
拋棄式檔案系統、沒有 TCP，所以不能用 SQL（`mysql2`／`pg`／`node:sqlite` 在 V8 都跑不了）。代價是
榜與各種計數都靠掃描 KV 前綴（O(N)，見 §5.3），FYP 規模可接受。若以後要 SQL，改走 Node Functions
（`DB_DIALECT=mysql`＋`DATABASE_URL`），同一組 `_lib` 程式碼不必改。

> ⚠️ **V8 的限制**：`runtime.ts` 用**動態 import** 選儲存層，所以 `cloud-functions` 的套件圖**完全不會**
> 引入 `mysql2`／`pg`／`node:sqlite`；而且 `tokens.ts` 已經從 `node:crypto` 遷到 Web Crypto
>（`crypto.subtle`），`process.env` 也改由轉接頭注入 `context.env`（見 `adapters/fetch.ts` 的
> `setEnvSource`）。少了任何一條，部署後就是 500。

接上去只要一個檔案（例如 `cloud-functions/api/score.js`）：

```js
import { handleScore } from '../../api/_lib/handlers.js';
import { endpoint } from '../../api/_lib/runtime.js';
import { createEdgeOneHandlers } from '../../api/_lib/adapters/fetch.js';

export const { onRequestGet, onRequestPost, onRequestOptions } =
  createEdgeOneHandlers(endpoint(handleScore));
```

三個具名匯出指向**同一個**處理器是刻意的：方法判斷只有一處（在處理器裡），三個平台入口不會各自
漂移 —— 用錯方法會拿到 405，而不是「路由不存在」。

**EdgeOne/邊緣環境要記得**：`ALLOWED_ORIGIN` 要填前端的網域（預設只接受同源）；`STORAGE_BACKEND=kv`；
在控制台把 KV 命名空間綁到變數名 **`ENDCHI_KV`**（見 `kvStore.ts` 的 `KV_BINDING`）。

## 5.3 KV 儲存層：掃描實作

`KvStore`（`store/kvStore.ts`）實作同一個 `Store` 介面，但 KV 是扁平 key→value、沒有 SQL 的查詢／
排序能力，所以「榜」與各種計數都掃描前綴下的所有列（O(N)），再在記憶體裡排序／過濾。四個前綴：

| 前綴 | 存什麼 |
| --- | --- |
| `run:` | `run_tokens`（憑證） |
| `score:` | `scores`（一局一列，冪等鍵） |
| `profile:` | `game_profiles`（榜，`profile:<裝置>:<遊戲>:<模式>`，一裝置一遊戲一模式一列；舊鍵 `profile:<裝置>:<模式>`／`profile:<裝置>` 讀到時自動搬成 `merge`） |
| `req:` | `requests`（接收日誌，不進榜掃描） |

與 `MemoryStore`／`SqlStore` 共用 `store.ts` 的 `compareProfiles`／`resolveUserTag`／
`applyProfileUpdate`，所以**撞號重抽、歷史最大值、榜序**三條規則三個實作逐字相同（見
`tests/kvStore.test.ts` 與 `tests/api.test.ts` 的合約斷言）。`kv` 模式沒有連線池可關，`kvStoreFactory.ts`
給 `closeDependencies` 一份 no-op driver。

## 6. 部署到 Vercel

> **只想在本機跑起來的話不必看這一節** —— `npm run dev` 會自己起後端與 SQLite（見 §6.5）。這一節是
> 「要上線」的路徑。

### 部署前的硬規則：`api/**` 的相對 import 一律要帶 `.js`

放在第 1 步前面，是因為違反它的代價是**四個端點全部 500**，而本機不會有任何徵兆。

`package.json` 是 `"type": "module"`，而 `vercel.json` 把 `api/**/*.ts` 宣告成函式 —— Vercel 於是把它
**逐檔轉譯成 `.js`、不打包**。部署後跑的因此是 Node 的 ESM 解析器，它**要求相對路徑帶副檔名**：
`import` 一個沒有副檔名的路徑，它不會去猜 `.js` 或目錄 index，而是直接
`ERR_MODULE_NOT_FOUND`。

```ts
import { handleScore } from './_lib/handlers.js';     // ✅
import { createVercelHandler } from '../http.js';     // ✅
import { createStore } from './db/index.js';          // ✅ 目錄要寫到 index
import { handleScore } from './_lib/handlers';        // ❌ 部署後 500
```

**本機為什麼看不出來**：`tsx`（`npm run dev`）與 Vite（`npx vitest run`、`vite build`）都會替我們補上
副檔名，所以測試全綠、`build` 成功，都**不代表**部署正確。

**怎麼防**：`tsconfig.api.json` 用 `module: "nodenext"` ＋ `moduleResolution: "nodenext"`，於是同一個
錯誤在 `npm run typecheck` 就變成 **TS2835**，不必等部署。這一檔只包含 `api`，所以 `src`（瀏覽器端，
照舊由 Vite 打包）不受影響；`api/` 之外維持原本的寫法即可。

1. **建資料庫**：Vercel 專案 → Storage → Marketplace → **Neon** → 建一個免費資料庫。Vercel 會自動
   把 `DATABASE_URL`（帶 `-pooler`）注入環境變數。
2. **建表**：**Vercel 上不必手動做。** `vercel.json` 的 `buildCommand` 是
   `npm run build && npm run db:migrate`，所以每次部署都會對**該環境的** `DATABASE_URL` 跑一次
   `ensureSchema`（語句全是 `create table if not exists` 加上清除舊欄位的冪等 drop，可重複執行）。
   遷移失敗 ⇒ **建置失敗** ⇒ 沒有表的版本不會開始收流量。

   ⚠️ **它只管「建表」與「已經寫好的那些 drop」。** `create table if not exists` 對「已經存在的表」
   什麼都不做，所以下一次真的要改 schema（加欄位、回填、加索引）時，要在各 `dialect.schema()` 補上
   冪等的語句（MySQL／SQLite 沒有 `alter table … if not exists`，要靠 `Dialect.isMissingColumnError`
   達成冪等；Postgres／SQLite 的索引有原生 `if exists`），並在 `tests/dialect.test.ts` 守住
   「可重複執行」那一條 —— 刪除舊標頭欄位時就是這樣做的（見 §3 的私隱硬規則）。別因為建置會自動
   建表，就以為 schema 永遠跟得上。

   手動跑只在三種情況需要：**本機開發**、**騰訊／EdgeOne**（不走 Vercel 的建置）、以及**不想等下一次
   部署**。

   ```bash
   npm run db:migrate                       # 讀 .env 或環境變數的 DATABASE_URL，三個方言都支援
   psql "$DATABASE_URL" -f schema.sql       # 或直接用 Postgres 客戶端套 schema.sql
   ```

   `db:migrate` 走的是 `db/` 那一層的 `ensureSchema`，所以它與程式**保證**一致；`schema.sql` 是人看的
   參考（兩者的一致性由測試守住）。

   它會把**目標**印出來：`applying the postgres schema to postgresql://ep-…-pooler.aws.neon.tech/neondb…`
   —— **不含帳密**（見 `describeConnectionTarget`）。這一行的用途很具體：Neon 的 Vercel 整合**每個環境
   各開一個 branch**，所以「我跑過遷移了」與「正式環境還是空的」可以同時成立；那一行讓部署日誌自己
   回答「剛剛遷移的是哪個 branch」，不必用猜的。
3. **加秘密**：Vercel → Project Settings → Environment Variables 填 `RUN_TOKEN_SECRET`（≥ 32 字元）。
   其餘選填見 `.env.example`。
   > ⚠️ `DATABASE_URL` 的 **Build** scope 也要打開。`.env.example` 與 Neon 整合預設都會給，但如果
   > 它被限成 *Runtime only*，建置階段就讀不到，而那次部署會直接失敗（見第 2 步）。
4. **部署**：推上 Git，Vercel 依 `vercel.json` 建置（`npm run build` → `dist`，**然後跑一次遷移**）。
   四個端點自動生效。

   > ⚠️ **前提：Vercel 專案的 Node.js Version 要是 22.x**（Project → Settings → General）。
   > 建置階段會跑 Node 程式（`tsx`、`node:sqlite`、`--env-file-if-exists`），Node 20 會讓
   > `npm run db:migrate` 以一個看不懂的錯誤結束 —— 而那個錯誤會讓**整個部署失敗**。
5. **確認**：打開 `/api/health` —— 它會真的問一次資料庫。回 `{ ok: true, database: "postgres", players: N }`
   就是通了。`503` 是連不上（檢查 `DATABASE_URL`、Neon 的 IP allowlist 與 branch），`500` 是**資料庫
   拒絕了查詢**（Vercel 上不該是「表沒建好」——建置已經建過了；若真遇到，先看建置日誌裡那行
   `applying the … schema to …`，確認它跑在哪一個 branch）。
6. **前端若不在同一個網域**：把前端的網域填進 `ALLOWED_ORIGIN`，否則瀏覽器會擋下回應。

**本機開發**（任何 Postgres 或 MySQL 皆可）：

```bash
# 用 Docker 起一個 local Postgres
docker run -d --name endchi-pg -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:16
export DATABASE_URL="postgresql://postgres:dev@localhost:5432/postgres"
export RUN_TOKEN_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))")"

npm run db:migrate      # 建表
npm run dev
```

驗證：

```bash
curl -s localhost:3000/api/health
# {"ok":true,"database":"postgres","players":0,"at":...}

# 開一局應該拿到一張憑證
curl -s localhost:3000/api/run/start -X POST -H 'content-type: application/json' \
  -d '{"deviceId":"dev-00000000-1111"}'
# 取榜
curl -s 'localhost:3000/api/leaderboard?limit=10'
```

---

## 6.5 本機開發：`npm run dev`

```bash
npm run dev        # API（SQLite）＋ Vite，兩者在同一個行程
npm run dev:web    # 只有 Vite（純 UI 改動，打不到 API）
```

它做四件事，順序有意義：

1. **補上開發用的環境變數預設值**（`DATABASE_URL=sqlite:.mysql/endchi.db`、一個公開的
   `RUN_TOKEN_SECRET`），而且**只補沒有設的** —— 所以 `.env` 永遠優先，想在本機測真的 Neon 或騰訊雲
   只要填 `DATABASE_URL`；
2. **建表**（`ensureSchema`，可重複執行）—— 所以 `git clone` 之後第一次跑就有一個能用的資料庫；
3. 用 `node:http` 起 API 伺服器（預設 `127.0.0.1:8787`，`DEV_API_PORT` 可改）；
4. 在同一個行程裡起 Vite，並把 `/api` 代理到 3 —— **客戶端因此用相對路徑 `/api/…` 就好**，不需要
   任何 CORS 設定或 `baseURL` 分支。

### 為什麼不用 `vercel dev`

那要多一個每次都連到雲端的 CLI、一份 `.vercel/`，而且它模擬的執行環境與正式環境仍然不完全一樣。這裡
走的是**正式環境那一個轉接頭**（`adapters/vercel.ts` 的 `createVercelHandler`），只把 Node 的
`req`／`res` 交給它 —— 而 Vercel 的 `res` 介面（`statusCode`／`setHeader`／`end`）本來就是
`node:http` 的 `ServerResponse` 的子集，所以連包裝都不必寫。本機與雲上因此跑的是**同一條**
轉接頭 → 外殼 → 處理器 → 儲存層的路徑，只有傳輸層不同。

### 路由是掃出來的

`scripts/dev.ts` **動態載入 `api/**` 底下每一個 `.ts`**，並用它自己的路徑當路由
（`api/run/start.ts` → `/api/run/start`）；以 `_` 開頭的檔案與資料夾跳過（Vercel 也這樣排除，所以
行為與部署一致）。所以**新增一個端點不必改這個檔案** —— 手抄一份路由表的話，總有一天會出現
「本機 404、線上正常」這種最花時間的 bug。打錯路徑時 404 的訊息會列出所有認得的路徑。

### 資料庫檔案

`.mysql/endchi.db`（連 WAL 的 `-wal`／`-shm` 一起）整個 `.mysql/` 都在 `.gitignore` 裡。要重來一個
乾淨的資料庫就是刪掉那個資料夾 —— 這也是 SQLite 比「本機 MySQL」好的地方：重來不需要停服務、不需要
`drop database`。

---

## 6.6 客戶端接上 HTTP

`src/game/remoteLeaderboard.ts` 是 `LeaderboardSource` 的伺服器實作。UI（`ui/leaderboard.ts`）只多了
**一行** `source.refresh?.()`（與載榜時的 `isFetching` 狀態），其餘完全沒動 —— 這正是把「榜從哪裡來」
抽成介面的目的。

### 一次遊玩的完整時序

| 時機 | 客戶端 | 端點 |
| --- | --- | --- |
| 開局（含「再玩一次」） | `beginRun()` | `POST /api/run/start` → 一次性憑證 |
| 每一幀 | `record({ score, maxCombo, merges, drops, durationMs })` | —（只寫本機） |
| 遊戲中成績刷新 | `scheduleLiveSync()` → `sync()`（2 秒節流 ＋ 尾部） | `POST /api/score`（同一局，更新） |
| 局末／重新開始／切到背景／關分頁 | `sync()` | `POST /api/score` |
| 開榜、同意分享、提交成功之後 | `refresh()` | `GET /api/leaderboard?category=…&mode=…`（有設定 `game` 時加 `&game=…`） |

`beginRun()` 與 `refresh()` 是介面的**選填**成員：本機實作不需要它們，所以 UI 呼叫時用的是 `?.`。
`createRemoteLeaderboard` 的選填 `game` 會在榜查詢與提交帶上遊戲欄位；不填就不送（伺服器當 `merge`），
所以合成遊戲的既有行為完全不變。

### 三個非顯而易見的決定

1. **憑證在開局時鑄，不是提交時。** `POST /api/run/start` 回的憑證帶著**頒發時刻**，而
   `checkClaimedDuration` 拿它判斷「宣稱的時長不可能超過實際流逝的時間」。提交時才鑄的話那個差值
   永遠是零，任何超過容忍值（5 秒）的成績都會被退 —— 也就是**每一局正常的遊戲**。
2. **提交的是「某一局自己的數字」，不是本機紀錄。** 本機紀錄的三個最大值**可以來自不同的三局**
   （見 `LeaderboardEntry.durationMs` 的說明，那是刻意的），湊在一起送會宣稱一局同時打出了三個不同局
   的成績 —— `checkRationality` 會退它（`merges_exceed_drops`／`combo_exceeds_merges`），而那是對的。
   所以 `record()` 把**這一局**原封不動存下來，`sync()` 送的是它。這也是 `LeaderboardRun` 需要
   `drops` 的原因：那個欄位只有伺服器用得到（見下）。
3. **`snapshot()` 一定是快取。** 介面是同步的（UI 每個分頁都同步讀它），所以伺服器版留一份上次抓回來
   的榜；抓不到就**保留舊的** —— 寧可給一份稍舊但真實的排名，也不要在載入的那一瞬間把榜清空。

### `drops` 是投入量，不是場上顆數

`LeaderboardRun.drops` 要傳的是 `GameSession.totalDrops`（這一局**累計投放**了幾顆），不是
`GameSession.dropCount`（目前場上還有幾顆）。合成與回收都會讓後者變少，所以用它去送的話，一局玩得久
一點就會變成「合成 60 次但只投了 12 顆」而被退。

`drops` 在型別上是選填的（本機紀錄用不到它），未提供時客戶端會退回 `merges` —— 伺服器的下界是
「合成數 ≤ 投放數」，少報投入量是安全的，而送 0 會讓每一筆提交都被退。

### 失敗時會怎樣

| 情況 | 結果 |
| --- | --- |
| `sync()` 離線／逾時 | 標記留著，下一次 `sync()` 再送 |
| `sync()` 429 | 同上（「等一下再送」） |
| `sync()` 5xx | 同上（伺服器那邊暫時的事） |
| `sync()` 4xx（400／401／403／409） | **定論**：清掉標記並記一行，不再重試 |
| 200 但 `verified: false` | 已受理但**沒上榜**（不合理），記一行，不重試 |
| `refresh()` 離線／非 200 | 保留上一次的榜，不清空 |

⚠️ **同一局可以提交多次，但永遠只有一列。** `run_id` 是主鍵；再次提交同一局是**更新**那一列
（重新驗證時長與合理性，profile 仍是單調的），不是新增一列 —— 即時上載就是靠這條在一局之內把分數
往前推，否則榜會停在第一次中途送出的分數。被退回的更新不會覆蓋之前那筆已驗證的成績。憑證在**第一次**
提交後就標記用過，但「同一局再次提交」不算重放：簽章、指紋、時長、合理性四關照樣要過。憑證過期之後
就不能再送，所以「離線玩一局、隔天才上載」仍然不可能 —— 這是「伺服器知道這一局是什麼時候開始的」
的代價，也是 T2 的本質。

⚠️ **上載失敗不影響遊戲。** 本機紀錄照樣每幀更新，下一局照樣玩；差別只是那筆成績這輩子不會上榜。

---

## 6.7 部署到 EdgeOne（Makers `cloud-functions` ＋ KV）

> 平台選擇見 §5.2：EdgeOne 走 **Makers `cloud-functions`**（`cloud-functions/`），用 **EdgeOne KV**，不連 SQL。

1. **建 KV 命名空間**：EdgeOne 控制台開一個 KV，把命名空間綁到變數名 **`ENDCHI_KV`**（要與 `kvStore.ts` 的 `KV_BINDING` 完全一致，否則執行期拋「`ENDCHI_KV` is not bound」）。KV 沒有建表這一步——key→value 直接寫。
2. **建置設定**：`edgeone.json` 的 `buildCommand` 是 `npm run build`（**不含** `db:migrate`，因為 KV 不需要遷移）；`installCommand` 設成 `rm -f package-lock.json && npm install` 以避開 EdgeOne 建置容器已知的 rollup 原生二進制缺失問題（npm 選用性依賴 bug #4828）。`nodeVersion` 用 `22.11.0`。
3. **加環境變數**（EdgeOne 控制台 → 專案設定 → 環境變數）：
   - `STORAGE_BACKEND=kv`
   - `RUN_TOKEN_SECRET`（≥ 32 字元，見 `.env.example`）
   - `ALLOWED_ORIGIN=前端網域`（前端不在同一網域時必填；同一網域留空）
4. **部署**：用 `edgeone` CLI（`edgeone pages deploy`，詳見部署技能）。前端 `vite build` → `dist/`，四個端點取自 `cloud-functions/api/**`，前後端同網域時前端用同源 `/api/…`。V8 會動態 import `kvStoreFactory`，所以套件圖不含任何 SQL 驅動。
5. **確認**：打開 `/api/health` 應回 `{ ok: true, database: "kv", players: N }`；`500` 多半是 `ENDCHI_KV` 沒綁或 `RUN_TOKEN_SECRET` 太短，`503` 在 KV 模式下不該出現（KV 不是 TCP 連線）。

> ⚠️ **掃描成本**：榜與計數是 O(N) 前綴掃描（見 §5.3）。FYP 規模（玩家數千）沒問題；若以後量變大，再為每個分類維護一份排序索引，而不是現在就上 SQL 遷移。

---

## 7. 測試

四層，**全都不需要外部服務**：

| 檔案 | 測什麼 | 需要外部服務 |
| --- | --- | --- |
| `tests/api.test.ts` | 處理器：開局 → 提交 → 上榜、冪等、速率、憑證、合理性、健康檢查、每個分頁的排序與自身名次 | ✗ |
| `tests/kvStore.test.ts` | KV 儲存層：以記憶體版 `ENDCHI_KV` 取代，驗掃描實作的冪等、歷史最大值、撞號重抽、榜序、名次、速率、憑證 | ✗ |
| `tests/edgeone-functions.test.ts` | Makers `cloud-functions` 入口：四個具名匯出 ＋ 透過邊緣轉接頭（注入 `context.env`＋`ENDCHI_KV`）真的走一次 KV | ✗ |
| `tests/dialect.test.ts` | 方言：佔位符、**每個分類各自的榜序**、upsert 順序、連線旗標、建表可重複執行、外鍵與 `created_at` 的兩條硬規則、錯誤分類 | ✗ |
| `tests/sqlStore.test.ts` | 儲存層邏輯：**佔位符數 ＝ 參數數**、冪等的兩條路、交易與回滾、列轉換、`rankOf` 比的是哪一欄 | ✗ |
| `tests/db.integration.test.ts` | 真的 SQL：建表、憑證、最大值、同分名次、JSON 欄位、交易原子性、高分低連擊的 COMBO 榜、SQLite 驅動的三個 pragma／交易保證 | ✗（記憶體 SQLite） |
| `tests/leaderboard.test.ts` | 本機那一半：一局一局只留一行、只升不降、改名不新增、同意之前不上榜、上載時機、存檔被手改過 | ✗ |
| `tests/remoteLeaderboard.test.ts` | 伺服器那一半：**提交的是某一局自己的數字**、開局鑄憑證、4xx 定論 vs 429／網路失敗留著待送、抓榜失敗保留舊榜、壞掉的那一列只丟自己 | ✗（注入的假 `fetch`） |

```bash
npm run typecheck
npx vitest run                # 全部；整合層跑真的 SQL，只是資料庫在記憶體裡

# 想測真的 Postgres／MySQL（**指向一個拋棄式的實例**）
TEST_DATABASE_URL='postgresql://…' npx vitest run tests/db.integration.test.ts
TEST_DATABASE_URL='mysql://…'      npx vitest run tests/db.integration.test.ts
```

### 整合測試的預設資料庫

`tests/db.integration.test.ts` 預設打 **`sqlite::memory:`**，所以這個 suite **一律會跑真的 SQL**，
不必先起任何東西、也不會寫出任何檔案。

而**單元測試永遠測不到真 SQL**：`sqlStore.test.ts` 的假驅動驗的是「我們產生了什麼」，整合測試驗的是
「資料庫真的接受它」。兩者的交集才是「能跑」。

要貼近正式環境時，把 `TEST_DATABASE_URL` 指向真的資料庫：`mysql-memory-server`（devDependency）也可以
起一個**拋棄式的 MySQL**（下載一次、開在隨機空閒埠、`stop()` 就清乾淨）。

`tests/adapters.test.ts` 另外驗**兩個平台轉接頭得到同一個 `ApiRequest`** —— 那是最直接的「共用
程式碼」證明。

### `schema.sql` 與程式的一致性

`schema.sql` 是人看的 Postgres 參考（可以直接 `psql -f`），而真正的來源是 `db/postgres.ts` 的
`schema()`。兩者若漂移，測試會紅 —— 這是沿用這個專案既有的做法（比對 `limits.ts` 與
`levels.json` 的那一條同樣的道理）：**與其靠註解提醒，不如讓測試自己讀回來比對**。

`MemoryStore` 與 `SqlStore` 都符合 `Store` 介面 —— `tests/api.test.ts` 結尾有
`const storeContract: Store = new MemoryStore()`，讓「介面改了但實作沒跟上」在型別檢查就爆。

---

## 8. 待辦與接縫

- **EdgeOne 部署（Makers `cloud-functions` ＋ KV）**：已完成 —— `cloud-functions/` 四個入口、
  `store/kvStore.ts`＋`kvStoreFactory.ts`、`edgeone.json`（`buildCommand` 不含 `db:migrate`、
  `installCommand` 重建 lock 修 rollup 原生二進制問題）、以及 `tests/kvStore.test.ts`／
  `tests/edgeone-functions.test.ts` 都就位。要上的時候見 §5.2 與 §6.7。
- **前後端不同網域時的 CORS**：客戶端的 `VITE_API_BASE_URL`（`baseUrl`）與伺服器的 `ALLOWED_ORIGIN`
  兩個都要設，否則請求會被擋掉（本機同源，所以開發時看不到這個問題）。
- **分析事件**：`design.md` §6.8 的 `events` 表與上報還沒做（schema 也還沒建）。
- **完整名稱驗證**：`handlers.ts` 的 `sanitiseName` 目前只做最低限度清洗（去控制／零寬字元、
  夾長度）。§6.4 的完整管線（32 加權單位、NFKC、字元白名單、七層關鍵詞摺疊）是後續工作，而且
  必須**客戶端與伺服器共用同一份實作** —— 兩邊各寫一套會出現「客戶端放行、伺服器退回」的錯誤。
- **`profile/sync` 與 `profile/name`**：`design.md` §6.6 列的另外兩個端點尚未實作。目前改名只有
  「下一次提交時順便更新」，所以**改了名卻沒有刷新成績，榜上就還是舊名字**（客戶端的快取會先樂觀
  更新，但下一次抓榜會被真值蓋掉）。
- **客戶端送出的是「某一局」的成績，不是存檔合併後的 profile**：解鎖清單（`endchimerge:unlocks`）
  因此仍然只存在本機。要跨裝置合併就得有 `profile/sync`。
- **遷移的界線**：`npm run db:migrate` 是 Vercel 建置的一部分（見 §6 第 2 步），管「建表」與
  「已寫好的冪等 drop」（舊標頭欄位就是這樣刪的）；**下一次**要加欄位／索引時，要照同一個模式在
  `dialect.schema()` 補上冪等語句。規矩寫在 §6 與 §3。
