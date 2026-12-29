/**
 * Idle Endchi 遊戲資料多語系名稱表（角色、首領、裝備、套裝、技能、商店、副本、AI 行為）。
 * 粵語（yue）依需求沿用繁體中文（zh-Hant）。
 * Localized names for Idle Endchi data (characters, bosses, gear, sets, skills, shop, dungeons, AI behaviors).
 * Cantonese (yue) reuses Traditional Chinese (zh-Hant).
 */

import { i18n, type Locale } from '../../i18n';

type Lang4 = 'zh-Hant' | 'zh-Hans' | 'en' | 'ja';
type Entry = readonly [zhHant: string, zhHans: string, en: string, ja: string];

function activeLang(): Lang4 {
  const loc: Locale = i18n.locale;
  if (loc === 'zh-Hans') return 'zh-Hans';
  if (loc === 'en') return 'en';
  if (loc === 'ja') return 'ja';

  return 'zh-Hant';
}

function pick(table: Readonly<Record<string, Entry>>, id: string, fallback: string): string {
  const entry = table[id];
  if (entry === undefined) return fallback;
  const lang = activeLang();
  if (lang === 'zh-Hans') return entry[1];
  if (lang === 'en') return entry[2];
  if (lang === 'ja') return entry[3];

  return entry[0];
}

/** 角色官方名稱（26 位）。 / Official character names (26). */
const CHAR_NAMES: Readonly<Record<string, Entry>> = {
  admin: ['管理員', '管理员', 'Endministrator', '管理人'],
  si: ['祀', '祀', 'Si', '祀'],
  chenqianyu: ['陳千語', '陈千语', 'Chen Qianyu', 'チェン・センユー'],
  peilika: ['佩麗卡', '佩丽卡', 'Perlica', 'ペリカ'],
  yezhimiao: ['夜芷喵', '夜芷喵', 'Vocchi', 'Vocchi'],
  laiwanting: ['萊萬汀', '莱万汀', 'Laevatain', 'レーヴァテイン'],
  jieerpeita: ['潔爾佩塔', '洁尔佩塔', 'Gilberta', 'ギルベルタ'],
  tangtang: ['湯湯', '汤汤', 'Tangtang', 'タンタン'],
  mifu: ['弭弗', '弭弗', 'Mi Fu', 'ミフ'],
  zhuangfangyi: ['莊方宜', '庄方宜', 'Zhuang Fangyi', 'ゾアン・ファンイー'],
  jue: ['訣', '诀', 'Jue', '訣'],
  yifeng: ['伊馮', '伊冯', 'Yvonne', 'イヴォンヌ'],
  luoxi: ['洛茜', '洛茜', 'Rossi', 'ロッシ'],
  kamiu: ['卡繆', '卡缪', 'Camus', 'カミュ'],
  linuo: ['梨諾', '梨诺', 'Lino', 'リノ'],
  tifuluosi: ['提弗洛斯', '提弗洛斯', 'Typhos', 'ティフォス'],
  bieli: ['別禮', '别礼', 'Last Rite', 'ラストライト'],
  aierdaila: ['艾爾黛拉', '艾尔黛拉', 'Ardelia', 'アルデリア'],
  lifeng: ['黎風', '黎风', 'Lifeng', 'リーフォン'],
  yujin: ['餘燼', '余烬', 'Ember', 'エンバー'],
  zhouxue: ['晝雪', '昼雪', 'Snowshine', 'スノーシャイン'],
  ashley: ['厄什栗', '厄什栗', 'Ashley', 'アシュリー'],
  firtho: ['法索', '法索', 'Firtho', 'ファソ'],
  avywenna: ['艾維文娜', '艾维文娜', 'Avywenna', 'アイヴィエナ'],
  xaihi: ['賽希', '赛希', 'Xaihi', 'ザイヒ'],
  alf: ['阿芙', '阿芙', 'Alf', 'アルフ'],
};

/** 首領名稱（主線 10 + 無盡 10）。 / Boss names (10 story + 10 endless). */
const BOSS_NAMES: Readonly<Record<string, Entry>> = {
  boss_1: ['狂暴・賽希', '狂暴・赛希', 'Enraged Xaihi', '暴走・ザイヒ'],
  boss_2: ['狂暴・艾維文娜', '狂暴・艾维文娜', 'Enraged Avywenna', '暴走・アイヴィエナ'],
  boss_3: ['狂暴・湯湯', '狂暴・汤汤', 'Enraged Tangtang', '暴走・タンタン'],
  boss_4: ['狂暴・佩麗卡', '狂暴・佩丽卡', 'Enraged Perlica', '暴走・ペリカ'],
  boss_5: ['狂暴・弭弗', '狂暴・弭弗', 'Enraged Mi Fu', '暴走・ミフ'],
  boss_6: ['狂暴・法索', '狂暴・法索', 'Enraged Firtho', '暴走・ファソ'],
  boss_7: ['狂暴・訣', '狂暴・诀', 'Enraged Jue', '暴走・訣'],
  boss_8: ['狂暴・厄什栗', '狂暴・厄什栗', 'Enraged Ashley', '暴走・アシュリー'],
  boss_9: ['狂暴・陳千語', '狂暴・陈千语', 'Enraged Chen Qianyu', '暴走・チェン・センユー'],
  boss_10: ['狂暴・阿芙', '狂暴・阿芙', 'Enraged Alf', '暴走・アルフ'],
  endless_1: ['狂暴・賽希', '狂暴・赛希', 'Enraged Xaihi', '暴走・ザイヒ'],
  endless_2: ['狂暴・艾維文娜', '狂暴・艾维文娜', 'Enraged Avywenna', '暴走・アイヴィエナ'],
  endless_3: ['狂暴・湯湯', '狂暴・汤汤', 'Enraged Tangtang', '暴走・タンタン'],
  endless_4: ['狂暴・佩麗卡', '狂暴・佩丽卡', 'Enraged Perlica', '暴走・ペリカ'],
  endless_5: ['狂暴・弭弗', '狂暴・弭弗', 'Enraged Mi Fu', '暴走・ミフ'],
  endless_6: ['狂暴・法索', '狂暴・法索', 'Enraged Firtho', '暴走・ファソ'],
  endless_7: ['狂暴・訣', '狂暴・诀', 'Enraged Jue', '暴走・訣'],
  endless_8: ['狂暴・厄什栗', '狂暴・厄什栗', 'Enraged Ashley', '暴走・アシュリー'],
  endless_9: ['狂暴・陳千語', '狂暴・陈千语', 'Enraged Chen Qianyu', '暴走・チェン・センユー'],
  endless_10: ['狂暴・阿芙', '狂暴・阿芙', 'Enraged Alf', '暴走・アルフ'],
};

