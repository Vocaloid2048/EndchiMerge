# 掛機模式（`?game=idle`）

《方團團：團圓遠征》的介面與美術。玩法邏輯在 `src/idle/core/`（純函式），存檔在 `src/idle/save/`，設定檔在 `public/config/idle/`。

## 入口與外殼

| 檔案 | 作用 |
| --- | --- |
| `src/idle/boot.ts` | 載入畫面（章節背景＋主視覺）→ 載入品牌與設定 → `createIdleApp()` |
| `src/idle/ui/app.ts` | 頂欄資源（圖示膠囊）、左／底分頁（圖示＋文字）、右側小隊與產出卡、離線回歸模態框 |
| `src/idle/ui/context.ts` | 分頁清單、控制器與模態框介面 |
| `src/styles/idle.css` | 響應式版面；≥900px 橫向為三欄（左導航／中央畫面／右側資訊），手機為底欄分頁 |

- **滿版背景**：`.idle-backdrop` 鋪滿整個 `.idle-app`，圖源是當前章節的 `chapter_<n>.webp`（`backdropImg.src` 隨進度更新）；遮罩刻意調淡（0.52／0.78），讓章節背景看得見。
- **導覽列溢出**：分頁放不下時，`fitNav()` 從尾端逐一把分頁收進「更多」，`showOverflowMenu()` 以彈窗列出。桌面三欄時整列放得下 ⇒ 看不到「更多」；手機底欄放不下 ⇒ 尾端摺進「更多」。
- **頂欄圖示垂直置中**`.idle-top` 的圖示與文字同一列置中；圖示一律用 **vector 線稿**（見「美術與圖示」）。

## 分頁（`src/idle/ui/context.ts` 的 `IDLE_TABS`）

| 分頁 | 畫面 | 內容 |
| --- | --- | --- |
| 戰鬥 | `screens/battle.ts` | 圖像化舞台、舞台右上工具列（回合數／自動推關／自動首領／挑戰首領／跳過）、右欄戰力與每分鐘產出 |
| 隊伍 | `screens/team.ts` | 左側角色池（四欄卡片、排序、篩選）、右側 4 個出戰格（拖曳換位、快速編隊草稿） |
| 角色 | `screens/roster.ts` | 左側角色網格／中立繪／右數值技能養成＋穿戴裝備 |
| 抽卡 | `screens/gacha.ts` | 指定 3★ 池、範圍池（五選）、保底計數、抽 1／10 |
| 裝備 | `screens/gear.ts` | 持有裝備列表（標示穿戴者）、合成、強化、突破、分解 |
| 圖鑑 | `screens/compendium.ts` | tab bar 切換「圖鑑」（角色圖鑑、首領圖鑑）／「成就」 |
| 科技 | `screens/tech.ts` | 四分支卡片樹（離線／攻擊／生命／掉落） |
| 設定 | `screens/more.ts` | 二周目、設定（速度／自動推關／自動首領／語言）、重置存檔、非官方聲明 |

**沒有獨立的「派遣」分頁**：派遣已併入戰鬥（自動推關與自動首領）與離線結算。
**成就不在「設定」裡**：改放在圖鑑的第二個分頁（`src/idle/ui/achievements.ts`）。

## 角色網格（`src/idle/ui/chargrid.ts`）

隊伍頁與角色頁共用同一顆元件，桌面每列 4 張卡（`.idle-cgrid__grid`）。左欄在桌面固定 330px，單卡約 73px 寬。

- 卡片內容：立繪（稀有度框）、屬性圖示、等級、名稱、戰力；已在隊伍者右上角有 (X)。
- **排序**（`.idle-cgrid__sortselect`）：戰力／等級／稀有度／解鎖順序。**已在隊伍的角色永遠排最前面**，其次才依排序鍵。
- **篩選**改為**下拉面板**（`.idle-cgrid__filtertoggle` ＋ `.idle-cgrid__filterpanel`）：屬性、定位、是否已穿裝備三組 chip 收在按鈕下方，**行內展開**（不用浮層，避免被捲動容器裁掉）；點面板外自動收合，篩選中數量顯示在按鈕上的徽章。切換 chip 只重建網格、不重畫整頁。
- **在隊伍中的角色不會被篩走**；取消其隊伍位置後若不符條件即消失。
- 篩選與排序是模組層級狀態（`resetCharGridFilters()` 可重設），切換分頁不會清掉。

## 隊伍

- 4 個出戰格（`TEAM_SIZE = 4`），最少 1 人；空格顯示「＋」。
- **快速編隊（草稿制）**：隊伍頁右上角的「快速編隊」按鈕與手動點卡都是同一套草稿。
  - 「快速編隊」按鈕：一次湊滿最強的四位（`quickTeam()`），結果仍寫進草稿，可再手動調整。
  - 點角色卡 → 補進**第一個空格**；已入草稿的角色再點一次 → 該格清空但**位置保留**，下一隻選的角色自動補回那格。
  - 草稿存進存檔時仍壓成緊湊的 `save.team: string[]`（`commitDraft()`）。
  - 草稿清空到 0 人時不寫入，提示 `idle.team.minOne`。
