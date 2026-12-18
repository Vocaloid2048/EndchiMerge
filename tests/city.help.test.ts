/**
 * 城市說明章節的單元測試：章節順序、不含製作緣由，以及五個語系都查得到每一句。
 * Unit tests for the city help chapters: order, no origin section, and every line resolving in all five locales.
 */

import { describe, expect, it } from 'vitest';
import { CITY_HELP_SECTIONS } from '../src/city/ui/help';
import { MESSAGES } from '../src/i18n/messages';
import { LOCALES } from '../src/i18n/locale';

describe('城市說明章節 / city help sections', () => {
  it('covers basics, bonuses, rebuilding/moving and modes without an origin section', () => {
    expect(CITY_HELP_SECTIONS.map((section) => section.headingKey)).toEqual([
      'city.help.play.heading',
      'city.help.score.heading',
      'city.help.manage.heading',
      'city.help.modes.heading',
    ]);
    for (const section of CITY_HELP_SECTIONS) {
      expect(section.headingKey).not.toContain('origin');
      expect(section.bodyKeys.length).toBeGreaterThan(0);
    }
  });

  it('resolves every heading and body line in all five locales', () => {
    for (const locale of LOCALES) {
      for (const section of CITY_HELP_SECTIONS) {
        expect(MESSAGES[locale][section.headingKey].trim().length, `${locale} ${section.headingKey}`).toBeGreaterThan(0);
        for (const key of section.bodyKeys) {
          expect(MESSAGES[locale][key].trim().length, `${locale} ${key}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