/** 武器名稱。 / Weapon names. */
const WEAPON_NAMES: Readonly<Record<string, Entry>> = {
  w_ember: ['熾焰短刃', '炽焰短刃', 'Ember Blade', '熾焔の短刃'],
  w_frost: ['霜息刃', '霜息刃', 'Frostbreath Edge', '霜息の刃'],
  w_thunder: ['雷鳴杖', '雷鸣杖', 'Thunder Staff', '雷鳴の杖'],
  w_storm: ['嵐羽扇', '岚羽扇', 'Stormfeather Fan', '嵐羽の扇'],
  w_tide: ['潮汐珠', '潮汐珠', 'Tide Pearl', '潮汐の珠'],
  w_stone: ['巖守盾劍', '岩守盾剑', 'Cragguard Blade', '岩守の盾剣'],
  w_dawn: ['晨曦法典', '晨曦法典', 'Dawn Codex', '晨曦の法典'],
  w_shade: ['黯影鐮', '黯影镰', 'Shadow Scythe', '黯影の鎌'],
  w_star: ['星屑杖', '星屑杖', 'Stardust Staff', '星屑の杖'],
  w_moon: ['月痕刃', '月痕刃', 'Moonscar Blade', '月痕の刃'],
};

/** 飾物名稱。 / Accessory names. */
const ACCESSORY_NAMES: Readonly<Record<string, Entry>> = {
  acc_ember_head: ['熾心頭冠', '炽心头冠', 'Emberheart Crown', '熾心の頭冠'],
  acc_ember_body: ['熾心鎧甲', '炽心铠甲', 'Emberheart Armor', '熾心の鎧甲'],
  acc_ember_legs: ['熾心護腿', '炽心护腿', 'Emberheart Greaves', '熾心の脚甲'],
  acc_ember_boots: ['熾心戰靴', '炽心战靴', 'Emberheart Boots', '熾心の戦靴'],
  acc_tide_head: ['潮息頭冠', '潮息头冠', 'Tidebreath Crown', '潮息の頭冠'],
  acc_tide_body: ['潮息鎧甲', '潮息铠甲', 'Tidebreath Armor', '潮息の鎧甲'],
  acc_tide_legs: ['潮息護腿', '潮息护腿', 'Tidebreath Greaves', '潮息の脚甲'],
  acc_tide_boots: ['潮息戰靴', '潮息战靴', 'Tidebreath Boots', '潮息の戦靴'],
  acc_stone_head: ['磐石頭冠', '磐石头冠', 'Bedrock Crown', '磐石の頭冠'],
  acc_stone_body: ['磐石鎧甲', '磐石铠甲', 'Bedrock Armor', '磐石の鎧甲'],
  acc_stone_legs: ['磐石護腿', '磐石护腿', 'Bedrock Greaves', '磐石の脚甲'],
  acc_stone_boots: ['磐石戰靴', '磐石战靴', 'Bedrock Boots', '磐石の戦靴'],
  acc_star_head: ['星輝頭冠', '星辉头冠', 'Starlight Crown', '星輝の頭冠'],
  acc_star_body: ['星輝鎧甲', '星辉铠甲', 'Starlight Armor', '星輝の鎧甲'],
  acc_star_legs: ['星輝護腿', '星辉护腿', 'Starlight Greaves', '星輝の脚甲'],
  acc_star_boots: ['星輝戰靴', '星辉战靴', 'Starlight Boots', '星輝の戦靴'],
};

/** 裝備套裝名稱。 / Gear set names. */
const SET_NAMES: Readonly<Record<string, Entry>> = {
  set_ember: ['熾心套', '炽心套', 'Emberheart Set', '熾心セット'],
  set_tide: ['潮息套', '潮息套', 'Tidebreath Set', '潮息セット'],
  set_stone: ['磐石套', '磐石套', 'Bedrock Set', '磐石セット'],
  set_star: ['星輝套', '星辉套', 'Starlight Set', '星輝セット'],
};

