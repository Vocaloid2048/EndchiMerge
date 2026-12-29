/**
 * 排行榜資料層的伺服器版：與本機版共用 `createPlayerRecord`，只有「榜從哪裡來」不同。
 * The server-backed leaderboard data layer: it shares `createPlayerRecord` with the local build and differs only in where the board comes from.
 *
 * 提交的永遠是「某一局自己的數字」，憑證在開局時鑄（`beginRun()`），失敗一律不影響遊戲本身。
 * Submissions are always one run's own numbers, the token is minted at `beginRun()`, and no failure ever touches the game itself.
 */

import type { LocalStore, StorageBackend } from './localStore';
import {
  DEFAULT_MODE,
  isModeId,
  modeKeys,
  type BoardMode,
  type ModeId,
} from './mode';
import {
  createPlayerRecord,
  LEADERBOARD_CATEGORIES,
  LEADERBOARD_LIMIT,
  type LeaderboardCategory,
  type LeaderboardEntry,
  type LeaderboardKeys,
  type LeaderboardRun,
  type LeaderboardSnapshot,
  type LeaderboardSource,
} from './leaderboard';

/**
 * 送得出去的 `fetch`；宣告成自己的型別是為了可以注入（測試不必起伺服器）。
 * The `fetch` this module calls, declared as its own type so it can be injected (tests need no server).
 */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * 單一請求的最長等待；逾時當作拿不到（保留上一次的榜）。
 * The per-request timeout; a timeout counts as "not fetched" (the previous board is kept).
 */
const DEFAULT_TIMEOUT_MS = 8_000;

/**
 * 一次抓榜最多要幾列；不得超過伺服器自己的上限（`handlers.ts` 的 `MAX_BOARD_LIMIT` = 200）。
 * The most rows one board fetch may ask for; never above the server's own cap (`MAX_BOARD_LIMIT` = 200 in `handlers.ts`).
 */
const MAX_BOARD_LIMIT = 200;

export interface RemoteLeaderboardOptions {
  /**
   * API 的根路徑；預設空字串 ＝ 同源（`/api/…`）。前後端不同網域時才要填，且伺服器要設 `ALLOWED_ORIGIN`。
   * The API's base path; empty by default (same-origin `/api/…`). Only set it when the origins differ, and the server then needs `ALLOWED_ORIGIN`.
   */
  baseUrl?: string;
  /**
   * 共用的本地儲存層（見 `game/localStore.ts`）。
   * The shared local store (see `game/localStore.ts`).
   */
  store?: LocalStore;
  /**
   * 自行注入儲存體；未提供 `store` 時才用。
   * A storage backend to inject; used only when `store` is absent.
   */
  storage?: StorageBackend | null;
  /**
   * 覆寫儲存鍵；測試用。
   * Overrides the storage keys (tests).
   */
  keys?: LeaderboardKeys;
  /**
   * 顯示名次數；預設 `LEADERBOARD_LIMIT`。
   * How many rows to show; defaults to `LEADERBOARD_LIMIT`.
   */
  limit?: number;
  /**
   * 時鐘；測試用。
   * A clock override (tests).
   */
  now?: () => number;
  /**
   * 覆寫玩家識別碼；測試用。
   * Overrides the player id (tests).
   */
  playerId?: string;
  /**
   * 覆寫防竄改用的鹽；測試用。
   * Overrides the integrity salt (tests).
   */
  salt?: string;
  /**
   * 客戶端版本，隨每一筆提交送出；伺服器存進 `scores.version` 備查。
   * The client version, sent with every submission; the server keeps it in `scores.version` for reference.
   */
  version?: string;
  /**
   * 這個頁面開局時的模式；提交與「我的最高分」都按它算（預設新玩法）。
   * The mode this page started with; both the submission and "my best" follow it (default: the new mode).
   */
  mode?: ModeId;
  /**
   * 榜所屬的遊戲；不填就不送，伺服器當作方團團大作戰（既有 merge 頁面的行為不變）。
   * Which game the board belongs to; omitted sends nothing and the server assumes merge (merge's existing behaviour is unchanged).
   */
  game?: 'merge' | 'citybloxx';
  /**
   * 注入 `fetch`；測試用。
   * Injects `fetch` (tests).
   */
  fetch?: FetchLike;
  /**
   * 單一請求的最長等待毫秒；預設 8000。
   * The per-request timeout in ms; defaults to 8000.
   */
  timeoutMs?: number;
}

