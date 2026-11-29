// Ember vs Frost — Twin Duel: the program that hands this entry in.
//
// The game itself lives in game/ next to this file — plain static files a
// desktop browser loads offline (game/index.html plus its ES modules, no
// library, no network request): two fighters, Ember and Frost, duelling on
// one keyboard, best of three rounds, with a title screen, health bars,
// a round timer, hit sparks, blocking, dashing, and a KO screen. The
// screenshots in screenshots/ are four staged renders of it (the first
// by name is the cover).
//
// What this file does, in order: copy game/ and screenshots/ beside it
// into the hand-in directory, then ask the vendored make.fun library to
// write that directory's dossier.json — the summary the judge reads.
// It runs on Node 22 with the standard library only, no build step and
// no install:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader's container MAKEFUN_OUTPUT_DIR stands in for
// /output; inside the grader it is unset and /output is used directly.
// Serve the game locally first with `node serve.ts`, then open
// http://localhost:8080.
//
// When the library refuses the entry (a cap the scorer would refuse on),
// this file prints every reason it can find — the library itself stops
// at the first — and exits 1, so a local run is where you read it.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import type { Dirent, Stats } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// ---------------------------------------------------------------------------
// Where the entry comes from, where it goes, and what it may hold.
// ---------------------------------------------------------------------------

/** The directory this file sits in: game/ and screenshots/ live beside it. */
const repoRoot = fileURLToPath(new URL('.', import.meta.url));

/** The hand-in directory: /output in the grader, MAKEFUN_OUTPUT_DIR elsewhere. */
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/**
 * The scorer's own caps, copied from the competition's gate: only
 * text_max_bytes shapes the dossier's bytes. The rest make this program
 * refuse an entry exactly where the scorer would — more than 4
 * screenshots or one over 256 KiB; more than 993 entries in game/ or
 * 48 MiB of game files in all, or a game path over 1000 bytes. (993,
 * not 1000: the grader caps /output itself at 1000 entries, and game/
 * counts beside screenshots/ and its 4 files and dossier.json.)
 */
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** The longest a game/ path may be, in UTF-8 bytes (the gate's cap). */
const maxGamePathBytes = limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

// ---------------------------------------------------------------------------
// The hand-in itself.
// ---------------------------------------------------------------------------

/** Copy game/ and screenshots/ from beside this file into the target. */
function stageEntry(): void {
  mkdirSync(targetDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(targetDir, 'game'), { recursive: true });
  mkdirSync(join(targetDir, 'screenshots'), { recursive: true });
  const shots = join(repoRoot, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(targetDir, 'screenshots'), { recursive: true });
  }
}

/**
 * Write the target's dossier.json. On a refusal, print every reason the
 * entry breaks a rule and exit 1; anything else is a real bug, so rethrow.
 */
function handInDossier(): void {
  try {
    writeFileSync(join(targetDir, 'dossier.json'), buildDossier(targetDir, limits));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(targetDir, err));
    process.exitCode = 1;
  }
}

stageEntry();
handInDossier();

// ---------------------------------------------------------------------------
// Refusal diagnostics: everything buildDossier would refuse, in one report.
// ---------------------------------------------------------------------------

/** A count or byte size spelled with thousands separators, for reading. */
const pretty = (n: number): string => n.toLocaleString('en-US');

/** True when `path` exists and is a directory; false for anything else. */
function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * A directory's entries, or none when it cannot be read — recording that
 * as a problem under the display name given.
 */