/** 技能名稱。 / Skill names. */
const SKILL_NAMES: Readonly<Record<string, Entry>> = {
  guard_taunt: ['守護嘲諷', '守护嘲讽', 'Guardian Taunt', '守護挑発'],
  flame_cleave: ['熾焰斬', '炽焰斩', 'Flame Cleave', '熾焔斬'],
  thunder_burst: ['霆光爆', '霆光爆', 'Thunder Burst', '霆光爆'],
  tide_heal: ['潮汐療癒', '潮汐疗愈', 'Tidal Heal', '潮汐治癒'],
  shade_haste: ['黯影提速', '黯影提速', 'Shade Haste', '黯影加速'],
  frost_lock: ['霜鎖', '霜锁', 'Frost Lock', '霜鎖'],
  storm_bless: ['嵐風祝福', '岚风祝福', 'Gale Blessing', '嵐風の祝福'],
  stone_break: ['巖碎擊', '岩碎击', 'Crag Breaker', '岩砕撃'],
  dawn_bless: ['晨曦祝禱', '晨曦祝祷', 'Dawn Prayer', '晨曦の祈り'],
  stone_slam: ['震地重擊', '震地重击', 'Earth Slam', '震地重撃'],
  flame_dot: ['灼痕', '灼痕', 'Scorch Mark', '灼痕'],
  support_focus: ['凝神', '凝神', 'Focus', '凝神'],
  break_shot: ['破盾射擊', '破盾射击', 'Shieldbreaker Shot', '破盾射撃'],
  heal_wave: ['治癒波', '治愈波', 'Healing Wave', '治癒波'],
  ult_dawn_bastion: ['晨曦壁壘', '晨曦壁垒', 'Dawn Bastion', '晨曦の壁塁'],
  ult_flame_nova: ['熾焰新星', '炽焰新星', 'Flame Nova', '熾焔新星'],
  ult_thunder_rain: ['霆雨', '霆雨', 'Thunder Rain', '霆雨'],
  ult_tide_flow: ['潮涌', '潮涌', 'Tidal Surge', '潮湧'],
  ult_shade_chorus: ['黯影合奏', '黯影合奏', 'Shadow Chorus', '黯影合奏'],
  ult_frost_judge: ['霜裁', '霜裁', 'Frost Judgment', '霜裁'],
  ult_storm_tide: ['嵐潮', '岚潮', 'Storm Tide', '嵐潮'],
  ult_stone_hammer: ['巖槌', '岩槌', 'Stone Hammer', '岩槌'],
  ult_guard_stand: ['堅守', '坚守', 'Iron Stand', '堅守'],
  ult_break_world: ['裂界', '裂界', 'Riftbreaker', '裂界'],
  ult_flame_heart: ['熾心', '炽心', 'Blazing Heart', '熾心'],
  ult_heal_all: ['團圓祝福', '团圆祝福', 'Reunion Blessing', '団円の祝福'],
  ult_energy_surge: ['靈能湧動', '灵能涌动', 'Energy Surge', '霊能湧動'],
};

/** 角色被動名稱（依角色 id）。 / Character passive names by character ID. */
const PASSIVE_NAMES: Readonly<Record<string, Entry>> = {
  admin: ['磐石意志', '磐石意志', 'Iron Will', '磐石の意志'],
  si: ['餘火', '余火', 'Ember Glow', '残り火'],
  chenqianyu: ['引雷', '引雷', 'Lightning Conductor', '引雷'],
  peilika: ['潮息', '潮息', 'Tide Breath', '潮息'],
  yezhimiao: ['夜行', '夜行', 'Night Prowl', '夜行'],
  laiwanting: ['焚身', '焚身', 'Self-Immolation', '焚身'],
  jieerpeita: ['凝霜', '凝霜', 'Rime Frost', '凝霜'],
  tangtang: ['順風', '顺风', 'Tailwind', '順風'],
  mifu: ['山嶽', '山岳', 'Mountain', '山岳'],
  zhuangfangyi: ['晨露', '晨露', 'Morning Dew', '朝露'],
  jue: ['破曉', '破晓', 'Daybreak', '破暁'],
  yifeng: ['冷靜', '冷静', 'Composed', '冷静'],
  luoxi: ['巧手', '巧手', 'Deft Hands', '器用'],
  kamiu: ['感電', '感电', 'Electrocuted', '感電'],
  linuo: ['微風', '微风', 'Gentle Breeze', '微風'],
  tifuluosi: ['烈焰甲', '烈焰甲', 'Flame Mail', '烈焔甲'],
  bieli: ['沉著', '沉着', 'Steadfast', '沈着'],
  aierdaila: ['靜默', '静默', 'Silence', '静寂'],
  lifeng: ['疾風', '疾风', 'Swift Gale', '疾風'],
  yujin: ['餘溫', '余温', 'Lingering Warmth', '余温'],
  zhouxue: ['雪霽', '雪霁', 'Snow Clearing', '雪晴れ'],
  ashley: ['焚燼灰姑娘', '焚烬灰姑娘', 'Ash Cinderella', '灰被りの熾焔'],
  firtho: ['斜角診所', '斜角诊所', 'The Corner Clinic', '斜角診療所'],
  avywenna: ['貫雷之槍', '贯雷之枪', 'Thunder Lance', '貫雷の槍'],
  xaihi: ['霜雪祝福', '霜雪祝福', 'Frost Blessing', '霜雪の祝福'],
  alf: ['第49號女僕', '第49号女仆', 'Maid No. 49', 'メイド第49号'],
};

/** 商店商品名稱與說明。 / Shop offer names & descriptions. */
const SHOP_NAMES: Readonly<Record<string, Entry>> = {
  mat_pack: ['裝備素材包', '装备素材包', 'Gear Material Pack', '装備素材パック'],
  essence_pack: ['突破素材包', '突破素材包', 'Essence Pack', '突破素材パック'],
  exp_pack: ['經驗補給包', '经验补给包', 'EXP Supply Pack', '経験値パック'],
  tech_point: ['研究筆記', '研究笔记', 'Research Notes', '研究ノート'],
  ticket_gold: ['抽卡券（金幣）', '抽卡券（金币）', 'Wish Ticket (Gold)', 'ガチャ券（ゴールド）'],
  ticket_frag: ['抽卡券（碎片）', '抽卡券（碎片）', 'Wish Ticket (Shards)', 'ガチャ券（欠片）'],
  high_weapon: ['精鍛武器箱', '精锻武器箱', 'Forged Weapon Box', '精錬武器箱'],
  high_accessory: ['精鍛飾物箱', '精锻饰物箱', 'Forged Accessory Box', '精錬装飾箱'],
  potion_small: ['小治療藥水', '小治疗药水', 'Small Healing Potion', '回復薬（小）'],
  potion_medium: ['中治療藥水', '中治疗药水', 'Medium Healing Potion', '回復薬（中）'],
  potion_large: ['大治療藥水', '大治疗药水', 'Large Healing Potion', '回復薬（大）'],
};

