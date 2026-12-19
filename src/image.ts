import { type Letter, LETTERS, PALETTE } from "./palette";
import { MAX_COLORS, MAX_SIDE } from "./sprite";

/** RGBA pixels, as in a canvas's ImageData. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

const hexRgb = (hex: string) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** sRGB to CIELAB (D65), where distance tracks how different colors look. */
function lab(rgb: number[]): number[] {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const [x, y, z] = [
    (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047,
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883,
  ].map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const LAB = Object.fromEntries(
  LETTERS.map((l) => [l, lab(hexRgb(PALETTE[l].hex))]),
) as Record<Letter, number[]>;

/** The palette color that looks closest to an RGB color. */
export function nearest(rgb: number[], among: Letter[] = LETTERS): Letter {
  const p = lab(rgb);
  let best = among[0];
  let bestD = Infinity;
  for (const l of among) {
    const d = LAB[l].reduce((sum, v, i) => sum + (v - p[i]) ** 2, 0);
    if (d < bestD) [best, bestD] = [l, d];
  }
  return best;
}

/** Whether pixel `i` is background: clear, or the top-left corner's color if that is opaque. */
function background({ data: d }: Pixels) {
  const bg = [d[0], d[1], d[2], d[3]];
  return bg[3] < 128
    ? (i: number) => d[i + 3] < 128
    : (i: number) => bg.every((v, k) => d[i + k] === v);
}

/** The box around the art: everything but the background, or the whole image if that's all there is. */
function contentBox(img: Pixels) {
  const { width, height } = img;
  const isBg = background(img);
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isBg((y * width + x) * 4)) continue;
      [x0, y0] = [Math.min(x0, x), Math.min(y0, y)];
      [x1, y1] = [Math.max(x1, x), Math.max(y1, y)];
    }
  }
  return x1 < 0
    ? { x0: 0, y0: 0, w: width, h: height }
    : { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** How many image pixels make one art pixel: the gcd of every run of one color across and down the art. */
function pixelSize(img: Pixels): number {
  const { x0, y0, w, h } = contentBox(img);
  const d = img.data;
  const at = (x: number, y: number) => ((y0 + y) * img.width + x0 + x) * 4;
  const same = (i: number, j: number) =>
    d[i] === d[j] &&
    d[i + 1] === d[j + 1] &&
    d[i + 2] === d[j + 2] &&
    d[i + 3] === d[j + 3];
  let size = gcd(w, h);
  for (const [n, m, step] of [
    [h, w, (a: number, b: number) => at(b, a)],
    [w, h, (a: number, b: number) => at(a, b)],
  ] as const) {
    for (let a = 0; a < n && size > 1; a++) {
      let run = 1;
      for (let b = 1; b <= m; b++) {
        if (b < m && same(step(a, b), step(a, b - 1))) run++;
        else [size, run] = [gcd(size, run), 1];
      }
    }
  }
  return size;
}

/** The art's natural width in pixels, shrunk to fit MAX_SIDE. */
export function naturalWidth(img: Pixels): number {
  const { w, h } = contentBox(img);
  const size = pixelSize(img);
  const [cols, rows] = [w / size, h / size];
  return Math.max(
    1,
    Math.min(cols, Math.floor((MAX_SIDE * cols) / Math.max(cols, rows))),
  );
}

/** Scales an image to `cols` pixels across, each its block's commonest color among `colors`, "." for background. */
export function pixelate(
  img: Pixels,
  cols: number,
  colors: Letter[] = LETTERS,
): string[] {
  const { x0, y0, w, h } = contentBox(img);
  const isBg = background(img);
  const rows = Math.max(1, Math.min(MAX_SIDE, Math.round((cols * h) / w)));
  const art: string[] = [];
  // Photos repeat few exact colors; matching each once keeps big uploads quick.
  const seen = new Map<number, string>();
  const d = img.data;
  for (let r = 0; r < rows; r++) {
    let row = "";
    for (let c = 0; c < cols; c++) {
      const votes = new Map<string, number>();
      const [ya, yb] = [
        Math.floor((r * h) / rows),
        Math.ceil(((r + 1) * h) / rows),
      ];
      const [xa, xb] = [
        Math.floor((c * w) / cols),
        Math.ceil(((c + 1) * w) / cols),
      ];
      for (let y = ya; y < yb; y++) {
        for (let x = xa; x < xb; x++) {
          const i = ((y0 + y) * img.width + x0 + x) * 4;
          const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
          let v = isBg(i) ? "." : seen.get(key);
          if (v === undefined) {
            v = nearest([d[i], d[i + 1], d[i + 2]], colors);
            seen.set(key, v);
          }
          votes.set(v, (votes.get(v) ?? 0) + 1);
        }
      }
      row += mostCommon(votes);
    }
    art.push(row);
  }
  return art;
}

const mostCommon = (counts: Map<string, number>) =>
  [...counts].sort((a, b) => b[1] - a[1])[0][0];

const tally = (values: Iterable<string>) => {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return counts;
};

/** Filaments for art pixelated in every color: its commonest ones, the body first. */
export function suggest(
  art: string[],
  body: Letter,
): { colors: Letter[]; body: Letter } {
  const all = art.join("");
  if (!all.includes(".")) {
    // Opaque: the commonest color on the border is the background.
    const border = [
      art[0],
      art.at(-1) ?? "",
      ...art.map((r) => r[0] + r.at(-1)),
    ];
    body = mostCommon(tally(border.join(""))) as Letter;
  }
  const counts = tally(all.replaceAll(".", "").replaceAll(body, ""));
  const top = [...counts].sort((a, b) => b[1] - a[1]).map(([l]) => l as Letter);
  return { colors: [body, ...top.slice(0, MAX_COLORS - 1)], body };
}

/** Art as an image, so presets and links rescale like uploads. */
export function artPixels(art: string[]): Pixels {
  const [width, height] = [art[0].length, art.length];
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [y, row] of art.entries()) {
    for (const [x, ch] of [...row].entries()) {
      const hex = PALETTE[ch as Letter]?.hex;
      if (hex) data.set([...hexRgb(hex), 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}
