# 團團方城市（Endchi City）

《團團方城市》是選單上的第二個遊戲（`?game=citybloxx`）：在 **16×16 城市棋盤**上選地皮、選樓型，
進入工地以**定點鐘擺／左右移動吊臂 ＋ 拋物線投放**把方團團一層層疊成樓；城市總人口就是分數，
人口達標會解鎖更高級的樓型。本文件描述玩法規則、數值、介面、無障礙與程式結構。

> 入口：`?game=citybloxx`。設定與說明的文字全部走五語系（繁中／簡中／粵語／英文／日文）。

---

## 1. 操作流程

1. **選地與樓型**：棋盤上點選一格地皮 → 底部資訊卡顯示座標、圈加成、該格四隻角色 → 按「建造」開啟樓型選單，
   已解鎖的樓型可按；未解鎖的顯示所需人口並停用。
2. **工地**：吊臂擺動時點擊畫面（或按空白鍵／Enter）放下方團團。每次建造有 **3 次機會**（上限可由技能增至 5），
   疊到目標層數（摩天大廈為無盡層數，按「完工」結算）即落成；機會用盡或倒塌則失敗。
3. **已建樓宇**：點選已建成的格 → 可「重蓋」（同址重建同類樓宇，完成後比較新舊）或「搬遷」（消耗 1 枚搬遷令搬到空格）。
4. **重置整個城市**：頂欄淺紅按鈕 → 確認對話框 → 清空所有樓宇、人口、建造次數與搬遷令（不可復原）。
5. **排行榜**：頂欄右上角的獎盃鍵（與「?」、設定、音樂同排；棋盤與工地皆在同一位置）→ 首次開啟先問顯示名稱與分享同意 →
   「城市排行榜」列出全時段 Top 100 的城市人口；之後可再按獎盃直接看榜，或到設定修改名稱與分享意願。

每次建造嘗試（成功或失敗）都會自動存檔；返回鍵直接回選單，不另設五秒確認（與合成遊戲不同）。

---

## 2. 棋盤與圈加成

- 棋盤 **16×16**，座標 `(x, y)` 由 0 起；中心 2×2 格為第 1 圈，向外每圈 +1，共 8 圈。
- `ringOf(x, y, 16)`：`ceil(max(|x − 7.5|, |y − 7.5|) − 0.5) + 1`。
- 圈加成表（`ring.multipliers`，超出表長度用 `ring.floor`）：

| 圈 | 1（中心 2×2） | 2 | 3 | 4 | 5 | 6 | 7 | 8（最外） |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 倍率 | ×4.0 | ×3.5 | ×3.0 | ×2.5 | ×2.0 | ×1.5 | ×1.0 | ×1.0 |

- 棋盤每格以螢幕底色的淡黃透明疊加與圈界線（3px）標示圈層；底部資訊卡顯示八圈圖例。
- **每格固定四隻方團團**：以座標作種子（整數 hash ＋ PRNG）由 `roster` 隨機抽出 4 個**不重複**名字；
  同名冊同座標必定同結果（跨機一致）。第 `i` 層（1 起算）使用組別內第 `(i − 1) mod 4` 隻立繪。

---

## 3. 工地與落點判定

- **吊臂**：`centerX = 540`、`range = 280`、週期 **3200ms**（固定，不會越來越快）。
  - 鐘擺：`x = centerX + range · sinθ`，`bobY = −L(1 − cosθ)`（弧線擺動）。
  - 左右移動：正餘弦水平滑行。
- **投放**：方團團繼承吊臂水平速度 `vx`，沿拋物線飛向塔頂：`x_land = x0 + vx · t_fall`（`fallMs = 180`）。
  鏡頭跟隨塔頂，塔頂平面固定在設計座標 `planeAnchorY = 960`。
- **碰撞核**：只計每塊中央的圓角正方形（`artSize × coreRatio = 132 × 0.8 = 105.6`），不看角色立繪的耳、角、翼。
- **落點判定**（以偏移絕對值 `d`；邊界值歸入較佳的一級）：