function listDir(path: string, shown: string, problems: string[]): Dirent[] {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/** One file found under game/, with its path relative to game/ and size. */
interface GameEntry {
  rel: string;
  bytes: number;
}

/**
 * Everything the walk of game/ learned: its files, its directories, how
 * many entries it holds in all, how many bytes its files come to, the
 * paths too long for the cap, and how the entries bunch up under each
 * top-level directory (for naming where an over-count comes from).
 */
interface GameWalk {
  files: GameEntry[];
  dirs: string[];
  entries: number;
  totalBytes: number;
  overlong: string[];
  perTop: Map<string, number>;
}

/**
 * Walk `dir` depth-first, collecting every file and directory beneath it.
 * `rel` is the path from game/ to the directory being listed ('' at the
 * root); `top` is that directory's first segment, for the per-top counts.
 * Symbolic links and special files are problems, not entries: game/
 * holds plain files and directories only.
 */
function walkGame(dir: string, rel: string, top: string, problems: string[], walk: GameWalk): void {
  const shown = rel === '' ? 'game/' : `game/${rel}/`;
  for (const entry of listDir(dir, shown, problems)) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    const pathBytes = Buffer.byteLength(path);
    if (pathBytes > maxGamePathBytes) {
      walk.overlong.push(
        `dossier cap: game/${path} is a path of ${pretty(pathBytes)} bytes (max ${pretty(maxGamePathBytes)})`,
      );
    }
    walk.entries++;
    if (top !== '') {
      walk.perTop.set(top, (walk.perTop.get(top) ?? 0) + 1);
    }
    let stat: Stats | undefined;
    try {
      stat = lstatSync(join(dir, entry.name));
    } catch {
      problems.push(`dossier: game/${path} cannot be read`);
      continue;
    }
    if (stat.isDirectory()) {
      walk.dirs.push(path);
      walkGame(join(dir, entry.name), path, top === '' ? entry.name : top, problems, walk);
    } else if (stat.isFile()) {
      walk.files.push({ rel: path, bytes: stat.size });
      walk.totalBytes += stat.size;
    } else {
      problems.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  }
}

/** Every problem with the game/ tree in `dir`, as one line each. */
function gameProblems(dir: string): string[] {
  const problems: string[] = [];
  const treeDir = join(dir, 'game');
  if (!isDir(treeDir)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return problems;
  }
  const walk: GameWalk = {
    files: [],
    dirs: [],
    entries: 0,
    totalBytes: 0,
    overlong: [],
    perTop: new Map(),
  };
  walkGame(treeDir, '', '', problems, walk);

  const sortedOverlong = [...walk.overlong].sort();
  problems.push(...sortedOverlong.slice(0, 5));
  if (sortedOverlong.length > 5) {
    problems.push(`dossier cap: ... and ${pretty(sortedOverlong.length - 5)} more paths under game/ over ${pretty(maxGamePathBytes)} bytes`);
  }

  const maxEntries = limits.game_max_files ?? Infinity;
  if (walk.entries > maxEntries) {
    const busiest = [...walk.perTop.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => `game/${name}/ (${pretty(count)})`);
    problems.push(
      `dossier cap: game/ has ${pretty(walk.entries)} files and directories (max ${pretty(maxEntries)})` +
        (busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''),
    );
  }

  const maxBytes = limits.game_max_bytes ?? Infinity;
  if (walk.totalBytes > maxBytes) {
    const largest = [...walk.files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `game/${f.rel} (${pretty(f.bytes)} bytes)`);
    problems.push(
      `dossier cap: game/'s files come to ${pretty(walk.totalBytes)} bytes (max ${pretty(maxBytes)}); ` +
        `the largest: ${largest.join(', ')}`,
    );
  }

  const page = walk.files.find((f) => f.rel === 'index.html');
  if (walk.dirs.includes('index.html')) {
    problems.push('dossier: game/index.html is a directory, not the page');
  } else if (page === undefined) {
    problems.push("dossier: game/index.html is missing (the page a browser opens, at game/'s root)");
  } else if (page.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${pretty(page.bytes)} bytes (max ${pretty(INDEX_HTML_MAX_BYTES)})`);
  }
  return problems;
}

/** The first 8 bytes of a PNG file, and the first 3 of a JPEG. */
const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** True when the 8 bytes read from a file's start open a PNG or a JPEG. */
function looksLikeImage(path: string): boolean {
  const head = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  if (head.equals(PNG_HEAD)) return true;
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

/** Every problem with the screenshots/ folder in `dir`, as one line each. */
function shotProblems(dir: string): string[] {
  const problems: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return problems;
  }
  const shots = listDir(shotsDir, 'screenshots/', problems)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) {
    problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (shots.length > maxShots) {
    problems.push(`dossier cap: screenshots/ has ${pretty(shots.length)} files (max ${pretty(maxShots)}): ${shots.join(', ')}`);
  }
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      problems.push(`dossier cap: screenshots/${name} is ${pretty(bytes)} bytes (max ${pretty(maxShotBytes)})`);
    }
    if (!looksLikeImage(path)) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
  return problems;
}

/**
 * What this file prints on stderr when buildDossier refuses: every
 * problem the game tree and the screenshots hold, then buildDossier's
 * own words for the first one it met.
 */
function refusalReport(dir: string, err: Error): string {
  let found: string[] = [];
  try {
    found = [...gameProblems(dir), ...shotProblems(dir)];
  } catch {
    // A file that went away mid-walk: buildDossier's own words below
    // still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