const SHOP_DESCS: Readonly<Record<string, Entry>> = {
  mat_pack: ['獲得裝備素材 ×15', '获得装备素材 ×15', 'Gain Gear Materials ×15', '装備素材 ×15 を獲得'],
  essence_pack: ['獲得突破素材 ×10', '获得突破素材 ×10', 'Gain Essence ×10', '突破素材 ×10 を獲得'],
  exp_pack: ['獲得經驗 ×800', '获得经验 ×800', 'Gain EXP ×800', '経験値 ×800 を獲得'],
  tech_point: ['獲得科技點 ×1', '获得科技点 ×1', 'Gain Tech Point ×1', '研究pt ×1 を獲得'],
  ticket_gold: ['獲得抽卡券 ×1（遞增：1k/2k/4k/8k/16k）', '获得抽卡券 ×1（递增：1k/2k/4k/8k/16k）', 'Gain Ticket ×1 (1k/2k/4k/8k/16k)', 'ガチャ券 ×1（1k/2k/4k/8k/16k）'],
  ticket_frag: ['獲得抽卡券 ×1', '获得抽卡券 ×1', 'Gain Ticket ×1', 'ガチャ券 ×1 を獲得'],
  high_weapon: ['隨機高級武器（Lv.5・突破 1）', '随机高级武器（Lv.5・突破 1）', 'Random Weapon (Lv.5)', 'ランダム武器（Lv.5）'],
  high_accessory: ['隨機高級飾物（Lv.5・突破 1）', '随机高级饰物（Lv.5・突破 1）', 'Random Accessory (Lv.5)', 'ランダム装飾（Lv.5）'],
  potion_small: ['戰鬥自動使用：回復 25% 生命（不限購）', '战斗自动使用：回复 25% 生命（不限购）', 'Auto-use in battle: heal 25% HP', '戦闘自動使用：HP 25% 回復'],
  potion_medium: ['戰鬥自動使用：回復 50% 生命（不限購）', '战斗自动使用：回复 50% 生命（不限购）', 'Auto-use in battle: heal 50% HP', '戦闘自動使用：HP 50% 回復'],
  potion_large: ['戰鬥自動使用：回復 85% 生命（不限購）', '战斗自动使用：回复 85% 生命（不限购）', 'Auto-use in battle: heal 85% HP', '戦闘自動使用：HP 85% 回復'],
};

/** 副本名稱、說明與難度。 / Dungeon names, descriptions, and tier labels. */
const DUNGEON_NAMES: Readonly<Record<string, Entry>> = {
  gold_vault: ['金幣試煉', '金币试炼', 'Gold Vault', 'ゴールド試練'],
  exp_library: ['經驗秘境', '经验秘境', 'EXP Library', '経験の秘境'],
  forge_quarry: ['素材工坊', '素材工坊', 'Forge Quarry', '素材工房'],
  shard_sanctum: ['碎片聖殿', '碎片圣殿', 'Shard Sanctum', '欠片の聖殿'],
};

const DUNGEON_DESCS: Readonly<Record<string, Entry>> = {
  gold_vault: ['大量金幣來源，適合強化與商店採購。', '大量金币来源，适合强化与商店采购。', 'A steady source of Gold for upgrades and shop offers.', '強化やショップ購入向けのゴールド獲得先。'],
  exp_library: ['穩定產出經驗，加速角色等級提升。', '稳定产出经验，加速角色等级提升。', 'Reliable EXP drops to level up your squad faster.', '安定した経験値でキャラ育成を加速。'],
  forge_quarry: ['取得裝備素材與突破素材，用於鍛造與突破。', '取得装备素材与突破素材，用于锻造与突破。', 'Earn Gear Materials and Essence for crafting and breakthroughs.', '鍛造と突破に使う装備・突破素材を獲得。'],
  shard_sanctum: ['獲取通用碎片與科技點，強化命座與科技樹。', '获取通用碎片与科技点，强化命座与科技树。', 'Earn Universal Shards and Tech Points for constellations and tech.', '汎用欠片と研究ptで命座と研究を強化。'],
};

const TIER_LABELS: Readonly<Record<string, Entry>> = {
  t1: ['簡單', '简单', 'Easy', '初級'],
  t2: ['普通', '普通', 'Normal', '中級'],
  t3: ['困難', '困难', 'Hard', '上級'],
};

/** 怪物行動模式（標籤與建議）。 / Enemy AI pattern labels & tips. */
const AI_PATTERN_LABELS: Readonly<Record<number, Entry>> = {
  0: ['最前方', '最前方', 'Frontline', '最前列'],
  1: ['最高仇恨值', '最高仇恨值', 'Highest Threat', '最高ヘイト'],
  2: ['隨機目標', '随机目标', 'Random Target', 'ランダム'],
  3: ['全員攻擊', '全员攻击', 'All Allies', '全体攻撃'],
};

const AI_PATTERN_TIPS: Readonly<Record<number, Entry>> = {
  0: ['建議前排放置坦克吸收傷害。', '建议前排放置坦克吸收伤害。', 'Place a tank up front to absorb damage.', '前衛にタンクを置いて被ダメージを吸収。'],
  1: ['善用嘲諷技能保護輸出與治療。', '善用嘲讽技能保护输出与治疗。', 'Use taunt skills to protect DPS and healers.', '挑発スキルで火力・回復役を守ろう。'],
  2: ['建議配置全體治療或護盾維持血線。', '建议配置全体治疗或护盾维持血线。', 'Bring team heals or shields to stay topped up.', '全体回復やシールドでHPを維持しよう。'],
  3: ['優先拉高全隊生命與防禦，避免減員。', '优先拉高全队生命与防御，避免减员。', 'Raise team HP and DEF to avoid knockouts.', 'パーティ全体のHPと防御を優先して強化。'],
};