| 判定 | 條件（預設值） | 單層準確率 |
| --- | --- | --- |
| PERFECT | `d ≤ 22`，落點吸附塔頂中心 | 1.0 |
| GOOD | `22 < d ≤ 52` | 0.9 → 0.7 線性內插 |
| 歪斜（Crooked） | 52 < d ≤ 80；上層只要碰撞核重疊（`≤ 105.6`）仍接住 | 0.7 → 0.4 線性內插 |
| 落空（Miss） | 超出接住範圍 | 0，扣 1 次機會 |

- **底層安全區（第一層必為 100%）**：第一層（地面）可接受落在中心左右 **±300px** 的混凝土地基平台內（平台與斜紋只畫這個寬度）。
  落在平台內一律視為 **PERFECT**（準確率 1.0、計入 PERFECT 數與全棟 PERFECT 判定），並吸附到地面中心（`x = centerX = 540`），
  底層不累積傾斜；超出平台才算落空（扣 1 次機會）。吊臂水平可達範圍約 ±296，因此正常遊玩下第一層不會落空。
- **傾斜（lean）**：PERFECT 會讓既有傾斜回復 45%；GOOD／歪斜按偏移量加傾斜（係數 0.22／0.55）；
  落空不變。`|lean| ≥ 1` 即倒塌（倒塌動畫 450ms；`prefers-reduced-motion` 時即時結算）。整棟塔的方塊保持水平貼合下層，不會整座旋轉。
- **傾斜警示動畫**：危險度 `danger = clamp(|lean| / 1, 0, 1)`；
  - 塔上方塊在 `ready`／`falling` 時依危險度震動（`render/balance.ts` 的 `trembleOffset`，疊加兩個正弦波，設計像素最大約 ±5，每層相位錯開），平衡時完全不動。
  - 方塊本體覆蓋警示色由琥珀過渡到橙，接近倒塌時轉紅（`dangerTint`：危險度 ≤ 0.05 不染色，透明度和顏色隨危險度上升至最多 0.28）。
  - **平衡計**（DOM，`role="meter"`）：直向是懸在工地右側的小卡（`.city-build__bottom` 內以 `right: -20px; top: -1122px` 換算回舞台右 16、y≈612），寬 176、標題 24／數值 34；
    PC 搬到右側資訊卡的「人口」正下方，拉寬成整欄（內寬 464，與人口區同寬），標題在左 28、穩定度在右 42，軌道高 28、游標 36，下方接樓層明細。
    水平儀軌道左紅中綠右紅，游標隨 lean 左右移動（±1 對應 43% 軌道寬），顯示距倒塌的穩定度 `round((1 − danger) × 100)%`（100% 最穩、0% 倒塌）。
    危險度 ≥ 0.35 轉「注意」琥珀色，≥ 0.7 轉「危險」紅色並脈衝外框（`prefers-reduced-motion` 停用脈衝、游標過渡與震動，色變與讀數保留）。
  - 平衡計具 `role="meter"`（`aria-valuemin=-100`、`aria-valuemax=100`、`aria-valuenow=round(lean×100)`、`aria-valuetext` 報穩定度百分比）。
- **機會**：每棟樓預設 3 次；落空扣 1 次，用完即失敗。免死金牌生效期間落空不扣機會、傾斜被夾在危險上限 0.99 內。
- **樓層明細**：工地右下／右欄顯示「樓層明細」：當前層與下方最多 9 層的準確率百分比與住戶數（最新一層在最上）。
  住戶數按各層準確率比例分配總人口（最大餘數補齊，各層總和等於總人口）；第一層永遠顯示 100%。

---

## 4. 樓型、人口與解鎖

```
單層準確率 a_i ∈ (0, 1]
該棟人口 = round( Σa_i × floors^0.5 × base × (1 + perfectCount / 5) × ringMultiplier × (allPerfect ? 1.2 : 1) )
城市總人口 = Σ 場上所有已建成樓宇的人口
```

