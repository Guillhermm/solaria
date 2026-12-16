import { execFile, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual, promisify } from "node:util";
import Vips from "wasm-vips";
import { contentFile, stagedImageIds } from "../src/content/load";
import { validateSource } from "../src/content/validate";
import type { ImageManifest, Source, TilePyramid } from "../src/content/types";
import { ROMAN_IMAGE_IDS } from "../src/roman/roman";
import { hasHubbleFrame } from "../src/viewer/hubble-frame";
import { writeCoverage } from "./coverage";
import { fetchSource } from "./fetch-source";
import { MAX_LEVEL, PREVIEW_SIDE, THUMBNAIL_SIDE, TILE_SIZE, longSide, tileImage, tilesBlock, updateManifestTiles } from "./generate-tiles";

const run_ = promisify(execFile);

// wasm-vips has no OpenJPEG, so a JP2 original is decoded to a lossless TIFF first. The binary
// comes from OpenJPEG (`brew install openjpeg`, or `libopenjp2-tools` on Ubuntu).
export const decodeJp2 = async (input: string) => {
  const out = `${input}.decoded.tif`;
  try {
    await run_("opj_decompress", ["-i", input, "-o", out], { maxBuffer: 1 << 24 });
  } catch (err) {
    rmSync(out, { force: true });
    throw new Error(`decoding ${input} with opj_decompress failed: ${err instanceof Error ? err.message : err}`);
  }
  return out;
};

const ID = /^[a-z0-9-]+$/;
const GROUP = /^[a-z0-9][a-z0-9-]*-\*$/;
const WORK_DIR = join(".cache", "tiles-build");

// What generate-tiles must produce for this image, worked out from the source record alone, so a
// new image gets its `tiles` block without downloading the original.
export const expectedTiles = (source: Source, crop: ImageManifest["crop"]): TilePyramid => {
  const size = crop ?? source.file;
  const { width, height } = size;
  return tilesBlock(width, height, TILE_SIZE, MAX_LEVEL, {
    thumbnail: longSide(size, THUMBNAIL_SIDE),
    preview: longSide(size, PREVIEW_SIDE),
  });
};

export const imageIds = (root: string) =>
  readdirSync(join(root, "data", "images")).filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -".json".length)).sort();

// A new image starts in data/staging/, and its tiles block is written from there; it is never cut here.
export const targetIds = (root: string, writeManifest: boolean) =>
  writeManifest ? [...imageIds(root), ...stagedImageIds(root)] : imageIds(root);

// Tile sets already on R2 that this script must not cut again, with the reason.
export const NOT_REBUILT: Record<string, string> = {
  "andromeda-phat-phast-2025": "stays on R2 as cut: a rebuild differs in pixels (architecture.md section 12)",
};

export const skipMessage = (id: string, reasons = NOT_REBUILT) => `${id}: not rebuilt, ${reasons[id]}`;

// Ids sharing a first word form a group, named by their longest common prefix up to a dash
// ("jupiter-opal-*"). A group needs two rebuildable images; a lone image is picked by its id.
export const groupPatterns = (known: string[], reasons = NOT_REBUILT) => {
  const byWord = new Map<string, string[]>();
  for (const id of known.filter((id) => !(id in reasons))) {
    const word = id.split("-")[0];
    byWord.set(word, [...(byWord.get(word) ?? []), id]);
  }
  return [...byWord.values()]
    .filter((ids) => ids.length > 1)
    .map((ids) => {
      let prefix = ids[0];
      for (const id of ids) while (!id.startsWith(prefix)) prefix = prefix.slice(0, -1);
      return `${prefix.slice(0, prefix.lastIndexOf("-") + 1)}*`;
    })
    .sort();
};

// "all", ids or "prefix-*" groups separated by spaces or commas; anything else is an error, so a
// workflow input is never trusted.
export const parseTargets = (arg: string, known: string[], reasons = NOT_REBUILT) => {
  const tokens = arg.split(/[\s,]+/).filter(Boolean);
  if (tokens.length === 0) throw new Error('name image ids, a group such as "jupiter-opal-*", or "all"');
  if (tokens.includes("all") || tokens.includes("--all")) {
    return { ids: known.filter((id) => !(id in reasons)), skipped: known.filter((id) => id in reasons) };
  }
  const ids: string[] = [];
  const skipped: string[] = [];
  for (const t of tokens) {
    if (GROUP.test(t)) {
      const prefix = t.slice(0, -1);
      const matched = known.filter((id) => id.startsWith(prefix));
      if (matched.length === 0) throw new Error(`${t}: matches no data/images manifest`);
      ids.push(...matched.filter((id) => !(id in reasons)));
      skipped.push(...matched.filter((id) => id in reasons));
      continue;
    }
    if (!ID.test(t)) throw new Error(`not an image id: ${JSON.stringify(t)}`);
    if (!known.includes(t)) throw new Error(`${t}: no data/images/${t}.json (staged images are not built here)`);
    if (t in reasons) throw new Error(skipMessage(t, reasons));
    ids.push(t);
  }
  if (ids.length === 0) throw new Error(`nothing to rebuild: ${skipped.map((id) => skipMessage(id, reasons)).join("; ")}`);
  return { ids: [...new Set(ids)], skipped: [...new Set(skipped)] };
};

