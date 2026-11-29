// Entry point for the lullock submission (Node, standard library only).
//
// What a run does, in order:
//   1. Copies this folder's game/ directory into the output directory.
//   2. Copies screenshots/ the same way (the folder is created in the output
//      either way; the copy only happens when screenshots/ sits beside this
//      file, which it does in this repo).
//   3. Asks the vendored make.fun library (vendor/makefun-game.ts) to write
//      dossier.json, the summary the judge reads, into the output directory.
//
// The output directory is /output under the grader; anywhere else, point
// MAKEFUN_OUTPUT_DIR at a folder to stand in for it:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// If the library refuses the entry, a run must say why as loudly as it can:
// the grader does not show a run's output, so the refusal report at the
// bottom of this file prints every reason to stderr and the process exits 1.
// To play the game itself, serve game/ instead: `node serve.ts`, then open
// http://localhost:8080.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
  type Dirent,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Hand the static files in first; the dossier describes what landed.
mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(entryDir, 'screenshots'))) {
  cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The caps the scorer itself applies. text_max_bytes is the only one that
// shapes the dossier's bytes; the rest exist so this run refuses exactly
// what the scorer would refuse: too many screenshots or one too large, too
// many files or too many bytes under game/, or a game/ path that is too
// long. (game/ is counted beside /output's own entry cap, which also covers
// its screenshots/ and dossier.json.)
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(outputDir, 'game', caps, err));
  process.exitCode = 1;
}

// ---------------------------------------------------------------------------
// Refusal reporting.
//
// buildDossier stops at the first thing it refuses; the two collectors below
// keep going and gather every refusal, so a local run can show the whole
// list at once. They walk the entry exactly as buildDossier walks it and
// apply the same caps, which is what keeps the two in agreement.
// ---------------------------------------------------------------------------

/** A count the way the report prints it: 1,234,567. */
function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

/** The cap for one side of the entry: caps.game_max_files, caps.app_max_bytes, and so on. */
function capFor(
  caps: DossierCaps,
  root: 'game' | 'app',
  kind: 'max_files' | 'max_bytes' | 'path_max_bytes',
): number | undefined {
  return (caps as unknown as Record<string, number | undefined>)[`${root}_${kind}`];
}

/** lstat says the path is a directory; a path that cannot be stat'ed is not one. */
function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * One directory's entries. An unreadable directory is itself a refusal, so
 * the failure is recorded in `found` (under the name the report shows for
 * the directory) and the caller sees an empty listing instead.
 */
function readEntries(path: string, shown: string, found: string[]): Dirent[] {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/**
 * Refusals from the game (or app) tree: its shape, its size, its paths, and
 * its index.html. Files and directories are counted as the walk meets them;
 * path-length refusals are held back and reported after the walk, first
 * five only, so one bad subtree cannot flood the report.
 */
function treeRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps, found: string[]): void {
  const treeDir = join(dir, root);
  if (!isDirectory(treeDir)) {
    found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
    return;
  }
  const maxEntries = capFor(caps, root, 'max_files') ?? Infinity;
  const maxTreeBytes = capFor(caps, root, 'max_bytes') ?? Infinity;
  const maxPathBytes = capFor(caps, root, 'path_max_bytes') ?? GAME_PATH_MAX_BYTES;

  const files: { path: string; bytes: number }[] = [];
  const directories: string[] = [];
  const longPaths: string[] = [];
  // Entry counts per top-level name, for naming the fullest folders when
  // the tree as a whole is over its entry cap. Only entries below the root
  // are attributed; root-level entries belong to no folder.
  const underTop = new Map<string, number>();
  let entries = 0;

  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    const shown = rel === '' ? `${root}/` : `${root}/${rel}/`;
    for (const entry of readEntries(rel === '' ? treeDir : join(treeDir, rel), shown, found)) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPathBytes) {
        longPaths.push(`dossier cap: ${root}/${path} is a path of ${formatCount(pathBytes)} bytes (max ${formatCount(maxPathBytes)})`);
      }
      entries++;
      const stat = lstatSync(join(treeDir, path));
      if (stat.isDirectory()) {
        directories.push(path);
        pending.push(path);
      } else if (stat.isFile()) {
        files.push({ path, bytes: stat.size });
      } else {
        found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
      }
      if (rel !== '') {
        const top = path.split('/')[0]!;
        underTop.set(top, (underTop.get(top) ?? 0) + 1);
      }
    }
  }

  found.push(...longPaths.slice(0, 5));
  if (longPaths.length > 5) {
    found.push(`dossier cap: ... and ${formatCount(longPaths.length - 5)} more paths under ${root}/ over ${formatCount(maxPathBytes)} bytes`);
  }
  if (entries > maxEntries) {
    const fullest = [...underTop]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `${root}/${top}/ (${formatCount(count)})`);
    const where = fullest.length > 0 ? `; the most in ${fullest.join(', ')}` : '';
    found.push(`dossier cap: ${root}/ has ${formatCount(entries)} files and directories (max ${formatCount(maxEntries)})${where}`);
  }
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  if (totalBytes > maxTreeBytes) {
    const largest = [...files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `${root}/${f.path} (${formatCount(f.bytes)} bytes)`);
    found.push(`dossier cap: ${root}/'s files come to ${formatCount(totalBytes)} bytes (max ${formatCount(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
  }

  const index = files.find((f) => f.path === 'index.html');
  if (directories.includes('index.html')) {
    found.push(`dossier: ${root}/index.html is a directory, not the page`);
  } else if (index === undefined) {
    found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
  } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: ${root}/index.html is ${formatCount(index.bytes)} bytes (max ${formatCount(INDEX_HTML_MAX_BYTES)})`);
  }
}

/**
 * Refusals from screenshots/: the folder must hold at least one image and
 * no more than the cap; each image's name must be a plain file name, its
 * size within the cap, and its first bytes a PNG or JPEG signature. Only
 * plain files whose names do not start with '.' count as screenshots, in
 * name order, the first of them the cover.
 */
function screenshotRefusals(dir: string, caps: DossierCaps, found: string[]): void {
  const shotsDir = join(dir, 'screenshots');
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  const names = readEntries(shotsDir, 'screenshots/', found)
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  if (names.length === 0) {
    found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (names.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${formatCount(names.length)} files (max ${formatCount(maxShots)}): ${names.join(', ')}`);
  }

  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${formatCount(bytes)} bytes (max ${formatCount(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngSignature);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
}

/** Every refusal of the entry rooted at `dir`: tree first, then screenshots. */
function collectRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  treeRefusals(dir, root, caps, found);
  screenshotRefusals(dir, caps, found);
  return found;
}

/**
 * The stderr text for a refused run: every refusal the collectors find,
 * then buildDossier's own first refusal. If collecting itself fails (a file
 * vanished mid-walk), fall back to buildDossier's words alone.
 */
function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = collectRefusals(dir, root, caps);
  } catch {
    // Nothing to add; the fallback line below still names the refusal.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  const reasonCount = found.length === 1 ? '1 reason' : `${found.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${reasonCount}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