| 樓型 | 設計鍵 | 層數 | `base` | 解鎖人口（峰值） | 市中心全 PERFECT 人口 |
| --- | --- | ---: | ---: | ---: | ---: |
| 公寓 | `apartment` | 10 | 2.2 | 0 | 1,002 |
| 住宅區 | `residential` | 20 | 2.325 | 2,000 | 4,991 |
| 大廈 | `mansion` | 30 | 3.625 | 8,000 | 20,014 |
| 高樓 | `highrise` | 40 | 3.425 | 20,000 | 37,431 |
| 摩天大廈 | `skyscraper` | 無盡 | 3.0 | 50,000 | 100 層 302,400；200 層約 1,669,903 |

- 各圈倍率下的人口（全 PERFECT）：公寓 ×4／×3.5／×3／×2.5／×2／×1.5／×1 = 1,002／877／751／626／501／376／250。
- **解鎖只看峰值人口 `peakPopulation`**：人口回落（例如搬遷到低倍率圈、重蓋成較差樓宇）不會收回已解鎖樓型。
- 全棟每層皆 PERFECT 時，結算與展示加上頂樓管理員造型（純視覺）並套用 ×1.2 人口加成。
- 第一層（地基層）的單層準確率固定為 `a_1 = 1.0`（落在 ±300 地基平台內即計 PERFECT），因此人口公式中的
  `Σa_i`、`perfectCount` 與 `allPerfect` 都會包含第一層。
- 調參寫在 `public/config/citybloxx.json`；`core/config.ts` 逐欄驗證並 fallback（例如 `perfectTol < goodTol < crookedTol ≤ groundSafeHalfWidth`、`collapse.ms ≤ 600`、`roster.length ≥ 4`）。

---

## 5. 模式、技能與設定

### 5.1 玩法模式

| 模式 | 技能 | 吊臂移動 |
| --- | --- | --- |
| 傳統模式（`traditional`） | 無技能點與技能 | 固定鐘擺 |
| 新模式（`new`，預設） | 每成功放置 5 層獲得 1 技能點（只限本次建造） | 可切換鐘擺／左右移動 |

模式切換在**下一棟樓**生效（建造中開設定更改不影響當前這棟）。設定頁（齒輪）提供玩法模式、吊臂移動、
落點預判輔助、語言；所有選項存於 `endchimerge:citybloxx:prefs`（語言沿用共用偏好）。

### 5.2 三項技能（新模式）

| 技能 | 效果 | 備註 |
| --- | --- | --- |
| 免死金牌 | 10 秒內落空不扣機會、不觸發倒塌 | 傾斜被夾在安全範圍內；期間仍會落空、不計分 |
| 校正三層 | 最新 3 層設為 PERFECT 並對齊其下錨定層（不足 4 層時以地面中心為錨） | 重算整棟 lean |
| 補充機會 | 機會上限 +1（最多 5）並把剩餘機會補滿 | 上限已達 5 時只補滿；已滿則不可用 |

技能點只限該次建造；每次建造開始時重置為 0。

### 5.3 重蓋、搬遷與重置

- **重蓋**：只能重蓋同址、同樓型；完成後 `boot.ts` 先暫存新舊紀錄並開啟比較視窗（樓層、準確率、PERFECT、人口）。
  「保留舊樓」不改城市；「覆蓋新樓」以 `city.replaceBuilding()` 寫入；重蓋失敗保留舊樓。每次重蓋都計一次建造嘗試。
- **搬遷**：每建造 5 次（成功或失敗皆計）獲 1 枚搬遷令；搬遷消耗 1 枚，只能搬到空格，樓宇樓層／準確率／Perfect 不變，
  人口按新格圈加成重算、峰值人口重算。已進入搬遷模式時，來源格橙色虛線、所有空格青色框；點其他樓宇顯示提示。
- **重置整個城市**：確認後 `city.newCity()` 清空所有狀態、存檔並重設選取／搬遷模式／棋盤視角。

### 5.4 排行榜