const MOB_WORD: Entry = ['魔物', '魔物', 'Mob', 'エネミー'];

export function localCharName(id: string, fallback: string): string {
  return pick(CHAR_NAMES, id, fallback);
}

export function localBossName(id: string, fallback: string): string {
  return pick(BOSS_NAMES, id, fallback);
}

export function localWeaponName(id: string, fallback: string): string {
  return pick(WEAPON_NAMES, id, fallback);
}

export function localAccessoryName(id: string, fallback: string): string {
  return pick(ACCESSORY_NAMES, id, fallback);
}

export function localSetName(id: string, fallback: string): string {
  return pick(SET_NAMES, id, fallback);
}

export function localSkillName(id: string, fallback: string): string {
  return pick(SKILL_NAMES, id, fallback);
}

export function localPassiveName(charId: string, fallback: string): string {
  return pick(PASSIVE_NAMES, charId, fallback);
}

export function localShopName(id: string, fallback: string): string {
  return pick(SHOP_NAMES, id, fallback);
}

export function localShopDesc(id: string, fallback: string): string {
  return pick(SHOP_DESCS, id, fallback);
}

export function localDungeonName(id: string, fallback: string): string {
  return pick(DUNGEON_NAMES, id, fallback);
}

export function localDungeonDesc(id: string, fallback: string): string {
  return pick(DUNGEON_DESCS, id, fallback);
}

export function localTierLabel(id: string, fallback: string): string {
  return pick(TIER_LABELS, id, fallback);
}

export function localAiPattern(index: number): { label: string; tip: string } {
  const key = String(((index % 4) + 4) % 4);

  return {
    label: pick(AI_PATTERN_LABELS, key, 'Frontline'),
    tip: pick(AI_PATTERN_TIPS, key, ''),
  };
}

export function localMobName(_attrLabel: string): string {
  const lang = activeLang();
  if (lang === 'en') return MOB_WORD[2];
  if (lang === 'ja') return MOB_WORD[3];

  return lang === 'zh-Hans' ? MOB_WORD[1] : MOB_WORD[0];
}

/** 掛機刷較低關卡時的簡短理由說明。 / Short reason when farming an earlier stage because higher waves cannot be auto-cleared yet. */
export function localFarmReason(mainStage: number, farmStage: number): string {
  const lang = activeLang();
  if (lang === 'en') return `Main Stg.${String(mainStage)} · Wave unstable, farming Stg.${String(farmStage)}`;
  if (lang === 'ja') return `本編第${String(mainStage)}話・全滅不可のため第${String(farmStage)}話を周回中`;
  if (lang === 'zh-Hans') return `主线第 ${String(mainStage)} 关 · 未能稳定全清，改刷第 ${String(farmStage)} 关`;

  return `主線第 ${String(mainStage)} 關 · 未能穩定全清，改刷第 ${String(farmStage)} 關`;
}

export function localTechFilter(id: 'all' | 'affordable' | 'combat' | 'idle'): string {
  const map: Record<string, Entry> = {
    all: ['全部', '全部', 'All', 'すべて'],
    affordable: ['可升級', '可升级', 'Upgradeable', '強化可能'],
    combat: ['戰鬥', '战斗', 'Combat', '戦闘'],
    idle: ['掛機', '挂机', 'Idle', '放置'],
  };

  return pick(map, id, id);
}

/** 成就名稱與說明（12 項）。 / Achievement titles & descriptions (12). */
const ACHIEVEMENT_NAMES: Readonly<Record<string, Entry>> = {
  clear_ch1: ['初次破章', '初次破章', 'First Chapter', '第一章突破'],
  clear_ch5: ['半途而戰', '半途而战', 'Halfway There', '道のり半分'],
  clear_ch10: ['主線終點', '主线终点', 'Journey Complete', '本編完結'],
  first_max_const: ['命座圓滿', '命座圆满', 'Full Constellation', '命座完成'],
  clear_100: ['百關達成', '百关达成', 'Century Cleared', '百ステージ達成'],
  set_collect: ['套裝收藏', '套装收藏', 'Set Collector', 'セット収集'],
  endless_120: ['深入無盡', '深入无尽', 'Into the Endless', '無限への一歩'],
  endless_150: ['無盡行者', '无尽行者', 'Endless Walker', '無限の旅人'],
  collect_10: ['十方團聚', '十方团聚', 'Squad of Ten', '十人の集い'],
  collect_all: ['全員到齊', '全员到齐', 'Full Roster', '全員集合'],
  tech_full: ['科技大成', '科技大成', 'Master Researcher', '研究制覇'],
  loop_once: ['輪迴初啟', '轮回初启', 'First Loop', '輪廻の始まり'],
};

const ACHIEVEMENT_DESCS: Readonly<Record<string, Entry>> = {
  clear_ch1: ['通關第 1 章', '通关第 1 章', 'Clear Chapter 1', '第1章をクリア'],
  clear_ch5: ['通關第 5 章', '通关第 5 章', 'Clear Chapter 5', '第5章をクリア'],
  clear_ch10: ['通關第 10 章', '通关第 10 章', 'Clear Chapter 10', '第10章をクリア'],
  first_max_const: ['首隻角色達到 10 層命座', '首只角色达到 10 层命座', 'Reach Constellation 10 on any character', 'いずれかのキャラが命座10に到達'],
  clear_100: ['首次通關第 100 關', '首次通关第 100 关', 'Clear Stage 100 for the first time', '第100ステージを初クリア'],
  set_collect: ['集齊一套飾物', '集齐一套饰物', 'Complete any accessory set', '装飾セットを1つコンプリート'],
  endless_120: ['無盡到達 120 層', '无尽到达 120 层', 'Reach Floor 120 in Endless', '無限120階に到達'],
  endless_150: ['無盡到達 150 層', '无尽到达 150 层', 'Reach Floor 150 in Endless', '無限150階に到達'],
  collect_10: ['擁有 10 名角色', '拥有 10 名角色', 'Own 10 characters', 'キャラを10人所持'],
  collect_all: ['擁有全部角色', '拥有全部角色', 'Own all characters', '全キャラを所持'],
  tech_full: ['科技樹全部節點點滿', '科技树全部节点点满', 'Max out every tech tree node', '研究ツリーをすべて最大にする'],
  loop_once: ['完成一次二周目', '完成一次二周目', 'Complete one loop', '周回を1回完了する'],
};