- **移出隊伍有兩個入口**：角色卡右上角的 (X)（`.idle-cgrid__remove`）與出戰格右上角的 (X)（`.idle-teamslot__remove`）。
- 已出戰的格子可**拖曳互換**（HTML5 drag/drop），互換的是草稿位置。
- 隊伍編輯都在 `src/idle/core/player.ts`（`assignTeamSlot`／`removeTeamSlot`／`swapTeamSlots`／`quickTeam`）。

## 角色頁

- 三欄：左側角色網格（篩選排序）、中間大立繪與角色資料、右側數值／技能／養成。
- **穿戴裝備**（`.idle-roster__gear`）：5 個裝備欄位（`EQUIP_SLOT_IDS`），未穿戴時是空欄位；已穿戴者可直接強化／突破／洗詞條／脫下（`src/idle/ui/gearpanel.ts`，與「裝備」頁共用元件）。

## 戰鬥舞台

- `src/idle/ui/screens/battle.ts` 的 `.idle-stage` 是常駐舞台（`container-type: inline-size`）：
  - `.idle-stage__bg`（章節背景 WebP，滿版填滿）＋ `.idle-stage__fx`（屬性粒子）＋ 上下漸層；
  - 左方 4 名出戰角色 `.idle-unit`（2×2 交錯、角色立繪、名字／Lv／屬性徽章、血條、氣力條、浮字層）；
  - 右方普通關為 3 隻屬性小怪 `.idle-mob`（SVG）＋ `×小怪數`，小怪戰中為單隻 `.idle-mobwrap--fight`（含 `.idle-mob__hp` 血條），首領關為 `.idle-boss`（立繪＋護盾條）；
  - 首領 HUD `.idle-bossbar`（血條、護盾條、蓄力讀條）疊在舞台上方中央；
  - 動效由 `src/idle/ui/anim.ts` 的 `floatText`／`callout`／`lunge`／`hit`／`glow`／`wobble`（Web Animations API）負責；橫幅最多同時三道（`callout()` 會擠掉最舊的）。
- **舞台右上工具列**（`.idle-stage__tools`）：回合數、**自動推關**與**自動首領**兩個圓形 icon 開關（`aria-pressed`）、**挑戰首領**按鈕、**跳過**按鈕（僅演出中出現）。容器 ≤720px 時橫幅與工具列各佔一行，不會互相蓋住。
- **沒有戰鬥記錄、沒有速度鍵、沒有全域「跳過戰鬥動畫」開關**：演出一律照跑，跳過只由使用者在戰鬥中自行按。
- **小怪戰演出（壓縮蒙太奇）**：引擎把每隻小怪的戰鬥事件記下（`StageSimResult.mobResults`），UI 合併成一段蒙太奇（`buildMontage()`，回合數上限 `MOB_MONTAGE_ROUNDS = 34`，超出抽樣），每回合 `MOB_ROUND_MS = 130` 毫秒（首領仍是 620 毫秒）。演出含扣血、技能橫幅、充能條、小怪血條與死亡淡出，**小怪部分不省略動畫**。
- 自動推關：`autoPushLoop()` 逐關推進，推進前先播小怪蒙太奇；`prefers-reduced-motion` 時直接結算。
- 自動首領：`autoBoss` 開啟時，通關普通關後直接挑戰該章首領；線上可手動挑戰，離線也照打。
- **打不過首領**時：結果卡按鈕是「取消」(`idle.battle.dismiss`)。取消會收起結果卡、設 `bossBlocked`、**保留自動挑戰開關但不再重試**，畫面改顯示正在刷的普通關（`.idle-battle__titletext` 顯示「刷第 N 關」）。
  - 舞台右上角出現「挑戰首領」按鈕（`.idle-stage__bossbtn`），手動點它會解除封鎖並開打；戰力夠了（`simulateCurrentStage()` 判定可勝）也會自動解封。
- **戰力不足**（普通關打不過）時：**不中斷自動推關**，改為刷已通關的最高關卡（`powerBlocked` 狀態）：
  - 標題改為「戰力不足，無法推進」，舞台顯示正在刷的關卡，下方常駐提示卡（`.idle-battle__blocked`）說明打不過哪一關、正在刷哪一關。
  - 提示只跳一次（`idle.battle.blocked`），之後由刷怪迴圈持續入帳。
  - 隊伍變強後自動恢復：刷怪迴圈每 0.5 秒複查一次下一關；離開分頁時則在回到戰鬥頁時（`resumeAuto()`）複查並重新推關。
  - **不可重入**：`scheduleAutoPush()` 遇 `farmStalled` 直接返回，受阻時不會反覆重啟迴圈（否則會變成每秒數十次的全畫面重繪熱循環，畫面會點不動）。
