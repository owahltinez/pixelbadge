import { expect, test } from "bun:test";
import {
  artPixels,
  backgroundColor,
  naturalWidth,
  nearest,
  type Pixels,
  pixelate,
  suggest,
} from "./image";

const RGBA: Record<string, number[]> = {
  ".": [0, 0, 0, 0],
  r: [220, 30, 30, 255],
  w: [255, 255, 255, 255],
  k: [0, 0, 0, 255],
  b: [30, 70, 210, 255],
};

/** An image from rows of letters, each pixel scaled up `n` times. */
function image(rows: string[], n = 1): Pixels {
  const width = rows[0].length * n;
  const height = rows.length * n;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data.set(
        RGBA[rows[Math.floor(y / n)][Math.floor(x / n)]],
        (y * width + x) * 4,
      );
    }
  }
  return { width, height, data };
}

test("nearest picks the closest filament", () => {
  expect(nearest([250, 250, 250])).toBe("W");
  expect(nearest([200, 40, 30])).toBe("R");
  expect(nearest([10, 10, 10])).toBe("K");
});

test("a sprite scaled up 4x comes back pixel for pixel, clear margins cropped", () => {
  const img = image(["......", ".r.w..", ".kkk..", "......"], 4);
  expect(naturalWidth(img)).toBe(3);
  expect(pixelate(img, 3)).toEqual(["R.W", "KKK"]);
});

test("pixels snap to the chosen colors only", () => {
  const img = image([".....", ".rwkb"]);
  expect(pixelate(img, 4, ["K", "W"])).toEqual(["KWKK"]);
});

test("a sprite on a solid background is cropped to its art, which keeps the background's color", () => {
  const img = image(["bbbbb", "brbwb", "bkkkb", "bbbbb"], 3);
  expect(naturalWidth(img)).toBe(3);
  expect(pixelate(img, 3)).toEqual(["R.W", "KKK"]);
});

test("a photo-like image with no repeated runs keeps its size", () => {
  expect(naturalWidth(image(["rwkb", "wkbr"]))).toBe(4);
});

test("big images shrink to fit the largest sprite", () => {
  const noisy = (n: number) => "rwkb".repeat(n);
  expect(naturalWidth(image([noisy(25), noisy(25).slice(1) + "r"]))).toBe(48);
  expect(
    naturalWidth(
      image(
        Array(100)
          .fill(null)
          .map((_, i) => (i % 2 ? "rw" : "wr")),
      ),
    ),
  ).toBe(1);
});

test("suggestions: the body, then the three commonest art colors", () => {
  expect(suggest(["KKKKRRRBBY.", "KKKRRRBBBA."], "W")).toEqual([
    "W",
    "K",
    "R",
    "B",
  ]);
  expect(suggest(["BRWB"], "B")).toEqual(["B", "R", "W"]);
});

test("a solid background has a color; a clear one doesn't", () => {
  expect(backgroundColor(image(["brw"]))).toBe("B");
  expect(backgroundColor(image([".rw"]))).toBeUndefined();
});

test("art turned into an image pixelates back to itself", () => {
  const art = ["..WWK", "RRR.."];
  expect(pixelate(artPixels(art), 5)).toEqual(art);
});
