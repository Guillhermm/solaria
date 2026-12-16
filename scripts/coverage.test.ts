import { describe, expect, it } from "vitest";
import { blockValues, borderConnected, darkMask, noDataMask, openDisk } from "./coverage";

// Rows of "#" (1) and "." (0) into a mask.
const grid = (rows: string[]) => ({ w: rows[0].length, h: rows.length, m: Uint8Array.from(rows.join("").split(""), (c) => (c === "#" ? 1 : 0)) });
const draw = (m: Uint8Array, w: number) => Array.from({ length: m.length / w }, (_, y) => [...m.subarray(y * w, (y + 1) * w)].map((v) => (v ? "#" : ".")).join(""));

describe("darkMask", () => {
  it("marks a brightest channel of at most 1", () => {
    expect([...darkMask(Uint8Array.from([0, 1, 2, 255]))]).toEqual([1, 1, 0, 0]);
  });
});

describe("openDisk", () => {
  it("keeps what holds a disk of radius r (a plus at r = 1) and drops thinner specks", () => {
    const { w, h, m } = grid([
      "..........",
      ".#####....",
      ".#####..#.",
      ".#####....",
      ".#####.##.",
      ".#####....",
      "..........",
    ]);
    expect(draw(openDisk(m, w, h, 1), w)).toEqual([
      "..........",
      "..###.....",
      ".#####....",
      ".#####....",
      ".#####....",
      "..###.....",
      "..........",
    ]);
  });

  it("is a plain copy at radius 0", () => {
    const { w, h, m } = grid(["#.", ".#"]);
    expect([...openDisk(m, w, h, 0)]).toEqual([...m]);
  });

  it("matches a brute-force opening with a disk of radius 2 on random masks", () => {
    const w = 23;
    const h = 17;
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 20; t++) {
      const m = Uint8Array.from({ length: w * h }, () => (rand() < 0.75 ? 1 : 0));
      const r = 2;
      const disk: [number, number][] = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) disk.push([dx, dy]);
      const at = (a: Uint8Array, x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? a[y * w + x] : 0);
      const er = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) er[y * w + x] = disk.every(([dx, dy]) => at(m, x + dx, y + dy)) ? 1 : 0;
      const op = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) op[y * w + x] = disk.some(([dx, dy]) => at(er, x - dx, y - dy)) ? 1 : 0;
      expect([...openDisk(m, w, h, r)]).toEqual([...op]);
    }
  });
});

describe("borderConnected", () => {
  it("keeps only the parts touching the border, 4-connected", () => {
    const { w, h, m } = grid([
      "##.....",
      "##..#..",
      ".#.#...",
      ".##....",
      "......#",
    ]);
    expect(draw(borderConnected(m, w, h), w)).toEqual([
      "##.....",
      "##.....",
      ".#.....",
      ".##....",
      "......#",
    ]);
  });
});

describe("noDataMask", () => {
  it("finds the black fill at the edge but not dark sky inside the image", () => {
    const w = 12;
    const h = 8;
    // Black (0) in the left three columns, sky of 1 (as dark) in a 4 x 4 hole inside, the rest bright.
    const px = Uint8Array.from({ length: w * h }, (_, i) => {
      const x = i % w;
      const y = Math.floor(i / w);
      if (x < 3) return 0;
      if (x >= 6 && x < 10 && y >= 2 && y < 6) return 1;
      return 40;
    });
    const nd = noDataMask(px, w, h, 1, 1);
    // Outside the image counts as empty (scipy's opening), so the strip's outer corners go.
    expect(draw(nd, w)).toEqual([".#..........", ...Array(h - 2).fill("###........."), ".#.........."]);
  });
});

describe("blockValues", () => {
  it("gives each block its share of data, 0 to 255, partial blocks by their own pixels", () => {
    const { w, h, m } = grid(["##..#", "##...", "#...."]);
    // Blocks of 2: [2x2 all no-data], [2x2 none], [1x2 half], then the last row's blocks.
    expect(blockValues(m, w, h, 2)).toEqual({ columns: 3, rows: 2, values: Uint8Array.from([0, 255, 128, 128, 255, 255]) });
  });
});