export function localAchievementName(id: string, fallback: string): string {
  return pick(ACHIEVEMENT_NAMES, id, fallback);
}

export function localAchievementDesc(id: string, fallback: string): string {
  return pick(ACHIEVEMENT_DESCS, id, fallback);
}

/** 倒數時間格式化（依語系）。 / Localized reset countdown text. */
export function localCountdown(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  const lang = activeLang();
  if (lang === 'en') {
    if (days > 0) return `${String(days)}d ${String(hours)}h`;
    if (hours > 0) return `${String(hours)}h ${String(mins)}m`;
    return `${String(mins)}m`;
  }
  if (lang === 'ja') {
    if (days > 0) return `${String(days)}日 ${String(hours)}時間`;
    if (hours > 0) return `${String(hours)}時間 ${String(mins)}分`;
    return `${String(mins)}分`;
  }
  if (lang === 'zh-Hans') {
    if (days > 0) return `${String(days)}天 ${String(hours)}小时`;
    if (hours > 0) return `${String(hours)}小时 ${String(mins)}分`;
    return `${String(mins)}分`;
  }
  if (days > 0) return `${String(days)}天 ${String(hours)}小時`;
  if (hours > 0) return `${String(hours)}小時 ${String(mins)}分`;
  return `${String(mins)}分`;
}

/** 套裝件數前綴。 / Set piece bonus label. */
export function localSetBonusLabel(count: 2 | 4): string {
  const lang = activeLang();
  if (lang === 'en') return `${String(count)}pc: `;
  if (lang === 'ja') return `${String(count)}セット：`;

  return `${String(count)}件套：`;
}

/** 抽卡主視覺尚未選擇角色時的標題。 / Wish banner title before selecting a target character. */
export function localPickTitle(mode: 'designated' | 'range'): string {
  const map: Record<string, Entry> = {
    designated: ['請選擇指定 3★', '请选择指定 3★', 'Select a 3★ Endchi', '指定する3★を選択'],
    range: ['請選擇 5 位方團團', '请选择 5 位方团团', 'Select 5 Endchi', '5体のエンドチを選択'],
  };

  return pick(map, mode, mode);
}

/** 治療藥水名稱。 / Healing potion names. */
const POTION_NAMES: Readonly<Record<string, Entry>> = {
  small: ['小治療藥水', '小治疗药水', 'Small Healing Potion', '回復薬（小）'],
  medium: ['中治療藥水', '中治疗药水', 'Medium Healing Potion', '回復薬（中）'],
  large: ['大治療藥水', '大治疗药水', 'Large Healing Potion', '回復薬（大）'],
};

export function localPotionName(id: string, fallback: string): string {
  return pick(POTION_NAMES, id, fallback);
}

/** 白銀之城專屬卡池標籤與說明。 / Silver Palace exclusive banner labels. */
export function localSilverPalaceText(kind: 'tab' | 'badge' | 'desc'): string {
  const map: Record<string, Entry> = {
    tab: ['白銀之城', '白银之城', 'Silver Palace', '白銀の城'],
    badge: ['白銀之城限定', '白银之城限定', 'Silver Palace Banner', '白銀の城限定'],
    desc: ['僅會抽出白銀之城方團團（厄什栗／法索／阿芙），不含其他作品角色。', '仅会抽出白银之城方团团（厄什栗／法索／阿芙），不含其他作品角色。', 'Drops only Silver Palace Endchi (Ashley / Firtho / Alf).', '白銀の城のエンドチのみ排出（アシュリー／ファソ／アルフ）。'],
  };

  return pick(map, kind, kind);
}

/** 裝備詳情視窗強化按鈕文字。 / Gear modal enhance button labels. */
export function localGearModalText(kind: 'levelUpOne' | 'enhanceTo' | 'maxed', targetLevel = 20): string {
  if (kind === 'enhanceTo') {
    const lang = activeLang();
    if (lang === 'en') return `Enhance to Lv.${String(targetLevel)}`;
    if (lang === 'ja') return `Lv.${String(targetLevel)}まで強化`;
    if (lang === 'zh-Hans') return `强化至 Lv.${String(targetLevel)}`;

    return `強化至 Lv.${String(targetLevel)}`;
  }
  const map: Record<string, Entry> = {
    levelUpOne: ['升級一等', '升级一等', 'Level Up +1', '1レベル強化'],
    maxed: ['已滿級 (Lv.20)', '已满级 (Lv.20)', 'Max Level (Lv.20)', '最大レベル (Lv.20)'],
  };

  return pick(map, kind, kind);
}

/** 角色升級／突破按鈕標籤。 / Character upgrade & breakthrough button labels. */
export function localCharBtnText(kind: 'levelUpOne' | 'levelUpTo' | 'breakthrough' | 'universal', targetLevel = 1): string {
  const lang = activeLang();
  if (kind === 'levelUpTo') {
    if (lang === 'en') return `Level to Lv.${String(targetLevel)}`;
    if (lang === 'ja') return `Lv.${String(targetLevel)}まで強化`;
    if (lang === 'zh-Hans') return `强化至 Lv.${String(targetLevel)}`;

    return `強化至 Lv.${String(targetLevel)}`;
  }
  const map: Record<string, Entry> = {
    levelUpOne: ['升級一等', '升级一等', 'Level Up +1', '1レベル強化'],
    breakthrough: ['突破', '突破', 'Breakthrough', '突破'],
    universal: ['萬能命座', '万能命座', 'Universal', '汎用命座'],
  };

  return pick(map, kind, kind);
}