const readRecords = (root: string, id: string) => {
  const manifestPath = contentFile(root, "images", id);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as ImageManifest;
  const sourceFile = contentFile(root, "sources", manifest.sourceId);
  const parsed = validateSource(JSON.parse(readFileSync(sourceFile, "utf8")), sourceFile);
  if (!parsed.ok) throw new Error(parsed.errors.join("; "));
  return { manifestPath, manifest, source: parsed.value };
};

export interface BuildDeps {
  root: string;
  fetchSource: (src: Source) => Promise<{ path: string; cached: boolean }>;
  decode: (jp2: string) => Promise<string>;
  tile: (input: string, outDir: string, crop: ImageManifest["crop"], rollX?: number) => Promise<TilePyramid>;
  // Writes coverage.png into the cut (images with the Hubble frame grid), so it syncs with the tiles.
  coverage?: (tilesDir: string, manifest: ImageManifest) => Promise<unknown>;
  log: (line: string) => void;
}

// The Hubble frame readout counts only sky with data: its images get a coverage map.
export const needsCoverage = (manifest: ImageManifest) => hasHubbleFrame(manifest, ROMAN_IMAGE_IDS);

// Cuts into a work directory and moves it to public/tiles/<id> only after the original passed its
// sha256 check and the cut matches the committed `tiles` block, so a failure leaves no tree behind.
export const buildImage = async (id: string, deps: BuildDeps) => {
  const { manifest, source } = readRecords(deps.root, id);
  const fetched = await deps.fetchSource(source);
  const decoded = source.file.format === "jp2" ? await deps.decode(fetched.path) : undefined;
  const path = decoded ?? fetched.path;
  const work = join(deps.root, WORK_DIR, id);
  rmSync(work, { recursive: true, force: true });
  try {
    const tiles = await deps.tile(path, work, manifest.crop, manifest.rollX);
    if (!isDeepStrictEqual(tiles, manifest.tiles)) {
      throw new Error(`${id}: the cut differs from the tiles block in data/images/${id}.json (cut ${JSON.stringify(tiles)})`);
    }
    if (deps.coverage && needsCoverage(manifest)) await deps.coverage(work, manifest);
    const target = join(deps.root, "public", "tiles", id);
    rmSync(target, { recursive: true, force: true });
    mkdirSync(join(deps.root, "public", "tiles"), { recursive: true });
    renameSync(work, target);
    deps.log(`${id}: tiles in ${target}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
    if (decoded) rmSync(decoded, { force: true });
  }
};

// Writes the expected `tiles` block into the manifest of a new image; no download.
export const writeExpected = (id: string, root: string) => {
  const { manifestPath, manifest, source } = readRecords(root, id);
  updateManifestTiles(manifestPath, expectedTiles(source, manifest.crop));
};

export const run = async (ids: string[], deps: BuildDeps) => {
  const failed: string[] = [];
  for (const id of ids) {
    try {
      await buildImage(id, deps);
    } catch (err) {
      failed.push(id);
      deps.log(`${id}: FAILED, ${err instanceof Error ? err.message : err}`);
    }
  }
  deps.log(failed.length === 0 ? `Built ${ids.length} image(s)` : `${failed.length} of ${ids.length} failed: ${failed.join(", ")}`);
  return failed.length === 0 ? 0 : 1;
};

// wasm-vips never hands its heap back between images, so a long run ends in "Insufficient memory"
// (the CI run of all, 2026-11-18). Each image gets a fresh process instead.
export const runIsolated = (ids: string[], buildOne: (id: string) => number, log: (line: string) => void) => {
  const failed = ids.filter((id) => buildOne(id) !== 0);
  log(failed.length === 0 ? `Built ${ids.length} image(s)` : `${failed.length} of ${ids.length} failed: ${failed.join(", ")}`);
  return failed.length === 0 ? 0 : 1;
};

const main = async () => {
  const args = process.argv.slice(2);
  const writeManifest = args.includes("--write-manifest");
  const root = process.cwd();
  let ids: string[];
  try {
    let skipped: string[];
    ({ ids, skipped } = parseTargets(args.filter((a) => a !== "--write-manifest").join(" "), targetIds(root, writeManifest)));
    skipped.forEach((id) => console.log(skipMessage(id)));
  } catch (err) {
    console.error(`${err instanceof Error ? err.message : err}\nUsage: tsx scripts/build-tiles.ts <id ...|prefix-* ...|all> [--write-manifest]`);
    process.exit(1);
  }
  if (writeManifest) {
    ids.forEach((id) => writeExpected(id, root));
    console.log(`Wrote the tiles block of ${ids.join(", ")}`);
    return;
  }
  if (ids.length > 1) {
    const buildOne = (id: string) => spawnSync("npx", ["tsx", "scripts/build-tiles.ts", id], { stdio: "inherit" }).status ?? 1;
    process.exitCode = runIsolated(ids, buildOne, (l) => console.log(l));
    return;
  }
  const vips = await Vips();
  process.exitCode = await run(ids, {
    root,
    fetchSource: (src) => fetchSource(src, { cacheDir: join(root, ".cache", "sources") }),
    decode: decodeJp2,
    tile: async (input, outDir, crop, rollX) => (await tileImage(vips, { input, outDir, crop, rollX })).tiles,
    coverage: (dir, manifest) => writeCoverage(dir, manifest.tiles),
    log: (l) => console.log(l),
  });
};

if (process.argv[1]?.endsWith("build-tiles.ts")) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