- **入口**：頂欄右半部的圓形獎盃鍵（與「?」、設定、音樂同為 96×96、間距 24；位置 `right: 404px; top: 44px`）；
  棋盤畫面用 `boardScreen.ts` 的按鈕，工地畫面用 `boot.ts` 的按鈕，兩者同位置、開啟同一個榜面，開啟時工地會暫停推進。
- **榜面**：`城市排行榜` 單一榜，全時段 Top 100，依 `score`（城市總人口）排序；列顯示名次、名字／#號、人口、
  工作階段時長、記錄時間，底部顯示自己的名次或超越百分比。沒有分頁與模式篩選（城市只有一套人口公式）。
- **首次詢問**：第一次按獎盃先開「發布你的成績」彈窗（沿用 `ui/publishPrompt.ts`）：填顯示名稱、勾選同意分享後
  立即上載並開榜；按「之後再說」／Esc／點背景都算問過，之後再到設定改。名稱、分享意願、詢問紀錄沿用共用鍵。
- **資料**：後端 `game=citybloxx` 獨立榜、`mode=new`（城市的傳統／新模式只影響吊臂移動，人口公式相同，不拆榜）。
  提交欄位：`score` = 城市總人口、`merges`／`drops` = 全城累計樓層、`maxCombo` = 全城累計 PERFECT 層數、
  `durationMs` = 本次開頁後的遊玩秒數。城市於開頁、成功落成、重蓋覆蓋成功、搬遷成功後呼叫
  `recordCityScore()`，只升不降；榜面只顯示人口，其餘欄位僅供伺服器合理性檢查。
- **離線／失敗**：上載失敗不影響遊戲；下次刷新或重新開頁時補送。憑證在開頁時鑄造（`beginRun()`），
  非同步回來時若已有待送成績會自動補送（`remoteLeaderboard.beginRun`）。
- **本機紀錄**：`endchimerge:citybloxx:profile` 與合成遊戲的 `endchimerge:profile` 分開；顯示名稱、分享意願、
  發布詢問與裝置碼則與合成遊戲共用，設定彈窗的「排行榜」一欄同樣使用 `createPublishFields`。

### 5.5 傾斜警示與平衡計

- **危險度**：`balanceState(lean)` 回傳有號比例 `ratio = clamp(lean, -1, 1)`、危險度 `danger = |ratio|`、
  穩定度 `stability = round((1 − danger) × 100)` 與分級 `safe / warning（≥ 0.35）/ danger（≥ 0.7）`。
- **方塊回饋（Canvas）**：`render/site.ts` 依危險度替塔上每層加上 `trembleOffset()` 的微震與 `dangerTint()` 的警示染色；
  平衡時兩者皆為零，不會影響塔身水平貼合。`prefers-reduced-motion` 時震動為 0，只保留染色。
- **平衡計（DOM）**：`ui/buildScreen.ts` 建立 `role="meter"` 的 `.city-balance` 卡片（置於 `.city-build__bottom` 內、`pop` 之後），
  每幀更新游標位置、百分比、`data-tier` 與 ARIA 數值；五語系文案 `city.build.balance`、`city.build.balanceAria`。
  直向維持 176 寬的懸浮小卡；PC 為人口下方全寬（464）區塊，字體與軌道放大，不遮蓋其他 HUD。
  平衡計顯示的穩定度只由目前 `lean` 換算，未把尚未落下的方塊計入。

---

## 6. 版面、縮放與無障礙

- **舞台**：手機直向 **1080×1920** 設計座標；寬螢幕（寬 ≥ **900**、高 ≥ 500 且寬 > 高 × 1.2）切換 **1920×1080 PC 版面**
  （棋盤在左、統計與資訊卡在右，工地為置中場景加左右 HUD 欄）。舞台以 `--city-scale` 等比縮放。
  縮放後舞台**設計寬度會擴至 `viewportWidth / scale`**（高度保持 1080／1920），令視窗比設計稿更寬時仍填滿左右、
  不留兩側空白；多出的寬度在 PC 版平均分給左右兩欄（棋盤與右欄同步位移），直向版把統計／資訊卡拉寬、棋盤置中，
  工地 Canvas 也同步加寬背板（`BuildScreen.viewWidth`），世界保持 1080 座標置中，天空、天際線與地面延伸至兩側。