/** 隊伍共鳴標籤與提示。 / Team resonance chips & hint text. */
export function localResonanceText(
  kind: 'same' | 'rainbow' | 'hint',
  params?: { count?: number; atkPct?: number; energy?: number; chargePct?: number },
): string {
  const lang = activeLang();
  if (kind === 'same') {
    const c = String(params?.count ?? 2);
    const a = String(params?.atkPct ?? 15);
    if (lang === 'en') return `Resonance (${c}): ATK +${a}%`;
    if (lang === 'ja') return `共鳴(${c})：攻撃 +${a}%`;
    if (lang === 'zh-Hans') return `共鸣(${c})：攻击 +${a}%`;

    return `共鳴(${c})：攻擊 +${a}%`;
  }
  if (kind === 'rainbow') {
    const e = String(params?.energy ?? 15);
    const ch = String(params?.chargePct ?? 10);
    if (lang === 'en') return `Rainbow: Energy +${e} · Ult Charge +${ch}%`;
    if (lang === 'ja') return `多元共鳴：気力 +${e}・チャージ +${ch}%`;
    if (lang === 'zh-Hans') return `多元共鸣：气力 +${e}・充能 +${ch}%`;

    return `多元共鳴：氣力 +${e}・充能 +${ch}%`;
  }
  const a = String(params?.atkPct ?? 15);
  const e = String(params?.energy ?? 15);
  const ch = String(params?.chargePct ?? 10);
  if (lang === 'en') return `Resonance: 2 same element → ATK +${a}% | 4 distinct → Energy +${e}, Ult Charge +${ch}%`;
  if (lang === 'ja') return `共鳴：同属性2人 攻撃+${a}%｜4属性 気力+${e}・チャージ+${ch}%`;
  if (lang === 'zh-Hans') return `共鸣：同属性 2 位攻击 +${a}%｜4 位不同属性气力 +${e}・充能 +${ch}%`;

  return `共鳴提示：同屬性 2 位攻擊 +${a}%｜4 位不同屬性氣力 +${e}・充能 +${ch}%`;
}

/** 技能數值詞條轉可讀名稱（避免直接顯示變數名）。 / Human-readable stat labels for skill descriptions. */
export function localSkillStatLabel(stat: string): string {
  const map: Record<string, Entry> = {
    atk: ['攻擊', '攻击', 'ATK', '攻撃'],
    atkPct: ['攻擊', '攻击', 'ATK', '攻撃'],
    hp: ['生命', '生命', 'HP', 'HP'],
    hpPct: ['生命', '生命', 'HP', 'HP'],
    def: ['防禦', '防御', 'DEF', '防御'],
    defPct: ['防禦', '防御', 'DEF', '防御'],
    skillDmg: ['技能傷害', '技能伤害', 'Skill DMG', 'スキルダメージ'],
    ultCharge: ['終結技充能', '终结技充能', 'Ult Charge', '必殺チャージ'],
    atkSpeed: ['攻擊速度', '攻击速度', 'ATK SPD', '攻撃速度'],
    atkSpeedPct: ['攻擊速度', '攻击速度', 'ATK SPD', '攻撃速度'],
    healBonus: ['治療加成', '治疗加成', 'Healing', '回復効果'],
    breakBonus: ['破盾加成', '破盾加成', 'Break DMG', 'ブレイク'],
    dmgTaken: ['承受傷害', '承受伤害', 'DMG Taken', '被ダメージ'],
  };

  return pick(map, stat, stat);
}

