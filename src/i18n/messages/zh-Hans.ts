/**
 * 简体中文字典。
 * Simplified Chinese.
 *
 * 由 `zh-Hant.ts` 轉寫，鍵集合必須完全一致（缺鍵會編譯失敗）。
 * Transcribed from `zh-Hant.ts`; the key set must match exactly (a missing key fails the build).
 */

import type { Messages } from './zh-Hant';

export const zhHans: Messages = {
  'common.cancel': '取消',
  'common.close': '关闭',
  'common.save': '保存',

  /* 設計稿標籤 / Mock labels */
  'label.score': '分数',
  'label.bestTry': '最高纪录',
  'label.merged': '合成次数',
  'label.duration': '时长',
  'label.next': '下一颗',
  'label.combo': '连击',
  'label.skillList': '技能列表',
  'label.meltingList': '图鉴',
  'label.meltingHint': '想玩不同模式？请到设置切换。',
  'mode.new': '新玩法',
  'mode.traditional': '传统模式',
  'label.gameOver': '游戏结束',
  'label.newBest': '新纪录',
  'label.best': '最高纪录',
  'label.statSuffix': '：',

  'chrome.toolbar': '工具栏',
  'chrome.canvas': '游戏容器：方向键瞄准、空格键投放，或用鼠标点击投放。方团团在此落下与合成。',
  'chrome.music': '音乐开关',
  'chrome.musicMute': '关闭音乐',
  'chrome.musicUnmute': '开启音乐',
  'chrome.spMeter': '技力',

  'toolbar.leaderboard': '排行榜',
  'toolbar.workshop': '创意工坊（即将推出）',
  'toolbar.help': '游戏说明',
  'toolbar.settings': '设置',
  'toolbar.restart': '重新开始',

  'gameOver.aria': '游戏结束',
  'gameOver.playAgain': '再玩一次',

  'restart.title': '重新开始？',
  'restart.message': '进行中的这一局分数与版面都会清空，确定要重新开始吗？',
  'restart.confirm': '重新开始',

  'leaderboard.title': '排行榜',
  'leaderboard.subtitle': '全时段 · Top {limit}',
  'leaderboard.close': '关闭排行榜',
  'leaderboard.loading': '加载中…',
  'leaderboard.emptyShare': '还没有记录 —— 先玩一局吧！',
  'leaderboard.emptyNoShare': '未开启分享，成绩不会上榜。',
  'leaderboard.unnamed': '（未命名）',
  'leaderboard.comboValue': '{value} 连',
  'leaderboard.mergesValue': '{value} 次',
  'leaderboard.self': '你的最佳：{value}（{score} 分）· 第 {rank} 名，共 {total} 位玩家',
  /* 100 名之后不报名次，改报超越了百分之多少的玩家。 / Past #100 no rank is shown, only the share of players beaten. */
  'leaderboard.selfBeats': '你的最佳：{value}（{score} 分）· 超越 {beats}% 的玩家（共 {total} 位）',
  'leaderboard.tab.score': '最高分数',
  'leaderboard.tab.combo': 'COMBO 数',
  'leaderboard.tab.merges': '合成数',
  'leaderboard.modeFilter': '模式筛选',
  'leaderboard.mode.all': '所有模式',
  'leaderboard.mode.new': '新玩法',
  'leaderboard.mode.traditional': '传统模式',

  'publish.name': '显示名称',
  'publish.namePlaceholder': '输入你的名字',
  'publish.units': '{used} / {max} 字符',
  'publish.consent': '同意将我的成绩显示在排行榜上',

  'nameError.empty': '请输入名称（至少 1 个字）',
  'nameError.charset': '只能使用中英文、数字、空格与 _ - .',
  'nameError.tooLong': '名称太长（上限 {max} 字符；中文 1 字算 2 字符）',

  'publishPrompt.title': '发布你的成绩',
  'publishPrompt.message': '输入显示名称并同意分享，你的成绩才会出现在排行榜上；之后要修改可以到设置。',
  'publishPrompt.skip': '以后再说',

  'skillHint.discard': '当弃即弃：点选要弃掉的方团团',
  'skillHint.fate_swap': '命运互换：点选两颗方团团交换位置',
  'skillHint.ascend': '一步登天：点选要升级的方团团',
  'skillHint.generic': '点选方团团',
  'skillHint.counter': '{base}（{selected}/{total}）· 点击空白处取消',

  'skillBar.cumulative': '累计使用技力',
  'skillBar.uses': '累计使用技能',
  'skillBar.free': '免',
  'skillBar.ariaCumulative': '{name}（累计使用技力 {spent}/{threshold}，免费）',
  'skillBar.ariaCumulativeUses': '{name}（累计使用技能 {uses}/{threshold}，免费）',
  'skillBar.ariaCost': '{name}（消耗 {cost} 技力）',
  'skillBar.ariaLocked': '{name}（未解锁）',
  'skillBar.used': '已使用',
  'skillBar.ariaUsed': '{name}（本局已使用，不会再解锁）',

  /* ── 技能说明 / Skill guide ────────────────────────────────────── */
  'skillGuide.open': '技能说明',
  'skillGuide.title': '技能说明',
  'skillGuide.close': '关闭技能说明',
  'skillGuide.groupPaid': '{cost} 点技力',
  'skillGuide.groupSpecial': '特殊技能',
  'skillGuide.cost': '消耗 {cost} 点技力',
  'skillGuide.costSpecial': '特殊技能',
  'skillGuide.unlockSp': '技力足够就能发动，用掉即时上锁。',
  'skillGuide.unlockSpent': '本局累计消耗 {threshold} 点技力后解锁。',
  'skillGuide.unlockUses': '本局累计施放 {threshold} 次技能后解锁。',
  'skillGuide.media': '示意图／动画',
  'skillGuide.desc.discard':
    '点一颗方团团，直接把它移出容器，不合成也不计分。用来清掉挡路的低级颗粒，或替大颗粒腾出空间。',
  'skillGuide.desc.ascend':
    '点一颗方团团，把它升到下一级，但下一级必须已在图鉴解锁。升级不计分、不计连击，也不给技力 —— 它是一次购买。',
  'skillGuide.desc.protocol_float':
    '短时间内让场上所有方团团向上浮起，以溢位线下方为天花板。给快要满出来的堆叠一次喘息的机会。',
  'skillGuide.desc.scramble':
    '把场上所有方团团的位置随机重排。重排用的是既有落点，所以颗粒不会被挤到同一点炸开。',
  'skillGuide.desc.combo_grace':
    '接下来 {drops} 次投放即使没有合成，连击也不会中断。重复施放取较大值，不会累加。',
  'skillGuide.desc.shake':
    '容器左右摇晃，把堆叠摇散、让颗粒重新落位。摇晃期间不能投放。',
  'skillGuide.desc.reshuffle':
    '清空容器，再重新落下 {count} 颗已解锁的方团团。',
  'skillGuide.desc.fate_swap':
    '点选两颗方团团，交换它们的位置与速度，并轻轻推开压在新位置上的邻居。需要两个不同的目标。',
  'skillGuide.desc.shrink_all':
    '把场上所有方团团缩成同样大小。已经更小的不受影响，之后合成出来的仍是原本尺寸。',
  'skillGuide.desc.square_core':
    '本局改用核心正方形判定边缘，取代轮廓：碰撞体本身就是正方形，已经在场上与之后投放的都会换过去。本局只准用一次。',

  'settings.title': '设置',
  'settings.close': '关闭设置',
  'settings.modes.heading': '玩法模式',
  'settings.modes.subtitle': '切换后需要开新一局才会套用',
  'settings.modes.newNote': '使用新的方团团阵容与全部技能，分数上限较高。',
  'settings.modes.traditionalNote': '参照官方山团团的大小，只保留最初的 4 个技能。',
  'settings.modes.note': '切换会立即结束目前这一局并重新加载；两个模式的成绩与图鉴进度各自记录，切换回来会接回原本的进度。',
  'modeConfirm.title': '切换玩法模式？',
  'modeConfirm.message': '切换到「{mode}」后需要开新一局才会套用：目前这一局会立即结束并重新加载。',
  'modeConfirm.confirm': '切换并重新开始',
  'modeConfirm.confirmHold': '切换（{seconds}）',
  'settings.rules.heading': '游戏玩法',
  'settings.rules.subtitle': '修改规则后，成绩不会记录在排行榜',
  'settings.rules.master': '允许更改游戏规则',
  'settings.rules.masterNote': '开启后才可调整以下规则；开启期间的成绩不会记录在排行榜上。',
  'settings.rules.endless': '无尽模式',
  'settings.rules.endlessNote': '碰到警戒线也不会触发 5 秒警告与结束；投放禁令不变，堆满了就只能靠技能腾出空间。',
  'settings.rules.more': '（未来再补充）',
  'endlessConfirm.title': '开启无尽模式？',
  'endlessConfirm.message':
    '本局的分数不会记录在排行榜上；即使之后关闭无尽模式，这一局也不会补记。',
  'endlessConfirm.confirm': '开启无尽模式',
  'endlessConfirm.confirmHold': '开启（{seconds}）',
  'settings.language.heading': '语言',
  'settings.language.subtitle': '界面显示语言',
  'settings.language.note': '默认依照你的设备或浏览器语言自动选择。',
  'settings.leaderboard.heading': '排行榜',
  'settings.leaderboard.subtitle': '显示名称与分享意愿',
  'settings.leaderboard.note':
    '未同意分享时，成绩不会上排行榜。同意之后，之后的成绩会自动上传，不必再手动保存；随时可以回来更改。',

  'help.title': '游戏说明',
  'help.close': '关闭说明',
  'help.play.heading': '玩法',
  'help.play.body1':
    '点击悬挂中的方团团或按空格键，把方团团投下吧！当两个相同的方团团贴在一起，就会合成到下一级，目标是解锁更高级别的方团团，以及获取更高分数。',
  'help.play.body2':
    '当玩家在投放时连续触发合成，就会获得 COMBO 分数加成，加成将会累加，直至单次投放未触发 COMBO 则会重置。',
  'help.play.body3':
    '玩家可以善用不同效果的技能来提高分数；其中透过连击、投下方团团获得技力，技力可以兑换指定的技能。',
  'help.play.body4':
    '方团团不能放到警戒线以上：落点越线的那一颗不会落下。倘若堆叠仍然越过警戒线，则需要在 5 秒内尽快清除堆叠，超时后则判定为本局结束。',
  'help.origin.heading': '制作缘由',
  'help.origin.body1':
    '《方团团大作战》是基于《明日方舟：终末地》的「融合！山团团！」网页活动玩法的非官方粉丝延伸版本。',
  'help.origin.body2':
    '当初在玩完这个网页活动后意犹未尽，总感觉缺了一点乐趣，想说如果再添加一些新技能、设定、角色的话会不会更加好玩？刚好最近在尝试学习使用 AI Agent（加上不太熟悉网页游戏开发），打算让 Agent 基于我的期望自己完成整个项目（但后来发现我想太多了），结果花了半天时间参考官方的山团团、再加以自己的想法来制作一个个方团团（所以看起来几乎一样？）。后面也花了几天时间来跟 Agent 一边对话、一边修正源代码的部分（所以源代码的部分主要是 Agent 编写，但方团团是我自己一个个慢慢捏出来的）。',
  'help.origin.body3':
    '希望日后有更多空闲时间时，再慢慢添加不同有趣的玩法和角色（全图鉴？），也十分欢迎透过 PR 协作！也想看看现在社群对于 AI 协作产物的主流看法是否依然偏向拒绝……不论如何，希望大家玩得开心！',
  'help.author.heading': '作者',
  'help.author.avatarAlt': '夜芷冰的头像',
  'help.author.discordAria': '在 Discord 上联系夜芷冰',
  'help.author.githubAria': '在 GitHub 上查看夜芷冰',
  'help.author.server': '加入 Discord 服务器',
  'help.author.serverAria': '加入《方团团大作战》的 Discord 支援服务器',
  'help.repo.label': 'GitHub 项目',
  'help.music.heading': '音乐',
  'help.music.lead': '背景音乐',
  'help.music.license': '授权',
  'help.music.promoted': '音乐推广',
  'help.music.download': '免费下载／在线收听',
  'help.copyright.heading': '版权声明',
  'help.copyright.body1':
    '请注意：本项目与鹰角网络（Hypergryph）及 Gryphline 无关。《方团团大作战》仅为一款由粉丝自行开发的网页游戏，本游戏中使用的素材均由 夜芷冰 及 社群协作者 制作，所有角色名称与相关美术版权归原权利人所有。本项目源代码版权归夜芷冰拥有。',
  'help.copyright.body2':
    '本项目完全免费、不含内购与广告，亦不以任何形式营利。未经夜芷冰同意，「方团团」素材不得用作商业盈利或其他有损害任一方声誉的用途（由其他社群协作者提供的素材，请先自行征得其同意再使用）。',
  'menu.title': '选择游戏',
  'menu.planned': '即将推出',
  'game.merge.name': '方团团大作战',
  'game.citybloxx.name': '团团方城市',
  'game.match3.name': '三团成行',
  'chrome.back': '返回菜单',
  'back.title': '返回菜单？',
  'back.message': '这一局已经开始，返回前会先记录目前的分数。',
  'back.confirm': '返回菜单',
  'mobile.rotateTitle': '请把设备横放',
  'mobile.rotateBody': '容器与技能列只在横向放得下；横放之后会自动进入全屏。',
  'mobile.landscape': '横向并全屏',
  /* ── 团团方城市 / Endchi City ─────────────────────────────────── */
  'city.type.apartment': '公寓',
  'city.type.residential': '住宅区',
  'city.type.mansion': '大厦',
  'city.type.highrise': '高楼',
  'city.type.skyscraper': '摩天大厦',
  'city.type.floors': '{floors} 层',
  'city.type.endless': '无尽',
  'city.type.locked': '人口达 {threshold} 解锁',
  'city.stats.population': '城市人口',
  'city.stats.buildings': '{count} 栋楼宇',
  'city.stats.byType': '各类楼宇',
  'city.stats.byTypeValue': '{count} 栋 · {population} 人',
  'city.unlock.progress': '距“{name}”还差 {remaining}',
  'city.unlock.all': '所有楼型已解锁',
  'city.unlock.toast': '解锁新楼型：{name}',
  'city.board.pickHint': '点选一格地块开始建楼',
  'city.board.gridAria': '城市棋盘',
  'city.board.tipLine': '越近棋盘中心人口加成越高；点选已建楼宇可重盖或搬迁。',
  'city.board.build': '建造',
  'city.board.built': '已建成',
  'city.board.newCity': '重置整个城市',
  'city.board.rebuild': '重盖',
  'city.board.move': '搬迁',
  'city.board.moveCancel': '取消搬迁',
  'city.board.rebuildHint': '在同址重建同类楼宇，完成后可选择保留旧楼或覆盖新楼',
  'city.board.moveHint': '消耗 1 枚搬迁令，把楼宇搬到空格',
  'city.board.tokens': '搬迁令 ×{count}',
  'city.newCity.title': '重置整个城市？',
  'city.newCity.message': '所有楼宇、人口与搬迁令都会清除，且无法复原。',
  'city.newCity.confirm': '重置城市',
  'city.move.pickTarget': '选择一个空格作为新位置',
  'city.move.needEmpty': '只能搬到空格',
  'city.move.noTokens': '需要搬迁令',
  'city.move.done': '已搬迁',
  'city.rebuild.title': '重盖完成，要覆盖旧楼吗？',
  'city.rebuild.subtitle': '比较新旧楼宇后，选择保留旧楼或覆盖新楼。',
  'city.rebuild.old': '旧楼',
  'city.rebuild.new': '新楼',
  'city.rebuild.keep': '保留旧楼',
  'city.rebuild.replace': '覆盖新楼',
  'city.board.ring': '人口加成 ×{multiplier}',
  'city.board.accuracy': '准确率',
  'city.board.population': '人口',
  'city.board.floors': '楼层',
  'city.board.perfect': 'Perfect',
  'city.board.bonusZones': '人口加成范围',
  'city.sheet.title': '选择楼型',
  'city.sheet.close': '关闭',
  'city.build.chances': '机会',
  'city.build.chancesAria': '机会：剩余 {left}／{cap}',
  'city.build.hint': '点一下放下方团团',
  'city.build.hintAfter': '对准塔顶中央可得 PERFECT；偏离会累积倾斜',
  'city.build.balance': '平衡计',
  'city.build.balanceAria': '平衡计：稳定度 {value}%',
  'city.build.floorsTitle': '楼层明细',
  'city.build.floorLabel': '第 {floor} 层',
  'city.build.residents': '{count} 人',
  'city.build.finish': '完工',
  'city.build.finishTitle': '完工结算？',
  'city.build.finishMessage': '会以目前的楼层、准确率与 Perfect 数结算这栋楼。',
  'city.build.finishConfirm': '完工',
  'city.build.quitTitle': '放弃这栋楼？',
  'city.build.quitMessage': '这栋楼已经开始建造，离开会放弃未完成的楼层。',
  'city.build.quitConfirm': '放弃',
  'city.canvasAria': '工地画面',
  'city.back': '返回',
  'city.settings.title': '设置',
  'city.settings.aimPreview': '落点预判辅助',
  'city.settings.close': '关闭',
  'city.result.successTitle': '楼宇落成！',
  'city.result.failTitle': '建造失败',
  'city.result.failMiss': '机会用尽',
  'city.result.failCollapse': '大楼倒塌',
  'city.result.back': '回城市',
  'city.settings.mode.heading': '玩法模式',
  'city.settings.mode.subtitle': '选择传统模式或新模式',
  'city.settings.mode.note': '模式切换会在下一次建楼时生效；建造中切换不影响当前这栋楼。',
  'city.mode.new': '新模式',
  'city.mode.newNote': '设有技能点与三项技能，吊臂可切换钟摆或左右移动。',
  'city.mode.traditional': '传统模式',
  'city.mode.traditionalNote': '没有任何技能，吊臂固定以钟摆摆动。',
  'city.settings.motion.subtitle': '吊臂移动',
  'city.settings.motion.note': '只有新模式可切换移动方式；传统模式固定为钟摆。',
  'city.motion.pendulum': '钟摆',
  'city.motion.slide': '左右移动',
  'city.settings.display.heading': '画面',
  'city.settings.aimPreviewNote': '在塔顶显示淡色落点预判与辅助线。',
  'city.build.skillPoints': '技能点',
  'city.skill.immune': '免死金牌',
  'city.skill.fix': '校正三层',
  'city.skill.chance': '补充机会',
  'city.build.motionCurrent': '吊臂：{motion}',
  'city.build.motionHint': '按下可随时切换钟摆／左右移动',


  /* ── 城市遊戲說明 / City help ──────────────────────────────────── */
  'city.help.play.heading':
    '基本玩法',
  'city.help.play.body1':
    '在城市棋盘上点选一格地皮，再选择楼型开始建造。吊臂摆动时点击画面（或按空格键）放下方团团，把它一层一层叠到塔顶。',
  'city.help.play.body2':
    '落点越接近塔顶中央，评价越高：PERFECT 会计入人口加成；偏离会累积倾斜，歪得太多就会倒塌。第一层落在这块地基平台上必定 PERFECT（100% 准确率）。倾斜越接近倒塌，塔身会震得越厉害并泛红，右侧平衡计显示还有多远才倒塌。每栋楼有 3 次机会，落空一次扣一次，机会用完或倒塌即建造失败。',
  'city.help.score.heading':
    '人口与加成',
  'city.help.score.body1':
    '楼宇人口取决于楼层、准确率、PERFECT 次数与地皮的圈加成；全部楼层 PERFECT 另有 ×1.2 加成。地皮越近棋盘中心，圈加成越高（由中心 ×4.0 递减到外圈 ×1.0）。',
  'city.help.score.body2':
    '城市总人口达到 2,000／8,000／20,000／50,000 会解锁住宅区、大厦、高楼与摩天大厦；摩天大厦可无尽加层，按「完工」结算。每建造 5 次可获 1 枚搬迁令。',
  'city.help.manage.heading':
    '重盖、搬迁与棋盘操作',
  'city.help.manage.body1':
    '点选已建楼宇可按「重盖」，在同一格重建同类楼宇；完成后会对比新旧楼宇，再选择保留旧楼或覆盖新楼。搬迁会消耗 1 枚搬迁令，只能搬到空格。',
  'city.help.manage.body2':
    '棋盘可以用滚轮或双指缩放，单指或鼠标拖曳平移；建造中不开放缩放。「重置整个城市」会清空所有楼宇、人口与搬迁令，且无法复原。',
  'city.help.modes.heading':
    '模式与设定',
  'city.help.modes.body1':
    '传统模式没有技能，吊臂固定钟摆。新模式每 5 层获得 1 个技能点，技能只在本次建造有效：免死金牌（10 秒内落空不扣机会且不会倒塌）、校正三层（最新 3 层改为 PERFECT）、补充机会（机会 +1，上限 5 并补满）；还可以切换吊臂为钟摆或左右移动。',
  'city.help.modes.body2':
    '设置（齿轮）可切换玩法模式、吊臂移动、落点预判辅助与语言；模式切换会在下一栋楼生效，落点预判辅助只影响显示，不影响判定。',

  /* ── 城市排行榜 / City leaderboard ───────────────────────────────── */
  'city.leaderboard.title': '城市排行榜',
  'city.leaderboard.population': '城市人口',
  'city.leaderboard.value': '{value} 人',
  'city.leaderboard.emptyShare': '还没有记录 —— 先盖一座城市吧！',
  'city.leaderboard.emptyNoShare': '未开启分享，城市人口不会上榜。',
  'city.leaderboard.self': '你的城市人口：{value} · 第 {rank} 名，共 {total} 位玩家',
  'city.leaderboard.selfBeats': '你的城市人口：{value} · 超越 {beats}% 的玩家（共 {total} 位）',
};
