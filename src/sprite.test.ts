import { expect, test } from "bun:test";
import { PRESETS } from "./presets";
import {
  type Badge,
  decodeArt,
  encodeArt,
  inks,
  MAX_SIDE,
  problems,
} from "./sprite";

const badge = (art: string[], body: Badge["body"] = "W"): Badge => ({
  body,
  art,
});

test("art survives run-length encoding", () => {
  for (const { art } of PRESETS) expect(decodeArt(encodeArt(art))).toEqual(art);
  expect(encodeArt(["..WWW.", "K"])).toBe("2.3W.-K");
});

test("garbled art doesn't decode", () => {
  for (const text of ["", "3", "2.-", "w", "3W;x"]) {
    expect(decodeArt(text)).toBeUndefined();
  }
});

test("huge runs are capped so a link can't blow up memory", () => {
  expect(decodeArt("999999999W")?.[0].length).toBe(MAX_SIDE + 1);
});

test("inks skip the body color", () => {
  expect(inks(badge(["WKR.", "BBKW"], "B"))).toEqual(["W", "K", "R"]);
});

test("presets are valid", () => {
  for (const p of PRESETS) expect(problems(p)).toEqual([]);
  expect(new Set(PRESETS.map((p) => p.name)).size).toBe(PRESETS.length);
});

test("problems: too many colors, ragged rows, bad letters, too big", () => {
  expect(problems(badge(["WKRBG"], "W"))).toEqual([
    "5 colors: the printer holds 4 spools.",
  ]);
  expect(problems(badge(["WW", "W"]))[0]).toMatch(/as wide/);
  expect(problems(badge(["Wx"]))[0]).toMatch(/palette letters/);
  expect(problems(badge(["W".repeat(MAX_SIDE + 1)]))[0]).toMatch(/1 to 64/);
  expect(problems(badge([]))[0]).toMatch(/1 to 64/);
});
