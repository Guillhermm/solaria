import { execFile } from "node:child_process";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { assertGrid, levelSize, tileCount } from "../src/content/pyramid";

const exec = promisify(execFile);

// Runs one vips CLI program; injected so the unit tests need no vips binary.
export type RunVips = (program: string, args: string[]) => Promise<string>;

export const runVips: RunVips = async (program, args) => {
  try {
    return (await exec(program, args, { maxBuffer: 1 << 24 })).stdout;
  } catch (err) {
    const e = err as { code?: string; stderr?: string; message: string };
    if (e.code === "ENOENT") throw new Error(`${program} not found: install libvips (brew install vips, or libvips-tools on Ubuntu)`);
    throw new Error(`${program} ${args.join(" ")} failed: ${e.stderr?.trim() || e.message}`);
  }
};

// Argument lists, kept pure so the tests can check them.
// Every read of the original is one top-to-bottom pass: a shrink or a dzsave needs no random
// access, so no uncompressed copy of the original (W x H x 3 bytes) is ever written to disk.
export const sequential = (input: string) => `${input}[access=sequential]`;
export const resizeArgs = (src: string, out: string, from: Size, to: Size) => [
  "resize", src, out, String(to.width / from.width), "--vscale", String(to.height / from.height),
];
export const dzsaveArgs = (src: string, base: string, tileSize: number) => [
  "dzsave", src, base, "--layout", "dz", "--depth", "one", "--tile-size", String(tileSize), "--overlap", "0", "--suffix", ".jpg",
];

interface Size { width: number; height: number }

const headerSize = async (run: RunVips, file: string) => {
  const [width, height, bands] = await Promise.all(["width", "height", "bands"].map(async (f) => Number((await run("vipsheader", ["-f", f, file])).trim())));
  return { width, height, bands };
};

// dzsave names tiles <x>_<y>.jpg in one folder; the viewer reads <level>/<x>/<y>.jpg.
const moveTiles = async (flat: string, outDir: string, level: number) => {
  for (const name of await readdir(flat)) {
    const m = /^(\d+)_(\d+)\.jpg$/.exec(name);
    if (!m) throw new Error(`unexpected dzsave file ${name}`);
    await mkdir(join(outDir, String(level), m[1]), { recursive: true });
    await rename(join(flat, name), join(outDir, String(level), m[1], `${m[2]}.jpg`));
  }
};

// Cuts the pyramid with the libvips CLI, one level at a time, for originals wasm-vips cannot hold.
// Each level is resized from the original, read sequentially, with the same call the wasm path
// makes, so sizes match pyramid.ts; the top level is saved straight from the original. Returns the original's
// size and the preview and thumbnail sizes. An alpha channel and `rollX` are not handled here: they throw.
export const cutPyramidNative = async (
  input: string,
  outDir: string,
  opts: { tileSize: number; maxLevel: number; work: string; run?: RunVips; sidesOf: (size: Size) => { thumbnail: Size; preview: Size } },
) => {
  const { work } = opts;
  const run = opts.run ?? runVips;
  // The work folder holds a level's .v file (a quarter of the original at most): start it empty and remove it on success or failure.
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  try {
    return await cutLevels(input, outDir, run, opts);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
};

const checkSize = async (run: RunVips, file: string, want: Size, label: string) => {
  const got = await headerSize(run, file);
  if (got.width !== want.width || got.height !== want.height) {
    throw new Error(`${label}: libvips returned ${got.width} x ${got.height}, expected ${want.width} x ${want.height}`);
  }
};

const cutLevels = async (
  input: string,
  outDir: string,
  run: RunVips,
  opts: { tileSize: number; maxLevel: number; work: string; sidesOf: (size: Size) => { thumbnail: Size; preview: Size } },
) => {
  const { tileSize, maxLevel, work } = opts;
  const src = sequential(input);
  const full = await headerSize(run, input);
  if (full.bands === 2 || full.bands === 4) throw new Error(`${input}: the native cutter does not flatten an alpha channel`);
  for (let level = 0; level <= maxLevel; level++) {
    const size = levelSize(full.width, full.height, maxLevel, level);
    assertGrid(size, tileCount(full.width, full.height, tileSize, maxLevel, level), tileSize, `level ${level}`);
    let file = src;
    if (level < maxLevel) {
      file = join(work, `level-${level}.v`);
      await run("vips", resizeArgs(src, file, full, size));
      await checkSize(run, file, size, `level ${level}`);
    }
    const base = join(work, `dz-${level}`);
    await run("vips", dzsaveArgs(file, base, tileSize));
    await moveTiles(`${base}_files/0`, outDir, level);
    await rm(`${base}_files`, { recursive: true, force: true });
    await rm(`${base}.dzi`, { force: true });
    if (file !== src) await rm(file, { force: true });
    console.log(`level ${level}: ${size.width} x ${size.height} (native vips)`);
  }
  // Preview and thumbnail come straight from the original, one resize each.
  const sizes = opts.sidesOf(full);
  for (const [name, to] of [["preview", sizes.preview], ["thumbnail", sizes.thumbnail]] as const) {
    const tmp = join(work, `${name}.v`);
    await run("vips", resizeArgs(src, tmp, full, to));
    await checkSize(run, tmp, to, name);
    await run("vips", ["jpegsave", tmp, join(outDir, `${name}.jpg`)]);
    await rm(tmp, { force: true });
  }
  return { width: full.width, height: full.height, ...sizes };
};

