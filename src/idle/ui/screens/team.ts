/**
 * 隊伍畫面：左側角色池（四欄卡片、排序篩選）、右側四個出戰格（可拖曳換位、快速編隊草稿）。
 * Team screen: a character pool on the left (four-column cards with sorting and filtering) and four deployed slots on the right (drag to swap, quick-build draft).
 */

import { t } from '../../../i18n';
import { el } from '../../../ui/dom';
import { memberView, quickTeam, squadPower, TEAM_SIZE, type IdleSave } from '../../core/player';
import { combatPower } from '../../core/stats';
import type { IdleUiContext } from '../context';
import { renderCharGrid } from '../chargrid';
import { attrName, charName, num, portraitUrl, rarityClass } from '../format';
import { localResonanceText } from '../i18nData';
import { attrIcon, uiIcon } from '../icons';
import { evaluateResonance, RAINBOW_START_ENERGY, RAINBOW_ULT_CHARGE, SAME_ELEMENT_ATK_BONUS } from '../../core/resonance';

let dragFrom: number | null = null;
let draft: (string | null)[] = [];
let draftSignature = '';

function syncDraft(save: IdleSave): void {
  const signature = save.team.join('|');
  if (signature === draftSignature) return;
  draftSignature = signature;
  draft = [...save.team];
  while (draft.length < TEAM_SIZE) draft.push(null);
}

function draftTeam(): string[] {
  return draft.filter((id): id is string => id !== null);
}

/** 草稿變更後寫回存檔：隊伍存成緊湊陣列，草稿本身保留空格。 / Writes a draft change back: the save keeps a dense team while the draft keeps its gaps. */
function commitDraft(ctx: IdleUiContext): void {
  const team = draftTeam();
  if (team.length === 0) {
    ctx.toast(t('idle.team.minOne'));

    return;
  }
  draftSignature = team.join('|');
  ctx.commit({ ...ctx.getSave(), team });
}

function toggleDraft(ctx: IdleUiContext, charId: string): void {
  const index = draft.indexOf(charId);
  if (index >= 0) {
    if (draftTeam().length <= 1) {
      ctx.toast(t('idle.team.minOne'));

      return;
    }
    draft[index] = null;
  } else {
    const hole = draft.indexOf(null);
    if (hole >= 0) draft[hole] = charId;
    else if (draft.length < TEAM_SIZE) draft.push(charId);
    else {
      ctx.toast(t('idle.team.draftFull'));

      return;
    }
  }
  commitDraft(ctx);
}

/** 快速編隊：一次湊滿最強的四位，仍寫進草稿（位置可再手動調）。 / Quick team: fills the draft with the strongest four, still editable by hand. */
function applyQuickTeam(ctx: IdleUiContext): void {
  const picked = quickTeam(ctx.getSave(), ctx.config).team;
  draft = [...picked];
  while (draft.length < TEAM_SIZE) draft.push(null);
  commitDraft(ctx);
}

function buildSlot(ctx: IdleUiContext, save: IdleSave, slot: number): HTMLElement {
  const config = ctx.config;
  const charId = draft[slot] ?? null;
  const view = charId === null ? null : memberView(save, config, charId);
  const filled = view !== null;
  const node = el('div', `idle-teamslot${filled ? '' : ' idle-teamslot--empty'}`);
  node.dataset['slot'] = String(slot);

  const order = el('span', 'idle-teamslot__order', String(slot + 1).padStart(2, '0'));
  const pod = el('div', 'idle-teamslot__pod');
  node.append(order);

  if (view === null) {
    const plus = el('span', 'idle-teamslot__plus', '+');
    const label = el('span', 'idle-teamslot__add', t('idle.team.add'));
    pod.append(plus, label);
    node.append(pod);
  } else {
    const frame = el('div', `idle-charframe idle-charframe--r${String(view.character.rarity)} idle-charframe--teamslot`);
    const img = el('img', 'idle-charframe__img');
    img.src = portraitUrl(view.character.portrait);
    img.alt = charName(config, view.character.id);
    img.decoding = 'async';
    img.draggable = false;
    frame.append(img);
    const plate = el('div', 'idle-teamslot__plate');
    const nameRow = el('div', 'idle-teamslot__name');
    nameRow.append(attrIcon(view.character.attribute), el('span', `idle-teamslot__charname ${rarityClass(view.character.rarity)}`, charName(config, view.character.id)), el('span', 'idle-teamslot__lv', `Lv.${String(view.owned.level)}`));
    const metaRow = el('div', 'idle-teamslot__meta');
    metaRow.append(
      el('span', 'idle-teamslot__power', `${t('idle.power')} ${num(combatPower(view.stats))}`),
      el('span', 'idle-teamslot__role', t(`idle.role.${view.character.role}` as Parameters<typeof t>[0])),
    );
    plate.append(nameRow, metaRow);
    pod.append(frame, plate);
    node.append(pod);

    const remove = el('button', 'idle-teamslot__remove');
    remove.type = 'button';
    remove.title = t('idle.grid.remove');
    remove.setAttribute('aria-label', t('idle.grid.remove'));
    remove.append(el('span', undefined, '✕'));
    remove.addEventListener('click', (event): void => {
      event.stopPropagation();
      draft[slot] = null;
      commitDraft(ctx);
    });
    node.append(remove);

    node.draggable = true;
    node.addEventListener('dragstart', (event): void => {
      dragFrom = slot;
      node.classList.add('idle-teamslot--dragging');
      event.dataTransfer?.setData('text/plain', String(slot));
      if (event.dataTransfer !== null) event.dataTransfer.effectAllowed = 'move';
    });
    node.addEventListener('dragend', (): void => {
      dragFrom = null;
      node.classList.remove('idle-teamslot--dragging');
    });
    node.addEventListener('dragover', (event): void => {
      if (dragFrom === null || dragFrom === slot) return;
      event.preventDefault();
      node.classList.add('idle-teamslot--over');
    });
    node.addEventListener('dragleave', (): void => {
      node.classList.remove('idle-teamslot--over');
    });
    node.addEventListener('drop', (event): void => {
      event.preventDefault();
      node.classList.remove('idle-teamslot--over');
      const from = dragFrom;
      dragFrom = null;
      if (from === null || from === slot) return;
      const left = draft[from] ?? null;
      draft[from] = draft[slot] ?? null;
      draft[slot] = left;
      commitDraft(ctx);
    });
  }

  return node;
}

