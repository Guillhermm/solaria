import { existsSync, mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cutPyramidNative, dzsaveArgs, resizeArgs, sequential, type RunVips } from "./native-tiles";

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
const tmp = () => (dirs[dirs.length - 1] = mkdtempSync(join(tmpdir(), "native-")));

// A fake vips: tracks image sizes by file name and makes dz tiles of the right grid.
const fake = (w: number, h: number, bands = 3) => {
  const sizes = new Map<string, { w: number; h: number }>();
  const calls: string[][] = [];
  for (const name of ["in.tif", "in.tif[access=sequential]"]) sizes.set(name, { w, h });
  const run: RunVips = async (program, args) => {
    calls.push([program, ...args]);
    if (program === "vipsheader") {
      const s = sizes.get(args[2])!;
      return `${{ width: s.w, height: s.h, bands }[args[1] as "width"]}\n`;
    }
    if (args[0] === "resize") sizes.set(args[2], { w: Math.round(sizes.get(args[1])!.w * Number(args[3])), h: Math.round(sizes.get(args[1])!.h * Number(args[5])) });
    if (args[0] === "dzsave") {
      const s = sizes.get(args[1])!;
      const dir = join(`${args[2]}_files`, "0");
      mkdirSync(dir, { recursive: true });
      for (let x = 0; x < Math.ceil(s.w / 256); x++) for (let y = 0; y < Math.ceil(s.h / 256); y++) writeFileSync(join(dir, `${x}_${y}.jpg`), "");
    }
    return "";
  };
  return { run, calls };
};
const sidesOf = (s: { width: number; height: number }) => ({ thumbnail: s, preview: s });

describe("argument lists", () => {
  it("reads the original in one sequential pass", () => expect(sequential("a.tif")).toBe("a.tif[access=sequential]"));
  it("resizes with a separate vertical scale", () =>
    expect(resizeArgs("s.v", "o.v", { width: 1000, height: 500 }, { width: 500, height: 250 })).toEqual(["resize", "s.v", "o.v", "0.5", "--vscale", "0.5"]));
  it("saves one dz level with the viewer's tile size and no overlap", () =>
    expect(dzsaveArgs("l.v", "b", 256)).toEqual(["dzsave", "l.v", "b", "--layout", "dz", "--depth", "one", "--tile-size", "256", "--overlap", "0", "--suffix", ".jpg"]));
});

describe("cutPyramidNative", () => {
  it("writes <level>/<x>/<y>.jpg for every level, plus preview and thumbnail, without vips installed", async () => {
    const out = tmp();
    const { run } = fake(1001, 237);
    const size = await cutPyramidNative("in.tif", out, { tileSize: 256, maxLevel: 3, work: join(out, ".work"), run, sidesOf });
    expect(size).toMatchObject({ width: 1001, height: 237 });
    expect(readdirSync(out).filter((n) => /^\d+$/.test(n))).toEqual(["0", "1", "2", "3"]);
    expect(readdirSync(join(out, "3"))).toEqual(["0", "1", "2", "3"]);
    expect(existsSync(join(out, "3", "3", "0.jpg"))).toBe(true);
    expect(readdirSync(join(out, "0"))).toEqual(["0"]);
    expect(existsSync(join(out, "0", "0", "0.jpg"))).toBe(true);
    expect(existsSync(join(out, ".work"))).toBe(false);
  });
  it("does not resize the top level", async () => {
    const out = tmp();
    const { run, calls } = fake(1001, 237);
    await cutPyramidNative("in.tif", out, { tileSize: 256, maxLevel: 3, work: join(out, ".work"), run, sidesOf });
    expect(calls.filter((c) => c[1] === "resize" && c[3].includes("level-")).length).toBe(3);
  });
  it("reads every level from the original sequentially and never copies it", async () => {
    const out = tmp();
    const { run, calls } = fake(1001, 237);
    await cutPyramidNative("in.tif", out, { tileSize: 256, maxLevel: 3, work: join(out, ".work"), run, sidesOf });
    expect(calls.some((c) => c[1] === "copy")).toBe(false);
    expect(calls.filter((c) => c[1] === "resize").every((c) => c[2] === "in.tif[access=sequential]")).toBe(true);
    expect(calls.find((c) => c[1] === "dzsave" && !c[2].includes("level-"))?.[2]).toBe("in.tif[access=sequential]");
  });
  it("refuses an alpha channel", async () => {
    const out = tmp();
    await expect(cutPyramidNative("in.tif", out, { tileSize: 256, maxLevel: 1, work: join(out, ".w"), run: fake(100, 100, 4).run, sidesOf })).rejects.toThrow(/alpha/);
  });
  it("removes the work folder when a vips call fails", async () => {
    const out = tmp();
    const work = join(out, ".work");
    const { run } = fake(1001, 237);
    const failing: RunVips = async (program, args) => {
      if (args[0] === "dzsave") throw new Error("disk full");
      return run(program, args);
    };
    await expect(cutPyramidNative("in.tif", out, { tileSize: 256, maxLevel: 2, work, run: failing, sidesOf })).rejects.toThrow(/disk full/);
    expect(existsSync(work)).toBe(false);
  });
  it("names the missing install when vips is absent", async () => {
    const { runVips } = await import("./native-tiles");
    await expect(runVips("vips-does-not-exist", [])).rejects.toThrow(/install libvips/);
  });
});