- **PC 工地版面**：左欄目標卡下方依序為準確率（置中）、「吊臂」按鈕（置中於左欄中心 x=328，與上下各留 35／101 的間距）、
  按鈕下方提示 `city.build.motionHint`（說明可隨時切換吊臂移動；直向不顯示）、技能卡（三顆技能間距 20）；
  右欄資訊卡由「機會 → 提示 → 人口 → 平衡計（全寬）→ 樓層明細」組成；無盡樓的「完工」鍵在左欄技能卡下方，不與右欄重疊。
- **棋盤縮放平移**：滾輪／雙指 pinch 縮放 1×–3×、拖曳平移（移動 > 6px 抑制誤點擊）；施工畫面不開放縮放。
- **提示**：棋盤預設卡、工地提示（首次投放前提示操作，之後改為 PERFECT／傾斜提醒）、PC 吊臂鍵下方的切換提示、
  重蓋／搬遷按鈕的 title 說明；
  「?」按鈕開啟完整遊戲說明（基本玩法、人口與加成、重蓋搬遷與棋盤操作、模式與設定；不含製作緣由，沿用作者／音樂／版權段落）。
  說明內已寫明第一層必為 100%、傾斜震動染色與平衡計。
- **無障礙**：棋盤格有座標／樓型／樓層 `aria-label` 與 `aria-selected`；樓型選單有 dialog 語意、
  `aria-labelledby`、Esc 關閉與焦點還原；結算卡有 dialog 語意與 Esc 關閉；機會區以 `role=status` 報剩餘次數；
  平衡計為 `role="meter"` 並以 `aria-valuetext` 報出穩定度百分比；
  排行榜鍵 `aria-label` 為「排行榜」，榜面為 dialog、Esc／點背景關閉並把焦點還原到獎盃鍵（與合成遊戲榜一致）；
  棋盤可鍵盤操作按鈕、工地可用空白鍵／Enter 投放；`prefers-reduced-motion` 停用晃動、震動、脈衝、閃光與倒塔動畫，
  保留警示染色與平衡計讀數。

---

## 7. 存檔

| 鍵 | 內容 |
| --- | --- |
| `endchimerge:citybloxx:city` | 城市快照：`version`、樓宇清單（位置、樓型、樓層、準確率總和、PERFECT 數、是否全 Perfect）、`attempts`、`moveTokens`、`peakPopulation` |
| `endchimerge:citybloxx:prefs` | 城市偏好：`aimPreview`、`gameMode`、`motion` |
| `endchimerge:citybloxx:profile` | 城市自己在排行榜的本機紀錄（最高人口、時長、樓層數、PERFECT 數；只升不降） |
| `endchimerge:preferences` | 共用偏好：語言、音樂靜音（沿用選單與合成遊戲） |
| `endchimerge:player-name`／`share-score`／`publish-prompt`／`device-id` | 與合成遊戲共用的玩家設定（顯示名稱、分享同意、首次詢問紀錄、裝置身分） |

壞檔或舊版快照退回空城市；寫入失敗（例如無痕模式配額）不影響遊戲進行。

---

## 8. 程式結構