- **右欄**（`.idle-side`，只在戰鬥頁出現）：出戰小隊與戰力、**每分鐘預計產出**、**屬性相剋圖示列**（`.idle-attricons`，只有圖示、沒有背景與文字說明）。**沒有關卡資訊卡**。
- **每分鐘產出**（`src/idle/core/player.ts` 的 `yieldPerMinute`）是**確定值**，不是隨機抽樣：以 `farmPlan()`（可刷的最高普通關之模擬通關秒數 × 每次獎勵）推算每分鐘收益；刷怪時的收益按**實際經過時間**換算（`elapsed / plan.seconds`），所以卡片數字與實產一致（誤差來自結算取整）。
- 結果：`.idle-stage__result` 疊在舞台上（桌面）；容器 ≤640px 時由容器查詢改為流落舞台下方。獎勵以圖示 chip，掉落（武器／飾物／碎片／命座）以卡片顯示。

## 進度與角色解鎖

- 初始只有**管理員**一人、10 張抽卡券、管理員專屬武器與少量備用裝備。
- **難度曲線**：`stageEnemyMultiplier()` 每章 ×10、章內 `1 + 0.05 × (s − 1)`；`stageEnemyAtkMultiplier()` 每章 ×3（生存力校準）。`stages.chapterAdjust` 逐章微調（未設定的章＝1）：
  - **第一章 ×0.7**（新手章）：單人「管理員」Lv.1 就能 100% 打完第一章，含第一章首領（原本是 50/50 的擲硬幣）。
  - **第二章 ×1.2**：單人隊伍到此為止（0% 通關），必須抽卡補隊伍、強化角色或換裝備。
  - 第三章起維持原本的每章 ×10；四人參考隊伍仍打通 100 關（`npm run idle:sim` 報告全 PASS）。
- **第二章首領首通**贈送**佩麗卡**與**陳千語**（`CHAPTER_TWO_GIFTS`），記在 `save.gifts`。
- 離線結算（`settleOffline()`）會自動推普通關、自動打首領，拿不到就停在該首領前反覆刷前一關。
- 離線回歸模態框列出：離線時長、推到的關卡、自動通關的首領數、贈送的角色、收益結算。
- **重置進度**（設定頁「清除本機存檔」）：`ctx.resetSave()` 先設 `resetting` 旗標再 `store.clear()`，避免 `pagehide`／`visibilitychange` 的 `flush()` 把舊存檔寫回去。

## 美術與圖示

- `src/idle/ui/icons.ts`：**vector 線稿圖示**。24×24 viewBox、`fill="none" stroke="currentColor" stroke-width="1.7"`，不用點陣、無外部圖示套件。內含：
  - `attrIcon(id)`：8 屬性圖示（焰／霜／霆／嵐／潮／巖／曦／黯），顏色取 `ATTRIBUTE_PALETTE`；
  - `resourceIcon(kind)`：金幣、經驗、精華、素材、抽卡券、碎片、通用碎片、科技點；
  - `tabIcon(tab)`：分頁圖示（戰鬥／隊伍／角色／抽卡／裝備／圖鑑／科技／設定）；
  - `slotIcon(slot)`、`uiIcon(name)`：裝備欄位與介面圖示。
- `src/idle/ui/attricons.ts`：屬性相剋圖示列（隊伍屬性與目標屬性會高亮），**取代原本的圓環圖**。
- `src/idle/ui/scene.ts`：`chapterBgUrl()`、`bossArtUrl()`、`attrBadge()`、`buildParticles()`、`buildMobSprite()`（依屬性上色、四種耳角變體）。
- `src/idle/ui/format.ts`：文字與數字格式化；大數用**萬／億**（不使用科學記號）。
- 立繪：角色用既有的 `public/assets/character/<名>_img.webp`（512×512 透明）。
- 首領：`public/assets/idle/boss/boss_1..10.webp`（512×512 透明，內容 ≤440px、腳底約 y=491）。**暫不進版控**（`.git/info/exclude`），重畫規格見 `docs/idle-boss-art.md`。
- 背景：`public/assets/idle/bg/chapter_1..10.webp`（1280×720 WebP）。
- 首領與背景為 ImageGen 生成；小怪、粒子、圖示為程式 SVG。若替換圖片，維持相同檔名即可，`tests/idle.assets.test.ts` 會檢查十組檔案存在與非空。

## 測試

- `npx vitest run tests/idle.*.test.ts`：引擎、設定、離線、玩家操作、美術資產、文字格式。
- `npx tsc -b`、`npm run build`。
- `npm run idle:sim`：難度／節奏報告（參考隊伍 ×10/章、100 關可通關、離線效率、抽卡期望）；改平衡後必跑。
- 手動：`npm run dev`（Node 22）→ `/?game=idle`；戰鬥速度與自動開關在「設定」頁，跳過在戰鬥中按。
