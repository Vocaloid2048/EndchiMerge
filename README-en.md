# EndchiMerge - 方團團大作戰
![alt text](docs/endchi-screenshot.png)
> *“Stack two identical Endchi together and they reunite into a bigger one.”*<br>

[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![AI Contribution](https://raw.githubusercontent.com/Essk/ai-contribution-level/main/badges/level-4.svg)](https://github.com/Essk/ai-contribution-level)


![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-B73BFE?style=flat&logo=vite&logoColor=FFD62E)
![Matter.js](https://img.shields.io/badge/Matter.js-4B5562?style=flat)
![Canvas 2D](https://img.shields.io/badge/Canvas_2D-E34F26?style=flat&logo=html5&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat&logo=vitest&logoColor=white)


| <span style="color:#FF99CC">📢 Think it's fun? Share it with a friend!</span><br> | [Click to play](https://endchi.voc2048.com) [EdgeOne for CN](https://cn-endchi.voc2048.com) |
|-|-|
| <span style="color:#05C189">📧 Suggestions or bug reports</span><br>| [Tell us in an issue](https://github.com/Vocaloid2048/EndchiMerge/issues) |

## <span style="color:#C3D630"> 🚧 Please note
### This is an unofficial fan project
- EndchiMerge is an unofficial fan-made spin-off built on the gameplay of the "OrbiPom! MERGE!" web event from *Arknights: Endfield*.
- The inspiration and the gameplay are drawn from that event.
- This project is **completely free** and will never be monetised in any form, including in-app purchases or ads.

### On data collection
- We do not collect any personally identifiable information.
- That said, if we detect suspicious behaviour (cheating, abuse), we may block that IP address from all future access.

### AI usage statement
- In this project the dumplings are entirely hand-drawn; AI agents were used to generate the code and part of the documentation.
![Figma Endchi](docs/figma-endchi.png)

### Copyright
Please note: this project is not affiliated with Hypergryph or Gryphline. *EndchiMerge* is simply a web game made by a fan; the assets used in it were created by 夜芷冰 (Vocaloid2048) and community contributors, and all character names and related artwork remain the property of their respective rights holders. The copyright of this project's source code belongs to 夜芷冰.

This project is completely free, with no in-app purchases and no ads, and is not monetised in any form. Without 夜芷冰's consent, the “方團團” (Endchi) assets may not be used for commercial profit or for any purpose that damages the reputation of any party (for assets contributed by other community members, please obtain their consent first).

## <span style="color:#569CD6">🗂️ Game menu</span>

The site opens on a menu: one tile per game (art above, name below). Press a tile to enter; the back button at the game's top-left corner returns here.

- `?game=merge` opens EndchiMerge directly; no parameter means the menu. Switching always reloads — the level table, the physics world and the leaderboard token are built only at the moment a game is entered.
- Backing out of a started run (at least one drop) asks first, with the confirm button locked for five seconds; a run with no drop leaves at once. Cancelling stays in the run with its state intact.
- Endchi City saves after every build step, so its back button returns to the menu at once.
- Games that are not out yet (Three in a Row) are marked "Coming soon" and disabled on the menu; Endchi City opens directly at `?game=citybloxx` and Endchi: Reunion Expedition at `?game=idle` (the expedition is a P3 local-save prototype with an illustrated battle stage and animated boss fights, auto stage clearing and auto boss runs, a "cancel" that keeps farming mobs when a boss is too strong, a deterministic per-minute yield readout and an attribute icon row, offline settlement, a four-per-row character grid with sorting and a dropdown filter plus quick team building, character growth and worn gear, gacha, gear, a compendium of characters, bosses and achievements, and a tech tree; Firebase sign-in and cloud saves await P2).
- Adding a game means one row in `src/game/gameCatalog.ts` plus one boot branch in `src/main.ts`; see `docs/menu.md`. Menu art is composed from the character portraits by `npm run menu-art`.

## <span style="color:#569CD6">🎮 How to play</span>
Click the dumpling hanging above or press Space to drop it! When two identical dumplings touch, they merge into the next level — the goal is to unlock higher levels and rack up a higher score.

Merging on consecutive drops builds up a COMBO score bonus. The bonus accumulates until a single drop fails to trigger a COMBO, at which point it resets.

Make good use of the skills with different effects to push your score higher; you earn SP (skill points) from combos and from dropping dumplings, and SP can be traded for specific skills.

If the stack grows too tall and crosses the warning line, you have 5 seconds to clear it — time out and the run is over.

## <span style="color:#569CD6">🧩 Merge chain / codex</span>

| Level | Character | Level | Character |
|:--:|:--|:--:|:--|
| 1 | 萊萬汀 | 6 | 莊方宜 |
| 2 | 潔爾佩塔 | 7 | 弭弗 |
| 3 | 伊馮 | 8 | 卡繆 |
| 4 | 湯湯 | 9 | 訣 |
| 5 | 洛茜 | 10 | 梨諾 |


## <span style="color:#569CD6">⚡ SP and skills</span>
| Skill | Effect | Cost |
|:--|:--|:--:|
| 當棄即棄！ (Cast Off) | Pick one dumpling in the container and remove it; the dumplings above fall into the gap | 1 |
| 協議：浮動 (Protocol: Levitate) | Lift **all** dumplings upward for a while (greatly increasing merge chances); they stop at an invisible plane just below the warning zone | 2 |
| 搖晃！ (Shake Up!) | Shake the whole container side to side like an earthquake to loosen jammed dumplings | 3 |
| 命運互換 (Fated Exchange) | Pick **two** dumplings, swap their positions and stir the physics around them | \* |

> \* Unlock condition: unlocks once you have **spent 6 SP in total**, and using it resets that running total, and so on.

> The skill table is defined in JSON too — the number of skills is not hard-coded, and the SP cap defaults to 3 (settable to any integer from 1 to 10).
> A skill is charged only when its effect **actually runs**: nothing is charged while picking, and cancelling refunds nothing. **Dropping is
> blocked** while a skill is active (including while a target is being picked).

## <span style="color:#569CD6">🏙️ Endchi City</span>

A stacking city-builder on a 16×16 grid (`?game=citybloxx`): pick a plot and a building type, then stack dumplings floor by floor at the construction site. Total city population is your score, and reaching population milestones unlocks better building types. See [`docs/citybloxx.md`](docs/citybloxx.md) for the full rules (Chinese) and architecture notes.

### Basics

- **Grid**: 16×16 plots. Select an empty plot → choose an unlocked building type → enter the site. Select a built plot to Rebuild or Move it.
- **Construction site**: click the screen (or press Space) while the crane swings to drop a block; it inherits the crane's horizontal velocity and flies in a parabola to the tower top, where only the central rounded square counts as the collision core.
- **Verdicts**: landings near the centre score better (PERFECT / GOOD / crooked); offsets accumulate lean, and too much brings the tower down. Any first floor landing on the ±300 foundation pad is always PERFECT (100% accuracy) and keeps its actual landing x (no centring); later floors aim from there. As lean builds, the blocks tremble and redden, and the balance meter shows how close the tower is to falling (stability %; on phones it floats beside the site, on desktop it spans full width below population with larger type). Each building has 3 chances — a miss spends one, and running out or collapsing fails the build.
- **Completion**: reach the type's floor count (the Skyscraper is endless — press Finish to settle). An all-PERFECT tower gets an extra population bonus.

### Plot bonuses and building types

- **Eight ring zones**: multipliers from the centre outwards are ×4.0 / ×3.5 / ×3.0 / ×2.5 / ×2.0 / ×1.5 / ×1.0 / ×1.0.
- **Population formula**: `Σ floor accuracy × floors^0.5 × type base × (1 + PERFECT count / 5) × ring multiplier × (all-PERFECT ? 1.2 : 1)`.
- **Unlock thresholds** (based on peak city population, never downgraded):

| Type | Floors | Unlocks at | Centre all-PERFECT population |
| --- | ---: | ---: | ---: |
| Apartment | 10 | 0 | 1,002 |
| Residential | 20 | 2,000 | 4,991 |
| Tower | 30 | 8,000 | 20,014 |
| High-rise | 40 | 20,000 | 37,431 |
| Skyscraper | Endless | 50,000 | 302,400 at 100 floors |

- Each plot always shows four dumplings drawn deterministically from the roster by a coordinate hash; floors cycle through their portraits.

### Modes, skills and management

| Mode | Skills | Crane movement |
| --- | --- | --- |
| Traditional | None | Pendulum only |
| New (default) | 1 skill point every 5 floors (current build only): Immunity (10 s with no chance loss and no collapse), Fix three floors (latest 3 floors become PERFECT), Extra chance (+1 chance, up to 5, then refill) | Switch between pendulum and side-to-side |

- **Rebuild**: rebuild the same type on the same plot; when done, a comparison dialog lets you keep the old building or replace it. Failure or keeping the old one leaves it untouched.
- **Move**: every 5 build attempts (success or failure) earns 1 move token; spend one to move a building to any empty plot, with population recalculated using the new plot's ring.
- **Reset entire city**: the light-red top-bar button asks for confirmation, then clears every building, all population and all move tokens (cannot be undone).
- **Leaderboard**: the trophy button in the top-right row beside "?", settings and music (same spot on the board and the construction screen) opens the city leaderboard (all-time Top 100 ranked by city population). The first open asks for a display name and sharing consent; both can be changed later in settings. The city has its own board (`game=citybloxx`), kept apart from EndchiMerge.
- **Zoom & pan**: mouse wheel / two-finger zoom (1×–3×) and drag-to-pan on the grid; zoom is locked while building.
- **Settings & help**: the gear switches game mode, crane movement, landing preview assist and language (Traditional Chinese / Simplified Chinese / Cantonese / English / Japanese); the "?" opens the full game guide. Progress is saved locally in `localStorage`; a mode change applies to the next building.
- Supports `prefers-reduced-motion` (no wobble, tremble, pulse, flash or collapse animation; warning tint and meter readings remain), keyboard controls (Space/Enter to drop, Esc to close dialogs) and screen-reader labels; phones use an upright layout and PCs get a separate landscape layout (desktop applies from 900×500; the stage scales uniformly at a fixed aspect without stretching — wide viewports letterbox at the sides, and narrowing the window shrinks those side margins first before scaling down). The mobile layout enlarges the board-card and site text, shows the crane switch hint, opens up the bottom spacing, and disables the blue tap highlight and text selection. The desktop crane toggle is centred with a short switch hint.

## 🤔 Why this exists
After finishing that web event I still wanted more — it felt like it was missing a bit of fun. I wondered whether adding some new skills, settings and characters would make it more enjoyable.

I had also just started trying to learn how to use AI agents (and I was not very familiar with web game development), so I planned to have an agent complete the whole project on its own from my requirements (though I later found I was overthinking it). In the end I spent half a day referencing the official 山團團 and then built each dumpling myself with my own ideas on top (which is why they look almost the same?).

I then spent a few more days going back and forth with the agent while fixing up the source code (so the code is mostly written by the agent, but I hand-modelled every dumpling myself, one at a time).

I hope that when I have more free time later I can slowly add more fun gameplay and characters (a full codex?), and collaboration through PRs is very welcome! I am also curious whether the community's mainstream view of AI-collaboration output is still mostly rejection…

Either way, I hope you have fun playing!

## 💻 Running locally
<details>
Node.js 22 or newer is recommended.

```bash
# 1. Clone the repo
git clone https://github.com/Vocaloid2048/EndchiMerge.git

# 2. Enter the directory
cd EndchiMerge

# 3. Install dependencies
npm install

# 4. Start the dev server (front end + back end + database, one command)
npm run dev
```

Other commands:

```bash
npm run build      # typecheck + bundle
npm run preview    # preview the production build
npm run typecheck  # typecheck only
npm test           # run tests (Vitest, once; includes real SQL against an in-memory database)
npm run test:watch # tests in watch mode
npm run dev:web    # front end only (pure UI work; the API is not reachable)
npm run db:migrate # create the tables in whatever DATABASE_URL names (all three dialects supported)
```
</details>

### Contributors
<a href="https://github.com/Vocaloid2048/EndchiMerge/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Vocaloid2048/EndchiMerge" />
</a>

---

## <span style="color:#569CD6">🎵 Music credit</span>

The in-game background music is **Take A Walk** by Hotham. With thanks to the artist.

- **Music**: Take A Walk by Hotham — https://soundcloud.com/hothammusic
- **License**: Creative Commons — Attribution 3.0 Unported — CC BY 3.0
- **Free Download / Stream**: https://links.al/elY
- **Music promoted by Audio Library**: https://links.al/youtube

---

[繁體中文版](README.md)
