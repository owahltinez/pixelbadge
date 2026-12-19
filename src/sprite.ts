import { type Letter, LETTERS } from "./palette";

/** A badge: its name, body color and pixel art, rows of letters with "." for the body. */
export interface Badge {
  name: string;
  body: Letter;
  art: string[];
}

/** The ACE holds four spools: the body and up to three inlay colors. */
export const MAX_COLORS = 4;
/** Largest sprite side in pixels; finer pixels than ~1 mm don't print. */
export const MAX_SIDE = 48;

const PIXEL = new RegExp(`^[.${LETTERS.join("")}]+$`);

/** The art's inlay colors: its letters other than the body's, in palette order. */
export function inks(badge: Badge): Letter[] {
  const used = new Set(badge.art.join(""));
  return LETTERS.filter((l) => l !== badge.body && used.has(l));
}

/** Why a badge can't be built, if anything. */
export function problems(badge: Badge): string[] {
  const { art } = badge;
  const out: string[] = [];
  const width = art[0]?.length ?? 0;
  if (!art.length || !width || art.length > MAX_SIDE || width > MAX_SIDE) {
    out.push(`The art must be 1 to ${MAX_SIDE} pixels a side.`);
  } else if (art.some((row) => row.length !== width || !PIXEL.test(row))) {
    out.push("Every row must be as wide as the first, in palette letters.");
  }
  const colors = inks(badge).length + 1;
  if (colors > MAX_COLORS) {
    out.push(`${colors} colors: the printer holds ${MAX_COLORS} spools.`);
  }
  return out;
}

/** Run-length encodes art for a link: `3W.2B` per row, rows joined by "-". */
export function encodeArt(art: string[]): string {
  return art
    .map((row) =>
      row.replace(
        /(.)\1*/g,
        (run, c) => (run.length > 1 ? run.length : "") + c,
      ),
    )
    .join("-");
}

/** Decodes `encodeArt`; undefined if it isn't run-length art. */
export function decodeArt(text: string): string[] | undefined {
  const rows = text.split("-");
  if (!rows.every((r) => /^(\d*[.A-Z])+$/.test(r))) return undefined;
  const art = rows.map((r) =>
    r.replace(/(\d*)([.A-Z])/g, (_, n, c) =>
      c.repeat(Math.min(Number(n || 1), MAX_SIDE + 1)),
    ),
  );
  return art;
}