/**
 * 榜上一列（伺服器回的形狀）。
 * One board row (the server's shape).
 */
interface ServerEntry {
  readonly rank: number;
  readonly name: string;
  /** 顯示用的四位數號；伺服器沒給或不合法時為空字串。 */
  readonly tag: string;
  /** 這一列屬於哪個模式；伺服器沒給時當作新玩法。 */
  readonly mode: ModeId;
  readonly score: number;
  readonly durationMs: number;
  readonly maxCombo: number;
  readonly merges: number;
  readonly at: number;
}

/**
 * 一個分類的榜（快取的就是這一塊）。
 * One category's board (this is what gets cached).
 */
interface BoardResponse {
  readonly total: number;
  readonly entries: readonly ServerEntry[];
  readonly self: ServerEntry | null;
}

/* ── 解析 / parsing ───────────────────────────────────────────────────────── */

/**
 * 把不知道是什麼的東西收成一個物件；回應一律當作不可信，每格都要自己驗。
 * Narrows something unknown into an object; responses are untrusted, so every field is checked.
 */
function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

/**
 * 讀一個非負整數；不是數字就回 `fallback`。
 * Reads a non-negative integer, falling back when the value is not a number.
 */
function readCount(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.trunc(value))
    : fallback;
}

/**
 * 讀一個非空字串。
 * Reads a non-empty string.
 */
