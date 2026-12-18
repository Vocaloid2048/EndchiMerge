/**
 * 團團方城市的「?」遊戲說明：沿用主畫面說明彈窗的外觀與作者／音樂／版權段落，
 * 玩法章節換成城市自己的基本玩法、人口加成、重蓋搬遷與模式技能（不含製作緣由）。
 * Endchi City's "?" help popup: reuses the main help popup's look plus the author / music /
 * copyright sections, with the leading chapters replaced by the city's basics, population bonuses,
 * rebuilding/moving and modes/skills (no origin section).
 */

import { createHelp, type HelpSectionSpec, type HelpView } from '../../ui/help';

/**
 * 城市說明開頭的章節；全部文字掛 i18n 鍵，語系一換由 `applyTo()` 改寫。
 * The city help's leading chapters; all copy is tagged with i18n keys and rewritten by `applyTo()` on a locale change.
 */
export const CITY_HELP_SECTIONS: readonly HelpSectionSpec[] = [
  {
    headingKey: 'city.help.play.heading',
    bodyKeys: ['city.help.play.body1', 'city.help.play.body2'],
  },
  {
    headingKey: 'city.help.score.heading',
    bodyKeys: ['city.help.score.body1', 'city.help.score.body2'],
  },
  {
    headingKey: 'city.help.manage.heading',
    bodyKeys: ['city.help.manage.body1', 'city.help.manage.body2'],
  },
  {
    headingKey: 'city.help.modes.heading',
    bodyKeys: ['city.help.modes.body1', 'city.help.modes.body2'],
  },
];

export interface CityHelpOptions {
  /** 掛載點（城市舞台）。 / Mount point (the city stage). */
  readonly host: HTMLElement;
}

/**
 * 建立城市說明彈窗並掛到舞台；初始隱藏，由「?」按鈕呼叫 `open()`。
 * Builds the city help popup into the stage; hidden until the "?" button calls `open()`.
 */
export function createCityHelp(options: CityHelpOptions): HelpView {
  return createHelp({ host: options.host, sections: CITY_HELP_SECTIONS });
}