```
src/city/
  boot.ts              入口：載入 config／品牌、建立舞台與所有畫面、rAF、暫停條件、i18n 與偏好訂閱
  design.ts            兩個舞台尺寸、版面矩形、工地幾何
  core/
    config.ts          CityConfig 型別、預設值、逐欄驗證
    mode.ts            玩法模式與吊臂移動選項、motionForMode
    cells.ts           ringOf、ringMultiplier、cellGroup（座標 hash）
    crane.ts           cranePose（鐘擺弧線／左右滑行）、craneSwingPhase
    projectile.ts      landingX、flightAt（拋物線）
    landing.ts         classifyLanding、landedX、accuracyFor、settleLean、isCollapsed
    tower.ts           TowerSession：落點、lean、機會、技能點、三技能、倒塔與完工
    score.ts           buildingPopulation、maxBuildingPopulation
    city.ts            City：樓宇清單、總人口、峰值、解鎖、搬遷令、重蓋／搬遷／重置、快照驗證
    store.ts           本機存檔與偏好
    leaderboard.ts     城市排行榜映射：cityLeaderboardRun、城市 profile 鍵、固定 mode=new
  render/
    assets.ts          角色立繪載入與 pixelated 設定
    balance.ts         balanceState、trembleOffset、dangerTint（危險度分級、震動與警示色）
    site.ts            工地 Canvas：背景、吊臂、方團團、塔身（水平貼合）、傾斜、警示震動／染色、預判、拋物線、倒塔；寬舞台置中與兩側延伸
  ui/
    stage.ts           舞台縮放與直向／桌面版面切換
    boardScreen.ts     頂欄、棋盤 DOM、地圖手勢、資訊卡、樓型選單、搬遷模式
    boardView.ts       棋盤縮放／平移純計算（zoomAt、panBy、normalizeView）
    buildScreen.ts     工地 HUD：目標、統計、吊臂切換與提示、技能、機會、人口、樓層明細、平衡計（PC 全寬）、完工；Canvas 背板寬度自適應
    compare.ts         重蓋比較視窗
    result.ts          結算／失敗卡
    settings.ts        城市設定彈窗
    help.ts            城市說明彈窗（重用 ui/help.ts 外殼）
    leaderboard.ts     城市排行榜彈窗（沿用 .leaderboard 外觀、單一人口榜、Esc／焦點還原）
src/styles/city.css    全部城市樣式（含桌面版、無障礙與排行榜彈窗覆寫）
public/config/citybloxx.json  城市數值配置
tests/city.*.test.ts   純邏輯、版面與說明章節測試
```

- **依賴方向**：`core/` 不碰 DOM；`render/` 只讀狀態；`ui/` 以 DOM／事件呼叫 `core` 的 session 或 `boot.ts` 回呼。
- **共用**：`ui/confirmDialog`、`ui/backToMenu`、`ui/music`、`ui/notice`、`ui/icons`、`ui/help`、`ui/publishPrompt`、`ui/publishFields`、`ui/leaderboard` 樣式、`ui/dom`、`core/configLoader`、`i18n`、`game/remoteLeaderboard`。
- **排行榜**：頂欄獎盃鍵在棋盤由 `boardScreen.ts`、在工地由 `boot.ts` 建立（`right: 404px; top: 44px`），與「?」、設定、音樂同排。
  資料層用 `createRemoteLeaderboard({ game: 'citybloxx', mode: 'new', ... })`；後端以 `game` 分流獨立榜與
  profile，合理性檢查對城市走 `checkCityRationality`（累積存檔、無單局冷卻／時長下限），詳見 `docs/backend.md`。

---

## 9. 測試與限制

- 單元測試覆蓋：判定／lean／倒塌、底層必為 PERFECT、固定鐘擺與拋物線、圈層、解鎖、人口校準、三技能、重蓋比較、搬遷、存檔、
  平衡計分級／震動界限／警示染色（`tests/city.balance.test.ts`）、
  排行榜映射（`tests/city.leaderboard.test.ts`）、後端城市合理性（`tests/api.test.ts`）、版面矩形、縮放平移、說明章節完整性；
  指令：`npm test`（全套）或 `npx vitest run tests/city.*.test.ts`。
- 已知限制：真機雙指 pinch 只以合成 PointerEvent 驗證；手機每格約 21px，詳細數值建議放大棋盤或使用 PC 版面查看。
- 方團團立繪沿用專案既有角色素材；新增角色只需在 `public/config/citybloxx.json` 的 `roster` 追加名字，
  新名字會改變部分格子的四人組合（屬預期行為）。
