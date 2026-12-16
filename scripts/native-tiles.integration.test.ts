import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { levelSize, tileCount } from "../src/content/pyramid";
import { cutPyramidNative } from "./native-tiles";

// Integration: the real libvips CLI on a tiny generated image. Skipped when vips is not on PATH (CI).
const hasVips = spawnSync("vips", ["--version"]).status === 0;
const dir = mkdtempSync(join(tmpdir(), "native-int-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const jpgSize = (file: string) => {
  const [w, h] = ["width", "height"].map((f) => Number(execFileSync("vipsheader", ["-f", f, file]).toString().trim()));
  return { width: w, height: h };
};

describe.skipIf(!hasVips)("cutPyramidNative with the real vips CLI", () => {
  it("cuts an odd-sized, non-square image into the grid levelSize and tileCount promise", async () => {
    const W = 1001, H = 237, TILE = 64, MAX = 4;
    const input = join(dir, "in.png");
    execFileSync("vips", ["black", input, String(W), String(H), "--bands", "3"]);
    const out = join(dir, "out");
    const sidesOf = (s: { width: number; height: number }) => ({
      thumbnail: { width: Math.round(s.width / 8), height: Math.round(s.height / 8) },
      preview: { width: Math.round(s.width / 2), height: Math.round(s.height / 2) },
    });
    const res = await cutPyramidNative(input, out, { tileSize: TILE, maxLevel: MAX, work: join(dir, "work"), sidesOf });
    expect(res).toMatchObject({ width: W, height: H });
    expect(existsSync(join(dir, "work"))).toBe(false);
    for (let level = 0; level <= MAX; level++) {
      const size = levelSize(W, H, MAX, level);
      const { cols, rows } = tileCount(W, H, TILE, MAX, level);
      const xs = readdirSync(join(out, String(level))).sort((a, b) => Number(a) - Number(b));
      expect(xs).toEqual(Array.from({ length: cols }, (_, i) => String(i)));
      for (const x of xs) {
        expect(readdirSync(join(out, String(level), x)).length).toBe(rows);
      }
      // Edge tiles: last column is as wide, last row as tall, as the remainder says.
      const edge = jpgSize(join(out, String(level), String(cols - 1), `${rows - 1}.jpg`));
      expect(edge).toEqual({ width: size.width - (cols - 1) * TILE, height: size.height - (rows - 1) * TILE });
    }
    expect(jpgSize(join(out, "preview.jpg"))).toEqual({ width: 501, height: 119 });
    expect(jpgSize(join(out, "thumbnail.jpg"))).toEqual({ width: 125, height: 30 });
    // About 30 vips processes; under a loaded machine they take well over the 5 s default.
  }, 60_000);
});
