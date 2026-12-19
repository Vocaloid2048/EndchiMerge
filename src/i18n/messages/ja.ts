/**
 * 日本語辭典。
 * Japanese.
 *
 * `zh-Hant.ts` の対訳。キー集合は完全に一致させること（不足するとビルドが落ちる）。
 * The Japanese counterpart of `zh-Hant.ts`; the key set must match exactly.
 *
 * **スキル名は未確定**（ユーザーが後日入力）。それまでは原作どおりの中国語表記をそのまま
 * 使い、確定後に `skills.json` の `names.ja` へ入れる。だからヒント文のスキル名も原文表記。
 * **Skill names are not settled yet** (the user will supply them). Until then the original
 * Chinese names are used as-is and will move into `names.ja` in `skills.json` once decided —
 * which is why the hint sentences spell them in the original.
 */

import type { Messages } from './zh-Hant';

export const ja: Messages = {
  'common.cancel': 'キャンセル',
  'common.close': '閉じる',
  'common.save': '保存',

  /*
   * 設計稿標籤 / Mock labels.
   * 元の設計は英語表記だが、ユーザーの決定により各言語へ訳す。
   * The mock's own labels, translated per the user's decision.
   */
  'label.score': 'スコア',
  'label.bestTry': 'ハイスコア',
  'label.merged': '合成回数',
  'label.duration': 'タイム',
  'label.next': 'つぎ',
  'label.combo': 'コンボ',
  'label.skillList': 'スキル一覧',
  'label.meltingList': '図鑑',
  'label.meltingHint': '別のモードで遊ぶには設定から切り替えてください。',
  'mode.new': '新モード',
  'mode.traditional': 'クラシック',
  'label.gameOver': 'ゲームオーバー',
  'label.newBest': '新記録',
  'label.best': 'ハイスコア',
  'label.statSuffix': '：',

  'chrome.toolbar': 'ツールバー',
  'chrome.canvas':
    'ゲームコンテナ：方向キーで狙い、スペースキーで落とす、またはクリックで落とします。方團團はここで落下し、合成されます。',
  'chrome.music': '音楽',
  'chrome.musicMute': '音楽をオフ',
  'chrome.musicUnmute': '音楽をオン',
  'chrome.spMeter': '技力',

  'toolbar.leaderboard': 'ランキング',
  'toolbar.workshop': 'クリエイティブ工房（近日公開）',
  'toolbar.help': '遊び方',
  'toolbar.settings': '設定',
  'toolbar.restart': 'リスタート',

  'gameOver.aria': 'ゲームオーバー',
  'gameOver.playAgain': 'もう一度',

  'restart.title': 'リスタートしますか？',
  'restart.message': '進行中のスコアと盤面はすべて消去されます。リスタートしますか？',
  'restart.confirm': 'リスタート',

  'leaderboard.title': 'ランキング',
  'leaderboard.subtitle': '全期間 · Top {limit}',
  'leaderboard.close': 'ランキングを閉じる',
  'leaderboard.loading': '読み込み中…',
  'leaderboard.emptyShare': 'まだ記録がありません —— まず 1 回遊んでみましょう！',
  'leaderboard.emptyNoShare': '共有がオフのため、スコアは掲載されません。',
  'leaderboard.unnamed': '（名無し）',
  'leaderboard.comboValue': '{value} コンボ',
  'leaderboard.mergesValue': '{value} 回合成',
  'leaderboard.self':
    'あなたのベスト：{value}（{score} 点）· {total} 人中 {rank} 位',
  /* 100 位より下は順位を出さず、上回ったプレイヤーの割合だけを出します。 / Past #100 no rank is shown, only the share of players beaten. */
  'leaderboard.selfBeats':
    'あなたのベスト：{value}（{score} 点）· プレイヤーの {beats}% を上回っています（全 {total} 人）',
  'leaderboard.tab.score': '最高スコア',
  'leaderboard.tab.combo': 'COMBO 数',
  'leaderboard.tab.merges': '合成数',
  'leaderboard.modeFilter': 'モード絞り込み',
  'leaderboard.mode.all': 'すべて',
  'leaderboard.mode.new': '新モード',
  'leaderboard.mode.traditional': 'クラシック',

  'publish.name': '表示名',
  'publish.namePlaceholder': '名前を入力',
  'publish.units': '{used} / {max} 単位',
  'publish.consent': 'スコアをランキングに表示することに同意する',

  'nameError.empty': '名前を入力してください（1 文字以上）',
  'nameError.charset': '使えるのは英数字・空白・_ - . のみです',
  'nameError.tooLong': '名前が長すぎます（上限 {max} 単位、漢字 1 文字は 2 単位）',

  'publishPrompt.title': 'スコアを公開',
  'publishPrompt.message':
    '表示名を入力し、共有に同意すると、スコアがランキングに表示されます。あとから設定で変更できます。',
  'publishPrompt.skip': 'あとで',

  'skillHint.discard': '當棄即棄：捨てる方團團を選んでください',
  'skillHint.fate_swap': '命運互換：入れ替える方團團を 2 つ選んでください',
  'skillHint.ascend': '一歩登天：強化する方團團を選んでください',
  'skillHint.generic': '方團團を選んでください',
  'skillHint.counter': '{base}（{selected}/{total}）・空白をクリックでキャンセル',

  'skillBar.cumulative': '累計消費技力',
  'skillBar.uses': 'スキル使用回数',
  'skillBar.free': '無料',
  'skillBar.ariaCumulative': '{name}（累計消費技力 {spent}/{threshold}、無料）',
  'skillBar.ariaCumulativeUses': '{name}（スキル使用 {uses}/{threshold}、無料）',
  'skillBar.ariaCost': '{name}（{cost} 技力消費）',
  'skillBar.ariaLocked': '{name}（ロック中）',
  'skillBar.used': '使用済み',
  'skillBar.ariaUsed': '{name}（このゲームでは使用済み。再解放されません）',

  /* ── スキル説明 / Skill guide ──────────────────────────────────── */
  'skillGuide.open': 'スキルの説明',
  'skillGuide.title': 'スキルの説明',
  'skillGuide.close': 'スキルの説明を閉じる',
  'skillGuide.groupPaid': '技力{cost}',
  'skillGuide.groupSpecial': '特殊スキル',
  'skillGuide.cost': '技力{cost}を消費',
  'skillGuide.costSpecial': '特殊スキル',
  'skillGuide.unlockSp': '技力が足りれば発動でき、使うとすぐロックされます。',
  'skillGuide.unlockSpent': 'このゲームで累計{threshold}技力を消費すると解放されます。',
  'skillGuide.unlockUses': 'このゲームで累計{threshold}回スキルを使うと解放されます。',
  'skillGuide.media': 'イメージ／アニメーション',
  'skillGuide.desc.discard':
    '方團團をひとつ選んで、そのまま容器の外へ。合成も得点もありません。邪魔な低レベルの粒を片づけたり、大きな粒の場所を空けるのに使います。',
  'skillGuide.desc.ascend':
    '方團團をひとつ選んで一段階昇格させます。次の段階が図鑑で解放済みであることが条件。得点・コンボ・技力は増えません —— 買い物です。',
  'skillGuide.desc.protocol_float':
    'しばらくの間、場のすべての方團團が上へ浮きます。オーバーフロー線のすぐ下が天井です。あふれそうな山に一息つかせる技です。',
  'skillGuide.desc.scramble':
    '場のすべての方團團の位置をランダムに入れ替えます。既にある着地点の並べ替えなので、一点に重なって弾け飛ぶことはありません。',
  'skillGuide.desc.combo_grace':
    '次の{drops}回のドロップは、合成が起きなくてもコンボが切れません。重ねて使うと大きい方だけが残り、加算はされません。',
  'skillGuide.desc.shake':
    '容器を左右に揺らして山をほぐし、粒を落ち着かせます。揺れている間はドロップできません。',
  'skillGuide.desc.reshuffle':
    '容器を空にして、解放済みの方團團を{count}個もう一度落とします。',
  'skillGuide.desc.fate_swap':
    '方團團をふたつ選び、位置と速度を入れ替えます。新しい位置に乗っている隣はそっと押しのけます。異なる二つが必要です。',
  'skillGuide.desc.shrink_all':
    '場のすべての方團團を同じ大きさまで小さくします。すでに小さい粒はそのまま、あとで合成された粒は元の大きさです。',
  'skillGuide.desc.square_core':
    'このゲーム中は、合成の辺の判定を輪郭ではなく中心の正方形で行います。当たり判定そのものが正方形になり、場にある粒も今後落ちる粒も切り替わります。ゲーム中に一度だけ。',

  'settings.title': '設定',
  'settings.close': '設定を閉じる',
  'settings.modes.heading': 'プレイモード',
  'settings.modes.subtitle': '切り替えは新しいゲームから適用されます',
  'settings.modes.newNote': '新しい顔ぶれと全スキルを使用。スコア上限は高めです。',
  'settings.modes.traditionalNote': '公式の山団団と同じサイズで、最初の 4 スキルのみ使用します。',
  'settings.modes.note':
    '切り替えると現在のゲームはすぐ終了し、再読み込みされます。成績と図鑑の進捗はモードごとに別々に保存されるので、戻せば続きから再開できます。',
  'modeConfirm.title': 'プレイモードを切り替えますか？',
  'modeConfirm.message':
    '「{mode}」への切り替えは次のゲームから適用されます。現在のゲームはすぐ終了し、再読み込みされます。',
  'modeConfirm.confirm': '切り替えてやり直す',
  'modeConfirm.confirmHold': '切り替え（{seconds}）',
  'settings.rules.heading': 'ゲームプレイ',
  'settings.rules.subtitle': 'ルールを変更すると、スコアはランキングに記録されません',
  'settings.rules.master': 'ゲームルールの変更を許可する',
  'settings.rules.masterNote':
    'オンにすると以下のルールを変更できます。オンの間、スコアはランキングに記録されません。',
  'settings.rules.endless': 'エンドレスモード',
  'settings.rules.endlessNote':
    '警告ラインに触れても 5 秒警告とゲーム終了は発生しません。投下の制限はそのままなので、いっぱいになったらスキルで場所を空けます。',
  'settings.rules.more': '（今後追加）',
  'endlessConfirm.title': 'エンドレスモードをオンにしますか？',
  'endlessConfirm.message':
    'このプレイのスコアはランキングに記録されません。あとでエンドレスモードをオフに戻しても、このプレイは記録されません。',
  'endlessConfirm.confirm': 'エンドレスモードをオン',
  'endlessConfirm.confirmHold': 'オンにする（{seconds}）',
  'settings.language.heading': '言語',
  'settings.language.subtitle': 'インターフェースの表示言語',
  'settings.language.note': '初期値はお使いの端末またはブラウザの言語に従います。',
  'settings.leaderboard.heading': 'ランキング',
  'settings.leaderboard.subtitle': '表示名と共有の設定',
  'settings.leaderboard.note':
    '共有がオフのときはスコアがランキングに表示されません。同意すると、以降のスコアは自動でアップロードされ、手動で押すボタンはありません。いつでも変更できます。',

  'help.title': '遊び方',
  'help.close': '説明を閉じる',
  'help.play.heading': '遊び方',
  'help.play.body1':
    '吊り下げられている方團團をクリックするか、スペースキーで落とします。同じ方團團が 2 つくっつくと次の段階に合成され、より上位の方團團の解放と、より高いスコアを目指します。',
  'help.play.body2':
    '落とすたびに合成が続くと COMBO ボーナスが付きます。ボーナスは積み重なり、合成が起きなかった落下でリセットされます。',
  'help.play.body3':
    'スキルはそれぞれ効果が違い、使いこなせばスコアを伸ばせます。コンボと方團團を落とすことで技力が貯まり、技力で好きなスキルを使えます。',
  'help.play.body4':
    '方團團は警告ラインより上には置けません（そこに落ちる場合は投下そのものが起きません）。それでも山がラインを越えてしまったら、5 秒以内に山を崩してください。時間を過ぎるとそのプレイは終了となります。',
  'help.origin.heading': '制作のきっかけ',
  'help.origin.body1':
    '『方團團大作戰』は、『アークナイツ：エンドフィールド』のウェブイベント「OrbiPom! MERGE!」のゲームプレイを下敷きにした、非公式のファン派生版です。',
  'help.origin.body2':
    'あのウェブイベントを遊び終えても物足りなさが残り、何かが足りない気がしていました。もっとスキルや設定、キャラクターを足したら面白くなるのでは？ ちょうどその頃 AI Agent の使い方を学び始めていたこともあり（そもそもウェブゲーム開発はあまり詳しくありません）、自分の要望どおりにプロジェクトまるごと作ってもらおうと考えました（後に、それは望みすぎだと判明します）。実際には、半日かけて公式の山團團を参考に、自分のアイデアを足しながら方團團を 1 つずつ作りました（だからほぼ同じに見える？）。その後も数日かけて Agent と対話しながらソースを直していきました（ソースコードは主に Agent が書き、方團團は私が 1 つずつ手でこねたものです）。',
  'help.origin.body3':
    '今後もっと時間ができたら、いろいろな遊び方やキャラクターをのんびり追加していきたいです（全図鑑？）。PR での協力も大歓迎です！ また、AI との協働成果に対するコミュニティの一般的な見方が、いまも拒否寄りなのかどうかも見てみたいところです……とにかく、楽しんでもらえたら嬉しいです！',
  'help.author.heading': '作者',
  'help.author.avatarAlt': '夜芷冰 のアイコン',
  'help.author.discordAria': 'Discord で 夜芷冰 に連絡する',
  'help.author.githubAria': 'GitHub で 夜芷冰 を見る',
  'help.author.server': 'Discord サーバーに参加',
  'help.author.serverAria': '『方團團大作戰』の Discord サポートサーバーに参加する',
  'help.repo.label': 'GitHub リポジトリ',
  'help.music.heading': '音楽',
  'help.music.lead': 'BGM',
  'help.music.license': 'ライセンス',
  'help.music.promoted': '音楽プロモーション',
  'help.music.download': '無料ダウンロード／ストリーミング',
  'help.copyright.heading': '権利表記',
  'help.copyright.body1':
    'ご注意：本プロジェクトは Hypergryph および Gryphline とは一切関係ありません。「方團團大作戰」はファンが自主制作したウェブゲームにすぎず、本作で使用している素材は 夜芷冰 とコミュニティの協力者が制作したものです。キャラクター名および関連するアートワークの権利は、それぞれの権利者に帰属します。本プロジェクトのソースコードの著作権は 夜芷冰 に帰属します。',
  'help.copyright.body2':
    '本プロジェクトは完全無料で、課金要素も広告もなく、いかなる形でも収益化していません。夜芷冰 の同意なく、「方團團」の素材を商業的な利益のために、またはいずれかの当事者の評判を損なう用途に使用することはできません（他のコミュニティ協力者が提供した素材については、まずご自身でその方の同意を得てください）。',
  'menu.title': 'ゲームを選ぶ',
  'menu.planned': '近日公開',
  'game.merge.name': 'エンドチマージ',
  'game.citybloxx.name': 'エンドチシティ',
  'game.match3.name': 'スリーインナロウ',
  'game.idle.name': 'エンドチ：団円遠征',
  'idle.lobby.tagline': 'オートバトル・オフライン成長・団円遠征',
  'idle.lobby.heading': '遠征準備中',
  'idle.lobby.note': '戦闘と育成のコアシステムは準備完了。ログイン、セーブ、本格的なゲーム画面は次の段階で開放されます。',
  'idle.lobby.preview': 'キャラクター {characters} 名、遠征 {chapters} 章、ボス {bosses} 体を読み込み済み',
  'idle.lobby.loadError': '設定の読み込みに失敗しました。再読み込みしてからお試しください。',
  'chrome.back': 'メニューに戻る',
  'back.title': 'メニューに戻りますか？',
  'back.message': 'このプレイはすでに始まっています。戻る前に現在のスコアを記録します。',
  'back.confirm': 'メニューに戻る',
  'mobile.rotateTitle': '端末を横向きにしてください',
  'mobile.rotateBody':
    '容器とスキル一覧は横向きでないと収まりません。横向きにすると全画面になります。',
  'mobile.landscape': '横向き＋全画面',
  /* ── エンドチシティ / Endchi City ─────────────────────────────── */
  'city.type.apartment': 'アパート',
  'city.type.residential': '住宅街',
  'city.type.mansion': 'ビル',
  'city.type.highrise': '高層ビル',
  'city.type.skyscraper': '超高層ビル',
  'city.type.floors': '{floors} 階',
  'city.type.endless': 'エンドレス',
  'city.type.locked': '人口 {threshold} で解放',
  'city.stats.population': '都市人口',
  'city.stats.buildings': '{count} 棟のビル',
  'city.stats.byType': '種類別のビル',
  'city.stats.byTypeValue': '{count} 棟 · 人口 {population}',
  'city.unlock.progress': '「{name}」まであと {remaining}',
  'city.unlock.all': 'すべてのビルを解放済み',
  'city.unlock.toast': '新ビル解放：{name}',
  'city.board.pickHint': '区画をタップして建築を始める',
  'city.board.gridAria': '街の盤面',
  'city.board.tipLine': '盤面の中心に近いほど人口ボーナスが高くなり、建てたビルを選ぶと建て直しや移築ができます。',
  'city.board.build': '建てる',
  'city.board.built': '完成',
  'city.board.newCity': '街をリセット',
  'city.board.rebuild': '建て直す',
  'city.board.move': '移築',
  'city.board.moveCancel': '移築をやめる',
  'city.board.rebuildHint': '同じ区画に同じ種類のビルを建て直し、完了後に旧ビルを残すか置き換えるか選べます',
  'city.board.moveHint': '移築許可を 1 枚使って、空き区画へビルを移します',
  'city.board.tokens': '移築許可 ×{count}',
  'city.newCity.title': '街全体をリセットしますか？',
  'city.newCity.message': 'すべてのビル・人口・移築許可が消去され、元に戻せません。',
  'city.newCity.confirm': 'リセット',
  'city.move.pickTarget': '移築先の空き区画を選ぶ',
  'city.move.needEmpty': '空き区画にのみ移築できます',
  'city.move.noTokens': '移築許可が必要です',
  'city.move.done': '移築しました',
  'city.rebuild.title': '建て直し完了 — 古いビルを置き換えますか？',
  'city.rebuild.subtitle': '新旧のビルを比較して、古い方を残すか置き換えるか選んでください。',
  'city.rebuild.old': '以前',
  'city.rebuild.new': '新規',
  'city.rebuild.keep': '以前のまま',
  'city.rebuild.replace': '新しいビルに置き換える',
  'city.board.ring': '人口 ×{multiplier}',
  'city.board.accuracy': '正確率',
  'city.board.population': '人口',
  'city.board.floors': '階数',
  'city.board.perfect': 'Perfect',
  'city.board.bonusZones': '人口ボーナス範囲',
  'city.sheet.title': 'ビルの種類を選ぶ',
  'city.sheet.close': '閉じる',
  'city.build.chances': 'チャンス',
  'city.build.chancesAria': '残りチャンス：{left}／{cap}',
  'city.build.hint': 'タップしてブロックを落とす',
  'city.build.hintAfter': '塔の中央に合わせると PERFECT、ずれると傾きがたまります',
  'city.build.balance': 'バランス計',
  'city.build.balanceAria': 'バランス計：安定度 {value}%',
  'city.build.floorsTitle': '階の内訳',
  'city.build.floorLabel': '{floor} 階',
  'city.build.residents': '{count} 人',
  'city.build.finish': '完成',
  'city.build.finishTitle': '完成して精算？',
  'city.build.finishMessage': '現在の階数・正確率・Perfect 数でこのビルを精算します。',
  'city.build.finishConfirm': '完成',
  'city.build.quitTitle': 'このビルを諦める？',
  'city.build.quitMessage': '建築が始まっています。離れると未完成の階は破棄されます。',
  'city.build.quitConfirm': '諦める',
  'city.canvasAria': '工事現場',
  'city.back': '戻る',
  'city.settings.title': '設定',
  'city.settings.aimPreview': '着地点プレビュー補助',
  'city.settings.close': '閉じる',
  'city.result.successTitle': 'ビル完成！',
  'city.result.failTitle': '建築失敗',
  'city.result.failMiss': 'チャンス切れ',
  'city.result.failCollapse': 'ビルが倒壊',
  'city.result.back': '都市へ戻る',
  'city.settings.mode.heading': 'プレイモード',
  'city.settings.mode.subtitle': '従来モードか新モードを選択',
  'city.settings.mode.note': 'モード変更は次のビルから適用されます。建設中に切り替えても今のビルは変わりません。',
  'city.mode.new': '新モード',
  'city.mode.newNote': 'スキルポイントと3種のスキルがあり、クレーンを振り子と左右移動で切り替えられます。',
  'city.mode.traditional': '従来モード',
  'city.mode.traditionalNote': 'スキルなし。クレーンは常に振り子で揺れます。',
  'city.settings.motion.subtitle': 'クレーンの動き',
  'city.settings.motion.note': '新モードのみ切り替え可能。従来モードは振り子に固定されます。',
  'city.motion.pendulum': '振り子',
  'city.motion.slide': '左右移動',
  'city.settings.display.heading': '画面',
  'city.settings.aimPreviewNote': 'タワー上部に薄い着地点プレビューとガイド線を表示します。',
  'city.build.skillPoints': 'スキルポイント',
  'city.skill.immune': '無敵',
  'city.skill.fix': '3階を補正',
  'city.skill.chance': 'チャンス追加',
  'city.build.motionCurrent': 'クレーン：{motion}',
  'city.build.motionHint': '押すといつでも振り子／左右移動を切り替えできます',


  /* ── 城市遊戲說明 / City help ──────────────────────────────────── */
  'city.help.play.heading':
    '基本ルール',
  'city.help.play.body1':
    '街のグリッドで区画を選び、ビルの種類を決めて建設を始めます。クレーンが揺れている間に画面をクリック（またはスペースキー）するとブロックが落ち、塔の上に一層ずつ積み上がります。',
  'city.help.play.body2':
    '落とす位置が塔の中央に近いほど評価が高くなります。PERFECT は人口ボーナスに加算され、ずれると傾きが蓄積します。傾きすぎると倒壊します。1階目は基礎の範囲内に落ちれば必ず PERFECT（正確率 100%）です。傾きが倒壊に近づくほど塔は強く震えて赤く染まり、右側のバランス計が倒壊までの距離を示します。ビルごとの挑戦回数は 3 回で、落とし損ねると 1 回減り、回数が尽きるか倒壊すると失敗です。',
  'city.help.score.heading':
    '人口とボーナス',
  'city.help.score.body1':
    '人口は階数・正確率・PERFECT の回数・区画のリングボーナスで決まり、全階 PERFECT ならさらに ×1.2 が付きます。区画が盤面の中心に近いほど倍率が高く、中心の ×4.0 から外周の ×1.0 まで下がります。',
  'city.help.score.body2':
    '街の総人口が 2,000／8,000／20,000／50,000 に達すると、住宅街・ビル・高層ビル・超高層ビルが解放されます。超高層ビルは階数を無制限に伸ばせ、「完成」で確定できます。建設を 5 回行うごとに移築許可を 1 枚獲得します。',
  'city.help.manage.heading':
    '建て直し・移築・盤面操作',
  'city.help.manage.body1':
    '建てたビルを選んで「建て直す」を押すと、同じ区画に同じ種類のビルを建て直せます。完了後は新旧を比べて、旧ビルを残すか新しいビルに置き換えるかを選びます。移築は移築許可を 1 枚消費し、空き区画にのみ移せます。',
  'city.help.manage.body2':
    '盤面はホイールまたは 2 本指でズーム、1 本指またはマウスのドラッグで移動できます。建設中はズームできません。「街をリセット」はすべてのビル・人口・移築許可を消去し、元に戻せません。',
  'city.help.modes.heading':
    'モードと設定',
  'city.help.modes.body1':
    '従来モードにはスキルがなく、クレーンは常に振り子で動きます。新モードでは 5 階ごとにスキルポイントを 1 得られ、スキルはその建設中のみ有効です：無敵（10 秒間、落とし損ねても回数が減らず倒壊しない）、3階を補正（最新 3 階を PERFECT に）、チャンス追加（回数 +1、上限 5、さらに満タンに補充）。クレーンを振り子と左右移動に切り替えることもできます。',
  'city.help.modes.body2':
    '設定（歯車）ではゲームモード・クレーンの動き・着地プレビュー・言語を切り替えられます。モード変更は次のビルから適用され、着地プレビューは表示だけの補助で判定には影響しません。',

  /* ── 都市ランキング / City leaderboard ────────────────────────────── */
  'city.leaderboard.title': '都市ランキング',
  'city.leaderboard.population': '都市人口',
  'city.leaderboard.value': '{value} 人',
  'city.leaderboard.emptyShare': 'まだ記録がありません —— まず街を作りましょう！',
  'city.leaderboard.emptyNoShare': '共有がオフのため、都市人口はランキングに載りません。',
  'city.leaderboard.self': 'あなたの都市人口：{value} · {total} 人中 {rank} 位',
  'city.leaderboard.selfBeats': 'あなたの都市人口：{value} · 上位 {beats}%（{total} 人中）',
};
