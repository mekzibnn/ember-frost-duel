// Ember vs Frost — Twin Duel: the entrypoint the scorer runs.
//
// What it does, in order:
//   1. Works out where the entry goes: MAKEFUN_OUTPUT_DIR when set,
//      otherwise /output.
//   2. Copies this repository's game/ and screenshots/ into that
//      directory, replacing whatever was there before, so a stale file
//      from an earlier build can never sneak into the hand-in.
//   3. Checks every gate limit itself first — screenshot count and size,
//      game entry count and total bytes, game path lengths — and gathers
//      every violation it finds, so a refusal lists all of them at once
//      instead of failing one at a time.
//   4. Asks buildDossier (from the kit's vendor file) to write the
//      dossier for the copied tree, and saves it as dossier.json.
//   5. Exits 0 on success. Any refusal prints all of its reasons and
//      exits 1.
//
// Node 22 standard library only; nothing is fetched, nothing is random,
// so two runs over the same tree produce byte-identical output.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const TEXT_MAX_BYTES = 163840;
const SCREENSHOT_MAX = 4;
const SCREENSHOT_MAX_BYTES = 262144;
const GAME_MAX_FILES = 993;
const GAME_MAX_BYTES = 50331648;
const GAME_PATH_MAX_BYTES = 1000;

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function walk(dir: string, base: string, out: string[]): void {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    out.push(rel);
    if (statSync(full).isDirectory()) walk(full, rel, out);
  }
}

function fail(reasons: string[]): never {
  for (const reason of reasons) console.error(`refused: ${reason}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const gameSrc = join(here, 'game');
const shotsSrc = join(here, 'screenshots');
if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
  fail(['no game/ directory next to main.ts']);
}
if (!existsSync(shotsSrc) || !statSync(shotsSrc).isDirectory()) {
  fail(['no screenshots/ directory next to main.ts']);
}

const gameOut = join(outDir, 'game');
const shotsOut = join(outDir, 'screenshots');
rmSync(gameOut, { recursive: true, force: true });
rmSync(shotsOut, { recursive: true, force: true });
rmSync(join(outDir, 'dossier.json'), { force: true });
cpSync(gameSrc, gameOut, { recursive: true });
cpSync(shotsSrc, shotsOut, { recursive: true });

// Gather every gate violation before refusing, so one run reports them all.
const reasons: string[] = [];

const gameEntries: string[] = [];
walk(gameOut, '', gameEntries);
let gameBytes = 0;
for (const rel of gameEntries) {
  const full = join(gameOut, rel);
  const st = statSync(full);
  if (st.isFile()) gameBytes += st.size;
  if (Buffer.byteLength(rel, 'utf8') > GAME_PATH_MAX_BYTES) {
    reasons.push(
      `game/${rel}: path is ${Buffer.byteLength(rel, 'utf8')} bytes, over the ${GAME_PATH_MAX_BYTES}-byte game path limit`,
    );
  }
}
if (gameEntries.length > GAME_MAX_FILES) {
  reasons.push(
    `game/: ${gameEntries.length} entries, over the ${GAME_MAX_FILES}-entry game limit`,
  );
}
if (gameBytes > GAME_MAX_BYTES) {
  reasons.push(`game/: ${gameBytes} bytes, over the ${GAME_MAX_BYTES}-byte game limit`);
}

const shotFiles = readdirSync(shotsOut)
  .filter((name) => statSync(join(shotsOut, name)).isFile())
  .sort();
if (shotFiles.length === 0) {
  reasons.push('screenshots/: no screenshot files');
}
if (shotFiles.length > SCREENSHOT_MAX) {
  reasons.push(
    `screenshots/: ${shotFiles.length} files, over the ${SCREENSHOT_MAX}-file screenshot limit`,
  );
}
for (const name of shotFiles) {
  const size = statSync(join(shotsOut, name)).size;
  if (size > SCREENSHOT_MAX_BYTES) {
    reasons.push(
      `screenshots/${name}: ${size} bytes, over the ${SCREENSHOT_MAX_BYTES}-byte screenshot limit`,
    );
  }
  if (!/\.(png|jpe?g)$/i.test(name)) {
    reasons.push(`screenshots/${name}: not a PNG or JPEG file`);
  }
}

if (reasons.length > 0) fail(reasons);

let dossier: Uint8Array;
try {
  dossier = buildDossier(outDir, {
    text_max_bytes: TEXT_MAX_BYTES,
    screenshots: { max: SCREENSHOT_MAX, max_bytes: SCREENSHOT_MAX_BYTES },
    game_max_files: GAME_MAX_FILES,
    game_max_bytes: GAME_MAX_BYTES,
    game_path_max_bytes: GAME_PATH_MAX_BYTES,
  });
} catch (error) {
  if (error instanceof DossierError) {
    fail([`dossier refused${error.limit ? ` (limit: ${error.limit})` : ''}: ${error.message}`]);
  }
  throw error;
}

writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`wrote ${join(outDir, 'dossier.json')} (${dossier.byteLength} bytes)`);