function readText(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function parseServerEntry(raw: unknown): ServerEntry | null {
  const record = asRecord(raw);
  if (record === null) return null;

  const rank = record['rank'];
  if (typeof rank !== 'number' || !Number.isFinite(rank) || rank < 1) return null;

  const tag = record['tag'];

  return {
    rank: Math.trunc(rank),
    name: typeof record['name'] === 'string' ? record['name'] : '',
    /* 形狀不對就當沒有號 —— 它是拿來顯示的，寧可少顯示也不要印出垃圾。 */
    tag: typeof tag === 'string' && /^\d{4}$/u.test(tag) ? tag : '',
    mode: isModeId(record['mode']) ? record['mode'] : DEFAULT_MODE,
    score: readCount(record['score']),
    durationMs: readCount(record['durationMs']),
    maxCombo: readCount(record['maxCombo']),
    merges: readCount(record['merges']),
    at: readCount(record['at']),
  };
}

/**
 * 解析一個榜；形狀不對回 `null`（呼叫端會保留舊的，而不是把榜清空）。
 * Parses one board; `null` when the shape is wrong (the caller keeps the old board rather than blanking it).
 */
function parseBoard(raw: unknown): BoardResponse | null {
  const record = asRecord(raw);
  if (record === null || record['ok'] !== true) return null;

  const rawEntries = record['entries'];
  if (!Array.isArray(rawEntries)) return null;

  const entries: ServerEntry[] = [];
  for (const item of rawEntries) {
    const entry = parseServerEntry(item);
    /* 壞掉的那一列跳過就好：一列壞掉不該讓整張榜消失。 */
    if (entry !== null) entries.push(entry);
  }

  return { total: readCount(record['total'], entries.length), entries, self: parseServerEntry(record['self']) };
}

/**
 * 伺服器的一列 → 介面的一列；`id` 留空是刻意的（伺服器不外洩裝置碼，「哪一列是我」由 `self` 回答）。
 * A server row → an interface row; `id` is empty on purpose (the server never exposes device ids — "which row is mine" is answered by `self`).
 */
function toEntry(entry: ServerEntry): LeaderboardEntry {
  return {
    id: '',
    name: entry.name,
    tag: entry.tag,
    mode: entry.mode,
    score: entry.score,
    durationMs: entry.durationMs,
    maxCombo: entry.maxCombo,
    merges: entry.merges,
    at: entry.at,
  };
}

/* ── 建立 / construction ──────────────────────────────────────────────────── */

export function createRemoteLeaderboard(
  options: RemoteLeaderboardOptions = {},
): LeaderboardSource {
  const baseUrl = (options.baseUrl ?? '').replace(/\/+$/u, '');
  const limit = Math.max(1, Math.trunc(options.limit ?? LEADERBOARD_LIMIT));
  const version = options.version ?? '';
  const timeoutMs = Math.max(1, Math.trunc(options.timeoutMs ?? DEFAULT_TIMEOUT_MS));
  const runMode = options.mode ?? DEFAULT_MODE;
  const game = options.game;

  const player = createPlayerRecord({
    store: options.store,
    storage: options.storage,
    keys: { ...(options.keys ?? {}), profile: options.keys?.profile ?? modeKeys(runMode).profile },
    now: options.now,
    playerId: options.playerId,
    salt: options.salt,
  });

  const fetcher: FetchLike | null =
    options.fetch ?? (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null);

  /* 沒有 `fetch`（很舊的瀏覽器、或某個測試環境）就整個網路層停用，但遊戲照跑。 */
  if (fetcher === null) {
    console.warn('[leaderboard] fetch is unavailable; the board will stay empty');
  }

  /** 各模式篩選 × 各分類最近的榜。抓不到時不動它 —— 稍舊但真實的排名好過把榜清空。 */
  const boards = new Map<string, BoardResponse>();
  /** 正在抓的「篩選 × 分類」，避免同一個組合同時打好幾個請求。 */
  const fetching = new Set<string>();

  /** 快取鍵：篩選與分類一起，不然換篩選會讀到另一個模式的榜。 */
  const cacheKey = (mode: BoardMode, category: LeaderboardCategory): string => `${mode}|${category}`;

  /** 這一局的憑證；還沒鑄好或鑄失敗時是 `null`。 */
  let token: { runId: string; token: string } | null = null;
  let minting = false;

  /**
   * 這一局目前為止的數字，以及「這一局刷新過任何一個最大值嗎」。
   * This run's numbers so far, and whether this run has improved any maximum.
   *
   * 上載的唯一判斷依據；刻意不用 store 的 `revision` —— 它涵蓋解鎖清單，會讓「只解鎖了新角色」
   * 也觸發一次伺服器收不了的提交。
   * They are the only basis for uploading; the store's `revision` is deliberately not used — it covers the unlock set, so "an unlock with no new score" would trigger a submission the server cannot accept.
   */
  let latestRun: LeaderboardRun | null = null;
  let improved = false;
  /**
   * 每真正刷新一次就 +1；上載完成時靠它判斷「送出之後有沒有又刷新過」。
   * Bumped on every real improvement; settling compares it to tell "something improved while the
   * upload was in flight".
   */
  let improvementSeq = 0;

  let uploading = false;

  const notify = (): void => {
    player.notify();
  };

  /**
   * 發一個請求並讀回 JSON；讀不回 JSON 一律當作 `data: null`（呼叫端只看狀態碼）。
   * Sends one request and reads the JSON back; a non-JSON body becomes `data: null` (callers only look at the status).
   */
  async function send(
    path: string,
    init: { method: string; body?: unknown; keepalive?: boolean },
  ): Promise<{ status: number; data: unknown }> {
    if (fetcher === null) return { status: 0, data: null };

    const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(timeoutMs) : undefined;

    const response = await fetcher(`${baseUrl}${path}`, {
      method: init.method,
      ...(init.body === undefined
        ? {}
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(init.body) }),
      /*
       * `keepalive` 是關分頁那一次上載的關鍵：`pagehide` 之後瀏覽器會殺掉未完成的請求。
       * `keepalive` is what makes the page-close upload work: the browser kills unfinished requests after `pagehide`.
       */
      ...(init.keepalive === true ? { keepalive: true } : {}),
      ...(signal === undefined ? {} : { signal }),
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    return { status: response.status, data };
  }

  /* ── 抓榜 / fetching the board ──────────────────────────────────────────── */

  async function fetchCategory(category: LeaderboardCategory, mode: BoardMode): Promise<void> {
    const key = cacheKey(mode, category);
    if (fetching.has(key)) return;

    fetching.add(key);

    try {
      const query = new URLSearchParams({
        category,
        limit: String(Math.min(limit, MAX_BOARD_LIMIT)),
        /* 帶上自己，回應才會附 `self`（名次與「超越多少百分比」都靠它）。 */
        deviceId: player.playerId,
        /* 伺服器按這個篩選決定列哪幾列（`all` 就是兩個模式一起列）。 */
        mode,
        ...(game === undefined ? {} : { game }),
      });

      const { status, data } = await send(`/api/leaderboard?${query.toString()}`, { method: 'GET' });
      if (status !== 200) return;

      const board = parseBoard(data);
      if (board === null) return;

      boards.set(key, board);
      notify();
    } catch {
      /* 連不上（離線、逾時、CORS 被擋）：保留上一次的榜，不清空。 */
    } finally {
      fetching.delete(key);
    }
  }

  function refresh(mode: BoardMode = 'all'): void {
    for (const category of LEADERBOARD_CATEGORIES) void fetchCategory(category, mode);
  }

  /**
   * 抓一次分數榜並回傳玩家自己在伺服器上的最高分；拿不到回 `null`。
   * Fetches the score board once and resolves the player's own best on the server; `null` when unavailable.
   *
   * 直接複用 `fetchCategory('score')` —— 它的回應本來就帶 `self`，抓完讀快取即可。已在抓、
   * 離線或沒上傳過時拿不到 `self`，回 `null`（呼叫端保留本機值）。
   * Reuses `fetchCategory('score')` — its response already carries `self`, so read the cache after.
   * A fetch already in flight, an offline moment or never having uploaded all leave `self` absent,
   * resolving `null` (the caller keeps the local value).
   */
  async function fetchOwnBest(): Promise<number | null> {
    await fetchCategory('score', runMode);

    return boards.get(cacheKey(runMode, 'score'))?.self?.score ?? null;
  }

  /* ── 開局與提交 / starting a run and submitting it ──────────────────────── */

  function beginRun(): void {
    /* 新的一局：上一局的數字與「刷新過」的旗標都不再有意義。 */
    latestRun = null;
    improved = false;

    if (fetcher === null || minting) return;

    minting = true;

    void (async () => {
      let minted = false;

      try {
        const { status, data } = await send('/api/run/start', {
          method: 'POST',
          body: { deviceId: player.playerId },
        });

        const record = asRecord(data);
        const runId = record === null ? null : readText(record['runId']);
        const signed = record === null ? null : readText(record['token']);

        if (status !== 200 || runId === null || signed === null) {
          console.warn(`[leaderboard] could not start a run (${String(status)})`);
          token = null;
        } else {
          token = { runId, token: signed };
          minted = true;
        }
      } catch {
        /* 離線：這一局不會被上載；下一個 `beginRun()` 會再試一次。 */
        /* Offline: this run cannot be uploaded; the next `beginRun()` tries again. */
        token = null;
      } finally {
        minting = false;
      }

      /*
       * 憑證是非同步鑄造的：開局之後、憑證回來之前就刷新過的成績（城市的 `record()` 與
       * `beginRun()` 幾乎同時發生）在這裡補送一次，否則那一筆要等下一次刷新才有機會出門。
       * The token is minted asynchronously: an improvement recorded after beginRun but before the
       * token arrived (the city records almost at the same moment as it begins a run) is uploaded
       * here, or it would wait for the next improvement before it could ever leave.
       */
      if (minted && improved && latestRun !== null && player.sharing) sync();
    })();
  }

  /**
   * 把一個已經開始的局送上去；`drops` 未提供時取 `merges`（伺服器下界是「合成 ≤ 投放」，少報是安全的）。
   * Sends one already-started run; `drops` falls back to `merges` (the server's lower bound is "merges ≤ drops", so under-reporting is safe).
   */
  function submit(run: LeaderboardRun): void {
    const pending = token;
    if (pending === null) return;

    /* 送出的是「此刻」的數字；完成時拿這個序號判斷期間有沒有更新的刷新。
     * The numbers sent are the ones at this moment; settling uses this sequence to see whether a
     * newer improvement arrived while the request was in flight. */
    const seq = improvementSeq;

    const merges = Math.max(0, Math.trunc(run.merges));
    const body = {
      runId: pending.runId,
      token: pending.token,
      deviceId: player.playerId,
      displayName: player.displayName,
      score: Math.max(0, Math.trunc(run.score)),
      durationMs: Math.max(0, Math.trunc(run.durationMs ?? 0)),
      merges,
      drops: Math.max(merges, Math.trunc(run.drops ?? 0)),
      maxCombo: Math.max(0, Math.trunc(run.maxCombo)),
      version,
      /* 這一局是哪個模式：伺服器據此寫進 `scores.mode`，並更新那個模式的 profile。 */
      /* Which mode this run belongs to: the server records it in `scores.mode` and updates that mode's profile. */
      mode: run.mode ?? runMode,
      ...(game === undefined ? {} : { game }),
    };

    uploading = true;

    void (async () => {
      try {
        const { status, data } = await send('/api/score', { method: 'POST', body, keepalive: true });

        if (status === 200) {
          /*
           * 200 不代表上榜了：伺服器對合理與不合理的提交都回 200，只差在 `verified`
           * （不合理的存進 `scores` 但不進 `profiles`，留作審計）。
           * A 200 does not mean it reached the board: the server answers 200 either way, differing only in `verified` (implausible ones are stored in `scores` but never reach `profiles`).
           */
          const verdict = asRecord(data);

          if (verdict !== null && verdict['verified'] === false) {
            console.warn(`[leaderboard] submission was not counted (${String(verdict['reason'] ?? 'unknown')})`);
          }

          settled(seq);
          refresh(runMode);

          return;
        }

        /*
         * 4xx（除了 429）是定論：這一筆永遠不會被接受，留著只會每次上載都重試同一個必敗的請求。
         * A 4xx other than 429 is final: the submission will never be accepted, so keeping it would retry a doomed request on every upload.
         */
        if (status >= 400 && status < 500 && status !== 429) {
          console.warn(`[leaderboard] submission refused (${String(status)})`, data);
          settled(seq);

          return;
        }

        /* 429 與 5xx 留著：前者是「等一下再送」，後者是「伺服器那邊暫時的事」。 */
        console.warn(`[leaderboard] submission deferred (${String(status)})`);
      } catch {
        /* 網路層失敗（離線、逾時）：留著，下一次 `sync()` 再送。 */
        console.warn('[leaderboard] submission failed; it will be retried');
      } finally {
        uploading = false;
      }
    })();
  }

  /**
   * 伺服器已經對這一筆表態了（不論接受或拒絕）：標記清掉，狀態同步一次。
   * The server has ruled on this submission (accepted or not): clear the marker and sync state once.
   *
   * `seq` 與送出的那一刻比對：期間又刷新過就**留著** `improved`，否則那筆新分數會卡在「旗標被誤清」
   * 的縫隙裡，直到下一次刷新才有機會送出 —— 而最後一次刷新之後就沒有「下一次」了。
   * Compares `seq` with the moment of submission: if something improved in the meantime, `improved`
   * **stays set**, otherwise that newer score would sit in the gap left by a wrongly cleared flag
   * until the next improvement — and after the last improvement there is no next one.
   */
  function settled(seq: number): void {
    if (improvementSeq !== seq) {
      notify();

      return;
    }

    improved = false;
    player.markUploaded();
    notify();
  }

  function sync(): boolean {
    if (!player.sharing) return false;
    if (latestRun === null || !improved) return false;
    if (token === null) return false;
    if (uploading) return false;

    submit(latestRun);

    return true;
  }

  /* ── 介面 / the interface ─────────────────────────────────────────────── */

  return {
    get displayName(): string {
      return player.displayName;
    },

    setDisplayName(name: string): void {
      if (name === player.displayName) return;

      player.setDisplayName(name);

      /*
       * 快取裡自己那一列先改名字（樂觀更新）：伺服器要等下一次提交才會更新，下一次抓榜會蓋掉。
       * The cached row is renamed first (an optimistic update): the server's copy only changes on the next submission, and the next fetch overwrites it.
       */
      for (const [key, board] of boards) {
        if (board.self === null) continue;

        const mine = board.self.rank;
        boards.set(key, {
          ...board,
          entries: board.entries.map((entry) => (entry.rank === mine ? { ...entry, name } : entry)),
          self: { ...board.self, name },
        });
      }

      notify();
    },

    get sharing(): boolean {
      return player.sharing;
    },

    setSharing(on: boolean): void {
      player.setSharing(on);

      /*
       * 同意的那一刻就推一次與抓一次：「同意」本身就是觸發點；抓一次是因為榜面即將被打開而快取還是空的。
       * Consenting uploads and fetches at once — consent itself is the trigger; the fetch covers the board about to be opened against an empty cache.
       */
      if (on) {
        sync();
        refresh();
      }

      notify();
    },

    get publishPromptDone(): boolean {
      return player.publishPromptDone;
    },

    finishPublishPrompt(): void {
      if (!player.finishPublishPrompt()) return;

      notify();
    },

    record(run: LeaderboardRun): boolean {
      /*
       * 每一幀都會呼叫，所以這裡要便宜：把這一局存下來、問共用層有沒有刷新最大值。上載不在這裡發生。
       * Called every frame, so it stays cheap: stash the run and ask the shared layer whether a maximum improved. Uploading never happens here.
       */
      latestRun = run;

      const advanced = player.record(run);
      if (!advanced) return false;

      improved = true;
      improvementSeq += 1;
      /* 與本機版同一條規則：刷新了本機紀錄就通知。 */
      notify();

      return true;
    },

    beginRun,
    fetchOwnBest,
    refresh,
    sync,

    /*
     * 已經在抓了。`fetchCategory()` 在任何 `await` 之前就寫進 `fetching`，所以 `refresh()` 一回來就查得到。
     * Already fetching. `fetchCategory()` adds the entry before any `await`, so this is answerable the moment `refresh()` returns.
     */
    isFetching(category: LeaderboardCategory, mode: BoardMode = 'all'): boolean {
      return fetching.has(cacheKey(mode, category));
    },

    snapshot(category: LeaderboardCategory, requested?: number, mode: BoardMode = 'all'): LeaderboardSnapshot {
      /*
       * 同意之前榜是空的 —— 與本機版同一條規則：不是「記了但不顯示」，而是還沒有東西被推上去。
       * Empty until consent, the same rule as the local build: not "recorded but hidden" — nothing has been pushed yet.
       */
      if (!player.sharing) return { category, entries: [], self: null };

      /*
       * 快取按篩選分開：換篩選時先回空、等 `refresh(mode)` 回來才填，所以不會把「所有模式」的榜
       * 當成「傳統模式」的榜畫出來。
       * The cache is per filter: a new filter answers empty until `refresh(mode)` arrives, so an
       * "all modes" board is never drawn under a single-mode filter.
       */
      const board = boards.get(cacheKey(mode, category));
      if (board === undefined) return { category, entries: [], self: null };

      const take = Math.max(1, Math.trunc(requested ?? limit));
      const entries = board.entries.slice(0, take).map(toEntry);

      if (board.self === null) return { category, entries, self: null };

      const { total, self } = board;

      /*
       * 百分位由伺服器給的總人數與名次算，公式與本機版一字不差（自己留在分母裡）。
       * The percentile comes from the server's total and rank, with the local build's exact formula (the player stays in the denominator).
       */
      const beats = total <= 0 ? 0 : Math.round(((total - self.rank) / total) * 100);

      return { category, entries, self: { rank: self.rank, entry: toEntry(self), total, beats } };
    },

    subscribe: player.subscribe,
  };
}