/** 技能簡述字串組合（依語系）。 / Localized, human-readable skill description. */
export function localSkillPhrase(
  kind: 'damage' | 'heal' | 'shield' | 'taunt' | 'stun' | 'dot' | 'energy' | 'status' | 'cd',
  params: {
    all?: boolean;
    pct?: number;
    shieldMult?: number;
    rounds?: number;
    amount?: number;
    stat?: string;
    cd?: number;
  },
): string {
  const lang = activeLang();
  const p = String(params.pct ?? 0);
  const r = String(params.rounds ?? 1);
  if (kind === 'damage') {
    const sm = params.shieldMult !== undefined && params.shieldMult > 1 ? params.shieldMult : null;
    if (lang === 'en') {
      const tgt = params.all ? 'all enemies' : 'one enemy';
      return `Deals ${p}% DMG to ${tgt}${sm !== null ? ` (${String(sm)}× to shields)` : ''}`;
    }
    if (lang === 'ja') {
      const tgt = params.all ? '敵全体' : '敵単体';
      return `${tgt}に${p}%ダメージ${sm !== null ? `（シールド${String(sm)}倍）` : ''}`;
    }
    const tgt = params.all ? (lang === 'zh-Hans' ? '全体敌人' : '全體敵人') : (lang === 'zh-Hans' ? '单个敌人' : '單體敵人');
    return `對${tgt}造成 ${p}% 傷害${sm !== null ? `（破盾×${String(sm)}）` : ''}`;
  }
  if (kind === 'heal') {
    if (lang === 'en') return `Heals ${params.all ? 'all allies' : 'lowest HP ally'} for ${p}%`;
    if (lang === 'ja') return `${params.all ? '味方全体' : 'HP最低の味方'}を${p}%回復`;
    return `${lang === 'zh-Hans' ? '回复' : '回復'}${params.all ? (lang === 'zh-Hans' ? '全体队友' : '全體隊友') : (lang === 'zh-Hans' ? '生命最低队友' : '最低血量隊友')} ${p}%`;
  }
  if (kind === 'shield') {
    if (lang === 'en') return `Grants ${params.all ? 'all allies' : 'self'} a ${p}% shield`;
    if (lang === 'ja') return `${params.all ? '味方全体' : '自身'}に${p}%シールド付与`;
    return `為${params.all ? (lang === 'zh-Hans' ? '全体队友' : '全體隊友') : '自身'}附加 ${p}% ${lang === 'zh-Hans' ? '护盾' : '護盾'}`;
  }
  if (kind === 'taunt') {
    if (lang === 'en') return `Taunts enemies for ${r} turn${params.rounds === 1 ? '' : 's'}`;
    if (lang === 'ja') return `${r}ターンの間、挑発`;
    return `嘲諷 ${r} 回合`;
  }
  if (kind === 'stun') {
    if (lang === 'en') return `Stuns for ${r} turn${params.rounds === 1 ? '' : 's'}`;
    if (lang === 'ja') return `${r}ターンの間、スタン`;
    return `${lang === 'zh-Hans' ? '晕眩' : '暈眩'} ${r} 回合`;
  }
  if (kind === 'dot') {
    if (lang === 'en') return `Burns for ${p}% DMG per turn (${r} turns)`;
    if (lang === 'ja') return `${r}ターン継続の火傷（毎ターン${p}%）`;
    return `${lang === 'zh-Hans' ? '灼烧' : '灼燒'} ${p}% × ${r} 回合`;
  }
  if (kind === 'energy') {
    const a = String(params.amount ?? 0);
    if (lang === 'en') return `Restores +${a} Energy`;
    if (lang === 'ja') return `気力 +${a}`;
    return `${lang === 'zh-Hans' ? '气力' : '氣力'} +${a}`;
  }
  if (kind === 'status') {
    const label = localSkillStatLabel(params.stat ?? '');
    const amt = params.amount ?? 0;
    const sign = amt >= 0 ? '+' : '';
    if (lang === 'en') return `${params.all ? 'Team' : 'Enemy'} ${label} ${sign}${String(Math.round(amt * 100))}%`;
    if (lang === 'ja') return `${params.all ? '味方全体' : '敵'} ${label} ${sign}${String(Math.round(amt * 100))}%`;
    return `${params.all ? (lang === 'zh-Hans' ? '全队' : '全隊') : (lang === 'zh-Hans' ? '敌方' : '敵方')} ${label} ${sign}${String(Math.round(amt * 100))}%`;
  }
  const cd = String(params.cd ?? 0);
  if (lang === 'en') return ` (CD ${cd})`;
  if (lang === 'ja') return `（CT ${cd}）`;

  return `（${lang === 'zh-Hans' ? '冷却' : '冷卻'} ${cd}）`;
}

/** 抽卡機率明細標籤。 / Collapsible gacha pool rate labels. */
export function localPoolRatesLabel(kind: 'title' | 'onlyThree' | 'otherRandom'): string {
  const map: Record<string, Entry> = {
    title: ['機率與角色明細', '概率与角色明细', 'Rates & Pool Details', '排出率・ラインナップ'],
    onlyThree: ['僅可自選 3★ 方團團（其餘星級隨機抽出）', '仅可自选 3★ 方团团（其余星级随机抽出）', 'Select 3★ Endchi only (1★/2★ are random)', '3★エンドチのみ選択可（1★/2★はランダム）'],
    otherRandom: ['隨機池', '随机池', 'Random Pool', 'ランダム枠'],
  };

  return pick(map, kind, kind);
}

/** 關卡情報內的敵方數值與防禦追擊說明。 / Enemy stat summary & DEF multi-hit note for Stage Intel. */
export function localEnemyIntelStats(hp: string, power: string, def: string, multiHit: boolean): { stats: string; rule: string | null } {
  const lang = activeLang();
  const stats =
    lang === 'en'
      ? `HP ${hp} · Power ${power} · DEF ${def}`
      : lang === 'ja'
        ? `HP ${hp} · 戦力 ${power} · 防御 ${def}`
        : `生命 ${hp} · 戰力 ${power} · 防禦 ${def}`;
  if (!multiHit) return { stats, rule: null };
  const rule =
    lang === 'en'
      ? 'DEF ≥ 20: 35% chance for a 2nd hit (0.75× DMG)'
      : lang === 'ja'
        ? '防御 ≥ 20：35%の確率で追撃（0.75×ダメージ）'
        : lang === 'zh-Hans'
          ? '防御 ≥ 20：35% 概率发动第 2 次追击（0.75× 伤害）'
          : '防禦 ≥ 20：35% 機率發動第 2 次追擊（0.75× 傷害）';

  return { stats, rule };
}

/** 簡潔戰力與勝率狀態行。 / Concise power & win rate status line. */
export function localPowerLine(cur: string, req: string, winRate: number): string {
  const lang = activeLang();
  if (lang === 'en') return `Power ${cur} / ${req} · ~${String(winRate)}%`;
  if (lang === 'ja') return `戦力 ${cur} / ${req} · 勝率約 ${String(winRate)}%`;
  if (lang === 'zh-Hans') return `战力 ${cur} / ${req} · 胜率约 ${String(winRate)}%`;

  return `戰力 ${cur} / ${req} · 勝率約 ${String(winRate)}%`;
}

/** 挑戰首領按鈕（含冷卻倒數）。 / Challenge Boss button label with optional cooldown seconds. */
export function localBossBtnText(base: string, cdSeconds: number): string {
  return cdSeconds > 0 ? `${base} (${String(cdSeconds)}s)` : base;
}

/** 非首領關點擊挑戰首領時的簡短提示。 / Short toast when pressing Challenge Boss outside a boss stage. */
export function localBossNotReady(): string {
  const lang = activeLang();
  if (lang === 'en') return 'Reach the boss stage to challenge it';
  if (lang === 'ja') return 'ボスステージ到達後に挑戦できます';
  if (lang === 'zh-Hans') return '到达首领关后即可挑战';

  return '到達首領關後即可挑戰';
}
