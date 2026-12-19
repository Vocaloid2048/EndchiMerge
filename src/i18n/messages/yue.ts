/**
 * 粵語（書面粵文）字典。
 * Cantonese, in written colloquial form.
 *
 * 短標籤（設定、排行榜、取消）港人本來就通用，所以與繁中一致；**分別在句子** —— 這裡用
 * 「嘅／咗／唔／係／喺／畀／嚟」等粵文寫法，讀起來是講出來的中文，而不是標準書面語。
 * Short labels are the same as Traditional Chinese because that is what Hong Kong software
 * already uses; the difference shows up in **sentences**, written the way Cantonese is spoken
 * (`嘅` / `咗` / `唔` / `係` / `喺` …).
 */

import type { Messages } from './zh-Hant';

export const yue: Messages = {
  'common.cancel': '取消',
  'common.close': '閂',
  'common.save': '儲存',

  /* 設計稿標籤 / Mock labels（「下一隻」用粵語量詞，其他地方亦作「兩隻方團團」） */
  'label.score': '分數',
  'label.bestTry': '最高紀錄',
  'label.merged': '合成次數',
  'label.duration': '時長',
  'label.next': '下一隻',
  'label.combo': 'COMBO',
  'label.skillList': '技能表',
  'label.meltingList': '圖鑑',
  'label.meltingHint': '想玩其他模式？請去設定度轉。',
  'mode.new': '新玩法',
  'mode.traditional': '傳統模式',
  'label.gameOver': '遊戲結束',
  'label.newBest': '新紀錄',
  'label.best': '最高紀錄',
  'label.statSuffix': '：',

  'chrome.toolbar': '工具列',
  'chrome.canvas': '遊戲容器：撳方向鍵瞄準、空白鍵投放，或者用滑鼠撳落去投放。方團團會跌喺度同埋合成。',
  'chrome.music': '音樂開關',
  'chrome.musicMute': '熄音樂',
  'chrome.musicUnmute': '開音樂',
  'chrome.spMeter': '技力',

  'toolbar.leaderboard': '排行榜',
  'toolbar.workshop': '創意工坊（即將推出）',
  'toolbar.help': '遊戲說明',
  'toolbar.settings': '設定',
  'toolbar.restart': '再嚟過',

  /* ── 結算覆蓋層 / Game-over overlay ────────────────────────────── */
  'gameOver.aria': '遊戲結束',
  'gameOver.playAgain': '再玩多次',

  /* ── 重新開始確認 / Restart confirmation ────────────────────────── */
  'restart.title': '真係要重新開始？',
  'restart.message': '呢局嘅分數同埋進度都會重置，確定要再嚟過嗎？',
  'restart.confirm': '再嚟過啦！',

  /* ── 排行榜彈窗 / Leaderboard popup ────────────────────────────── */
  'leaderboard.title': '排行榜',
  'leaderboard.subtitle': '全時段 · Top {limit}',
  'leaderboard.close': '關閉排行榜',
  'leaderboard.loading': 'Load緊…',
  'leaderboard.emptyShare': '宜家仲未有記錄 —— 快啲玩返局先啦！',
  'leaderboard.emptyNoShare': '由於未開分享，所以你嘅分數唔會Upload上去。',
  'leaderboard.unnamed': '（未命名）',
  'leaderboard.comboValue': '{value} 連',
  'leaderboard.mergesValue': '{value} 次',
  'leaderboard.self':
    '你嘅最佳：{value}（{score} 分）· 第 {rank} 名，共 {total} 位玩家',
  /* 100 名之後唔報名次，改報超越咗百分之幾嘅玩家。 / Past #100 no rank is shown, only the share of players beaten. */
  'leaderboard.selfBeats':
    '你嘅最佳：{value}（{score} 分）· 超越 {beats}% 嘅玩家（共 {total} 位）',
  'leaderboard.tab.score': '最高分數',
  'leaderboard.tab.combo': 'COMBO 數',
  'leaderboard.tab.merges': '合成數',
  'leaderboard.modeFilter': '模式篩選',
  'leaderboard.mode.all': '所有模式',
  'leaderboard.mode.new': '新玩法',
  'leaderboard.mode.traditional': '傳統模式',

  /* ── 發布欄位 / Publish fields ─────────────────────────────────── */
  'publish.name': '顯示名稱',
  'publish.namePlaceholder': '點稱呼？',
  'publish.units': '{used} / {max} 字元',
  'publish.consent': '同意將我嘅成績Upload上去排行榜度',

  'nameError.empty': '請輸入名稱（至少 1 個字）',
  'nameError.charset': '唔接受特殊符號，只接受中英文、數字、空格同 \"_\" \"-\" \".\"',
  'nameError.tooLong': '嗰名太長（上限 {max} 字元；中文字佔 2 個字元）',

  'publishPrompt.title': 'Upload 你嘅成績',
  'publishPrompt.message': '喺度打返個名先，同意咗分享之後，你嘅成績先會Upload上去排行榜；如果想改嘅話可以去設定頁更改。',
  'publishPrompt.skip': '遲啲先',

  'skillHint.discard': '當棄即棄：揀隻唔要嘅方團團',
  'skillHint.fate_swap': '命運互換：揀兩隻方團團交換位置',
  'skillHint.ascend': '一步登天：揀隻要升級嘅方團團',
  'skillHint.generic': '揀方團團',
  'skillHint.counter': '{base}（{selected}/{total}）・撳空白地方取消',

  'skillBar.cumulative': '累計用咗技力',
  'skillBar.uses': '累計用咗技能',
  'skillBar.free': '免',
  'skillBar.ariaCumulative': '{name}（累計用咗技力 {spent}/{threshold}，免費）',
  'skillBar.ariaCumulativeUses': '{name}（累計用咗技能 {uses}/{threshold}，免費）',
  'skillBar.ariaCost': '{name}（要 {cost} 技力）',
  'skillBar.ariaLocked': '{name}（未解鎖）',
  'skillBar.used': '已用過',
  'skillBar.ariaUsed': '{name}（呢局已經用過，唔會再解鎖）',

  /* ── 技能說明 / Skill guide ────────────────────────────────────── */
  'skillGuide.open': '技能說明',
  'skillGuide.title': '技能說明',
  'skillGuide.close': '閂咗技能說明',
  'skillGuide.groupPaid': '{cost} 點技力',
  'skillGuide.groupSpecial': '特殊技能',
  'skillGuide.cost': '要用 {cost} 點技力',
  'skillGuide.costSpecial': '特殊技能',
  'skillGuide.unlockSp': '技力夠就撳得，用咗即刻鎖返。',
  'skillGuide.unlockSpent': '呢局累計用左 {threshold} 點技力就解鎖。',
  'skillGuide.unlockUses': '呢局累計施放 {threshold} 次技能就解鎖。',
  'skillGuide.media': '示意圖／動畫',
  'skillGuide.desc.discard':
    '撳一粒方團團，直接掟出容器，唔合成亦唔計分。用嚟清走擋路嘅低級粒，或者幫大粒騰位。',
  'skillGuide.desc.ascend':
    '撳一粒方團團，將佢升一級，前提係下一級已經解鎖過。升級唔計分、唔計連擊，亦都唔會畀技力。',
  'skillGuide.desc.protocol_float':
    '短時間內全場方團團一齊向上浮，以溢位線下面做天花板。堆到就爆嘅時候喘返一口氣。',
  'skillGuide.desc.scramble':
    '將全場方團團嘅位置隨機調亂。用嘅係本身已經有嘅落點，所以唔會幾粒疊埋一齊爆開。',
  'skillGuide.desc.combo_grace':
    '跟住落嘅 {drops} 次就算冇合成，連擊都唔會斷。同一時段再施放嘅話，淨係會reset做 {drops} 次。',
  'skillGuide.desc.shake':
    '容器左右搖，搖散個堆，等啲方團團重新落位。搖緊嘅時候唔可以投放。',
  'skillGuide.desc.reshuffle':
    '清空容器，再重新落 {count} 粒已解鎖嘅方團團。',
  'skillGuide.desc.fate_swap':
    '撳兩粒方團團，交換佢哋嘅位置同速度，順手輕輕推開壓住新位置嘅鄰居。要揀兩個唔同嘅目標。',
  'skillGuide.desc.shrink_all':
    '全場方團團一律縮到同一個尺寸。本身細過呢個尺寸嘅唔受影響，之後投放、合成出嚟嘅照舊原本大小。',
  'skillGuide.desc.square_core':
    '呢一局改用核心正方形判邊緣，唔再用輪廓：碰撞體本身就係正方形，場上已經有嘅同之後落嘅都會轉過去。一局只可以用一次。',

  'settings.title': '設定',
  'settings.close': '閂咗佢',
  'settings.modes.heading': '玩法模式',
  'settings.modes.subtitle': '轉咗之後要開過新一局先會套用',
  'settings.modes.newNote': '用新嘅方團團陣容同全部技能，分數上限高啲。',
  'settings.modes.traditionalNote': '跟返官方山團團嘅大小，淨係保留最初嗰 4 個技能。',
  'settings.modes.note': '一轉就會即刻完咗呢一局，再重新載入；兩個模式嘅成績同圖鑑進度各自記，轉返嚟會接返之前嘅進度。',
  'modeConfirm.title': '轉玩法模式？',
  'modeConfirm.message': '轉去「{mode}」之後要開過新一局先會套用：呢一局會即刻完，再重新載入。',
  'modeConfirm.confirm': '轉同重新開始',
  'modeConfirm.confirmHold': '轉（{seconds}）',
  'settings.rules.heading': '遊戲玩法',
  'settings.rules.subtitle': '如果改咗規則嘅話，嗰局嘅成績就唔會記錄喺排行榜度',
  'settings.rules.master': '准許更改遊戲規則',
  'settings.rules.masterNote': '開咗先可以改下面啲規則；開住嗰陣嘅成績唔會記錄喺排行榜度。',
  'settings.rules.endless': '無盡模式',
  'settings.rules.endlessNote': '掂到警戒線都唔會彈 5 秒警告同結束；投放禁令照舊，堆滿咗就只可以靠技能騰返啲位。',
  'settings.rules.more': '（遲啲再加）',
  'endlessConfirm.title': '開無盡模式？',
  'endlessConfirm.message':
    '呢一局嘅分數唔會記錄喺排行榜；就算之後熄返無盡模式，呢一局都唔會補記。',
  'endlessConfirm.confirm': '開無盡模式',
  'endlessConfirm.confirmHold': '開（{seconds}）',
  'settings.language.heading': '語言',
  'settings.language.subtitle': '介面顯示語言',
  'settings.language.note': '預設跟返你部機或者瀏覽器嘅語言揀。',
  'settings.leaderboard.heading': '排行榜',
  'settings.leaderboard.subtitle': '顯示名稱同分享意願',
  'settings.leaderboard.note':
    '唔同意分享嘅話，成績唔會上排行榜。同意咗之後，之後嘅成績會自己上載，唔使你手動撳掣；隨時都可以改。',

  'help.title': '遊戲說明',
  'help.close': '閂咗佢',
  'help.play.heading': '玩法',
  'help.play.body1':
    '撳一下上面吊住嗰隻方團團，或者撳空白鍵，就可以將方團團掟落去！當兩隻一樣嘅方團團貼埋一齊，就會合成爲下一級，目標係解鎖更高級嘅方團團，同埋拎更高分！',
  'help.play.body2':
    '投放嗰陣如果連續觸發合成，就會有 COMBO 分數加成，加成會一路累加，直至有次投放冇觸發 COMBO 嘅時候就會重置。',
  'help.play.body3':
    '玩家可以善用唔同效果嘅技能嚟提高分數；當中有COMBO、投方團團就會儲到技力，技力可以兌換指定嘅技能。',
  'help.play.body4':
    '方團團唔可以放去警戒線以上：落點越線嘅話嗰粒係唔會跌落去嘅。如果堆疊真係過咗警戒線，就要喺 5 秒內盡快清走個堆疊，超時就會Game Over。',
  'help.origin.heading': '點解有呢隻Mini Game嘅？',
  'help.origin.body1':
    '《方團團大作戰》base on《明日方舟：終末地》嘅「融合！山團團！」網頁活動玩法嘅非官方粉絲延伸版本。',
  'help.origin.body2':
    '當初玩完呢個網頁活動之後意猶未盡，硬係覺得爭咁啲樂趣，諗住如果加多啲新技能、設定、角色，會唔會更加好玩？咁啱最近又喺度學用 AI Agent（加上自己唔太熟網頁遊戲開發），打算畀 Agent 照住我嘅期望自己搞掂成個專案（但後來發現我諗多咗），結果花咗半日時間參考官方嘅山團團，再加埋自己嘅諗法，一個一個咁整出方團團（所以睇落幾乎一樣？）。之後都嘥咗幾日時間同 Agent 一路傾一路改Code（所以啲Code主要係 Agent 寫，但方團團係我自己一個一個慢慢揑出嚟嘅）。',
  'help.origin.body3':
    '希望之後得閒再慢慢加唔同&有趣嘅玩法同角色（全圖鑑？），歡迎透過 PR 一齊協作！亦都想睇下而家社群對 AI 協作產物嘅主流睇法，係咪依然都係偏向拒絕……無論如何，希望大家玩得開心！',
  'help.author.heading': '作者',
  'help.author.avatarAlt': '夜芷冰嘅頭像',
  'help.author.discordAria': '喺 Discord 度搵夜芷冰',
  'help.author.githubAria': '喺 GitHub 度睇夜芷冰',
  'help.author.server': '入嚟我地嘅 Discord 伺服器',
  'help.author.serverAria': '加入《方團團大作戰》嘅 Discord 支援伺服器',
  'help.repo.label': 'GitHub Repo',
  'help.music.heading': '音樂',
  'help.music.lead': '背景音樂',
  'help.music.license': '授權',
  'help.music.promoted': '音樂推廣',
  'help.music.download': '免費下載／收聽',
  'help.copyright.heading': '版權聲明',

  /** 版權聲明 - 不需要粵語翻譯 */
  'help.copyright.body1':
    '請注意：本專案與鷹角網絡（Hypergryph）及 Gryphline 無關。《方團團大作戰》僅為一款由粉絲自行開發之網頁遊戲，本遊戲中使用的素材均由 夜芷冰 及 社群協作者 製作，所有角色名稱與相關美術版權歸原權利人所有。本專案原始碼版權歸夜芷冰擁有。',
  'help.copyright.body2':
    '本專案完全免費、不含內購與廣告，亦不以任何形式營利。未經夜芷冰同意，「方團團」素材不得用作商業盈利或其他有損害任一方聲譽的用途（由其他社群協作者提供的素材，請先自行徵得其同意再使用）。',
  'menu.title': '揀遊戲',
  'menu.planned': '就快有',
  'game.merge.name': '方團團大作戰',
  'game.citybloxx.name': '團團方城市',
  'game.match3.name': '三團成行',
  'game.idle.name': '方團團：團圓遠征',
  'idle.lobby.tagline': '自動戰鬥・離線成長・團圓遠征',
  'idle.lobby.heading': '遠征準備中',
  'idle.lobby.note': '核心戰鬥同養成系統已經準備好；登入、存檔同正式玩法介面會喺下一階段開通。',
  'idle.lobby.preview': '已載入 {characters} 位角色、{chapters} 章遠征、{bosses} 位首領',
  'idle.lobby.loadError': '配置載入失敗，請重新整理後再試。',
  'chrome.back': '返去選單',
  'back.title': '返去選單？',
  'back.message': '呢一局已經開始，返去之前會先記錄住而家嘅分數。',
  'back.confirm': '返去選單',
  'mobile.rotateTitle': '唔該將部機打橫',
  'mobile.rotateBody': '容器同技能列打橫先擺得落；打橫之後會自動入 full screen。',
  'mobile.landscape': '打橫 + full screen',
  /* ── 團團方城市 / Endchi City ─────────────────────────────────── */
  'city.type.apartment': '公寓',
  'city.type.residential': '住宅區',
  'city.type.mansion': '大廈',
  'city.type.highrise': '高樓',
  'city.type.skyscraper': '摩天大廈',
  'city.type.floors': '{floors} 層',
  'city.type.endless': '無盡',
  'city.type.locked': '人口達 {threshold} 解鎖',
  'city.stats.population': '城市人口',
  'city.stats.buildings': '{count} 棟樓',
  'city.stats.byType': '各類樓宇',
  'city.stats.byTypeValue': '{count} 棟 · {population} 人',
  'city.unlock.progress': '仲差 {remaining} 就解鎖「{name}」',
  'city.unlock.all': '所有樓型都解鎖咗',
  'city.unlock.toast': '解鎖新樓型：{name}',
  'city.board.pickHint': '撳一格地皮開始起樓',
  'city.board.gridAria': '城市棋盤',
  'city.board.tipLine': '越近棋盤中心人口加成就越高；撳已建樓宇可以重起或者搬遷。',
  'city.board.build': '起樓',
  'city.board.built': '起好咗',
  'city.board.newCity': '重置成個城市',
  'city.board.rebuild': '重起',
  'city.board.move': '搬遷',
  'city.board.moveCancel': '取消搬遷',
  'city.board.rebuildHint': '喺同一格重建同類樓宇，搞掂後可以揀保留舊樓定覆蓋新樓',
  'city.board.moveHint': '消耗 1 枚搬遷令，將樓宇搬去空格',
  'city.board.tokens': '搬遷令 ×{count}',
  'city.newCity.title': '重置成個城市？',
  'city.newCity.message': '所有樓宇、人口同搬遷令都會清走，冇得復原。',
  'city.newCity.confirm': '重置城市',
  'city.move.pickTarget': '揀一格空格搬過去',
  'city.move.needEmpty': '淨係可以搬到空格',
  'city.move.noTokens': '要搬遷令先搬得',
  'city.move.done': '搬好喇',
  'city.rebuild.title': '重新起好，要唔要覆蓋舊樓？',
  'city.rebuild.subtitle': '比較新舊樓之後，揀保留舊樓定覆蓋新樓。',
  'city.rebuild.old': '舊樓',
  'city.rebuild.new': '新樓',
  'city.rebuild.keep': '保留舊樓',
  'city.rebuild.replace': '覆蓋新樓',
  'city.board.ring': '人口加成 ×{multiplier}',
  'city.board.accuracy': '準確率',
  'city.board.population': '人口',
  'city.board.floors': '樓層',
  'city.board.perfect': 'Perfect',
  'city.board.bonusZones': '人口加成範圍',
  'city.sheet.title': '揀樓型',
  'city.sheet.close': '閂',
  'city.build.chances': '機會',
  'city.build.chancesAria': '機會：淨返 {left}／{cap}',
  'city.build.hint': '撳一下放低方團團',
  'city.build.hintAfter': '對準塔頂中央先有 PERFECT；偏離會累積傾斜',
  'city.build.balance': '平衡計',
  'city.build.balanceAria': '平衡計：穩定度 {value}%',
  'city.build.floorsTitle': '樓層明細',
  'city.build.floorLabel': '第 {floor} 層',
  'city.build.residents': '{count} 人',
  'city.build.finish': '完工',
  'city.build.finishTitle': '完工結算？',
  'city.build.finishMessage': '會用而家嘅樓層、準確率同 Perfect 數結算呢棟樓。',
  'city.build.finishConfirm': '完工',
  'city.build.quitTitle': '唔起呢棟住？',
  'city.build.quitMessage': '呢棟樓已經開始起，走咗會放棄未完成嘅樓層。',
  'city.build.quitConfirm': '放棄',
  'city.canvasAria': '工地畫面',
  'city.back': '返去',
  'city.settings.title': '設定',
  'city.settings.aimPreview': '落點預判輔助',
  'city.settings.close': '閂',
  'city.result.successTitle': '棟樓起好喇！',
  'city.result.failTitle': '起樓失敗',
  'city.result.failMiss': '機會用晒',
  'city.result.failCollapse': '棟樓冧咗',
  'city.result.back': '返城市',
  'city.settings.mode.heading': '玩法模式',
  'city.settings.mode.subtitle': '揀傳統模式或者新模式',
  'city.settings.mode.note': '轉模式會喺下一次起樓先生效；起緊樓轉就唔影響而家呢棟。',
  'city.mode.new': '新模式',
  'city.mode.newNote': '有技能點同三項技能，吊臂可以轉鐘擺或者左右移動。',
  'city.mode.traditional': '傳統模式',
  'city.mode.traditionalNote': '乜技能都冇，吊臂固定用鐘擺。',
  'city.settings.motion.subtitle': '吊臂移動',
  'city.settings.motion.note': '得新模式先可以轉移動方式；傳統模式固定鐘擺。',
  'city.motion.pendulum': '鐘擺',
  'city.motion.slide': '左右移動',
  'city.settings.display.heading': '畫面',
  'city.settings.aimPreviewNote': '喺塔頂顯示淡淡嘅落點預判同輔助線。',
  'city.build.skillPoints': '技能點',
  'city.skill.immune': '免死金牌',
  'city.skill.fix': '校正三層',
  'city.skill.chance': '補充機會',
  'city.build.motionCurrent': '吊臂：{motion}',
  'city.build.motionHint': '撳一下可以隨時轉鐘擺／左右移動',


  /* ── 城市遊戲說明 / City help ──────────────────────────────────── */
  'city.help.play.heading':
    '基本玩法',
  'city.help.play.body1':
    '喺城市棋盤揀一格地皮，再揀樓型開始起樓。吊臂擺緊嗰陣撳一下畫面（或者按空白鍵）放低方團團，一層一層咁疊上塔頂。',
  'city.help.play.body2':
    '落點越近塔頂中央，評價就越高：PERFECT 會計入人口加成；偏離就會累積傾斜，歪得太勁就會倒塌。第一層落喺呢塊地基平台上必定係 PERFECT（100% 準確率）。傾斜越近倒塌，塔身就會震得越勁兼且泛紅，右邊嘅平衡計會顯示仲有幾遠先倒塌。每棟樓有 3 次機會，落空一次扣一次，機會用完或者倒塌就建造失敗。',
  'city.help.score.heading':
    '人口與加成',
  'city.help.score.body1':
    '樓宇人口取決於樓層、準確率、PERFECT 次數同地皮嘅圈加成；全部樓層 PERFECT 仲有 ×1.2 加成。地皮越近棋盤中心，圈加成越高（由中心 ×4.0 遞減到外圈 ×1.0）。',
  'city.help.score.body2':
    '城市總人口去到 2,000／8,000／20,000／50,000 就會解鎖住宅區、大廈、高樓同摩天大廈；摩天大廈可以無盡加層，撳「完工」結算。每起 5 次可以攞 1 枚搬遷令。',
  'city.help.manage.heading':
    '重起、搬遷與棋盤操作',
  'city.help.manage.body1':
    '撳已建樓宇可以揀「重起」，喺同一格重建同類樓宇；完成後會比較新舊樓宇，再揀保留舊樓定覆蓋新樓。搬遷會消耗 1 枚搬遷令，只可以搬去空格。',
  'city.help.manage.body2':
    '棋盤可以用滾輪或者雙指縮放，單指或者滑鼠拖曳平移；起樓期間唔開放縮放。「重置成個城市」會清空所有樓宇、人口同搬遷令，冇得復原。',
  'city.help.modes.heading':
    '模式與設定',
  'city.help.modes.body1':
    '傳統模式冇技能，吊臂固定鐘擺。新模式每 5 層有 1 個技能點，技能只限嗰次建造用：免死金牌（10 秒內落空唔扣機會兼唔會倒塌）、校正三層（最新 3 層變做 PERFECT）、補充機會（機會 +1，上限 5 並補滿）；仲可以切換吊臂做鐘擺或者左右移動。',
  'city.help.modes.body2':
    '設定（齒輪）可以切換玩法模式、吊臂移動、落點預判輔助同語言；模式切換會喺下一棟樓生效，落點預判輔助只影響顯示，唔影響判定。',

  /* ── 城市排行榜 / City leaderboard ───────────────────────────────── */
  'city.leaderboard.title': '城市排行榜',
  'city.leaderboard.population': '城市人口',
  'city.leaderboard.value': '{value} 人',
  'city.leaderboard.emptyShare': '仲未有紀錄 —— 快啲起返座城市啦！',
  'city.leaderboard.emptyNoShare': '未開啟分享，城市人口唔會上榜。',
  'city.leaderboard.self': '你嘅城市人口：{value} · 第 {rank} 名，共 {total} 位玩家',
  'city.leaderboard.selfBeats': '你嘅城市人口：{value} · 超越 {beats}% 嘅玩家（共 {total} 位）',
};