/** 渲染隊伍畫面。 / Renders the team screen. */
export function renderTeam(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  syncDraft(save);
  const screen = el('div', 'idle-screen idle-team');

  const head = el('div', 'idle-screen__head idle-team__head');
  const titleBlock = el('div', 'idle-team__titles');
  titleBlock.append(el('h2', 'idle-screen__title', t('idle.team.title')), el('p', 'idle-muted', t('idle.team.subtitle')));
  const stats = el('div', 'idle-team__stats');
  stats.append(
    el('span', 'idle-team__power', `${t('idle.team.powerLabel', { power: num(squadPower(save, config)) })}`),
    el('span', 'idle-team__owned', t('idle.team.ownedCount', { count: Object.keys(save.ledger.owned).length })),
  );
  const quick = el('button', 'idle-btn idle-btn--sm idle-team__quick');
  quick.type = 'button';
  quick.append(uiIcon('star'), el('span', undefined, t('idle.team.quick')));
  quick.addEventListener('click', (): void => {
    applyQuickTeam(ctx);
  });
  stats.append(quick);
  head.append(titleBlock, stats);
  screen.append(head);

  const layout = el('div', 'idle-team__layout');
  const pool = el('div', 'idle-team__pool');
  pool.append(renderCharGrid(ctx, {
    ctx,
    save,
    draft,
    onPick: (charId): void => toggleDraft(ctx, charId),
    onRemove: (charId): void => {
      const index = draft.indexOf(charId);
      if (index < 0) return;
      draft[index] = null;
      commitDraft(ctx);
    },
  }));

  const stage = el('div', 'idle-team__stage');
  const backdrop = el('img', 'idle-team__bg');
  backdrop.src = `${import.meta.env.BASE_URL}assets/idle/bg/chapter_${String(Math.max(1, Math.min(10, save.progress.chapter)))}.webp`;
  backdrop.alt = '';
  backdrop.decoding = 'async';
  backdrop.draggable = false;
  const grid = el('div', 'idle-team__grid');
  for (let slot = 0; slot < TEAM_SIZE; slot += 1) grid.append(buildSlot(ctx, save, slot));
  stage.append(backdrop, el('div', 'idle-team__shade'), grid);

  const picked = draftTeam();
  const pickedAttrs = picked
    .map((id) => config.characters.characters.find((c) => c.id === id)?.attribute)
    .filter((attr): attr is NonNullable<typeof attr> => attr !== undefined);
  const resonance = evaluateResonance(pickedAttrs);
  const resRow = el('div', 'idle-team__resonance');
  for (const entry of resonance.sameElements) {
    const chip = el('span', 'idle-chip idle-chip--good idle-team__reschip');
    chip.append(attrIcon(entry.attribute), document.createTextNode(localResonanceText('same', { count: entry.count, atkPct: Math.round(SAME_ELEMENT_ATK_BONUS * 100) })));
    resRow.append(chip);
  }
  if (resonance.rainbow) {
    resRow.append(el('span', 'idle-chip idle-chip--accent idle-team__reschip', localResonanceText('rainbow', { energy: RAINBOW_START_ENERGY, chargePct: Math.round(RAINBOW_ULT_CHARGE * 100) })));
  }
  if (resRow.childElementCount === 0) {
    resRow.append(el('span', 'idle-muted idle-team__reshint', localResonanceText('hint', { atkPct: Math.round(SAME_ELEMENT_ATK_BONUS * 100), energy: RAINBOW_START_ENERGY, chargePct: Math.round(RAINBOW_ULT_CHARGE * 100) })));
  }
  stage.append(resRow);

  const note = el('p', 'idle-muted idle-team__note', t('idle.team.picked', { count: picked.length, max: TEAM_SIZE }));
  const footer = el('div', 'idle-team__footer');
  const hint = el('span', 'idle-muted idle-team__drahint');
  hint.append(document.createTextNode(t('idle.team.dragHint')));
  footer.append(hint, note);
  stage.append(footer);

  layout.append(pool, stage);
  screen.append(layout);

  return screen;
}
