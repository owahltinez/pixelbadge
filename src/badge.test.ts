import { afterEach, expect, test } from "bun:test";
import { BOUNDS, build, INLAY, T } from "./badge";
import { cleanup, loadManifold } from "./mesh";
import { PRESETS } from "./presets";

const m = await loadManifold();
afterEach(cleanup);
const dino = PRESETS[0];

test("matches the OpenSCAD sleeve, with the dino inlaid in its back face", () => {
  const { body, inks } = build(m, dino);
  expect(inks.map((i) => i.letter)).toEqual(["W"]);
  const ink = inks[0].solid;
  // badge-holder.scad with press=1.0: 9435.68 mm³ in all, 813.95 of dino.
  expect(body.volume() + ink.volume()).toBeCloseTo(9435.68, -1);
  expect(ink.volume()).toBeCloseTo(813.95, 0);
  const box = ink.boundingBox();
  expect(box.min).toEqual([expect.closeTo(0, 2), expect.closeTo(18.545, 2), 0]);
  expect(box.max[2]).toBeCloseTo(INLAY, 6);
  const { min, max } = body.boundingBox();
  for (const [got, want] of [
    [min, [...BOUNDS.min, 0]],
    [max, [...BOUNDS.max, T]],
  ]) {
    for (const i of [0, 1, 2]) expect(got[i]).toBeCloseTo(want[i], 3);
  }
});

test("art is mirrored, so it reads as drawn from the back", () => {
  const { inks } = build(m, { name: "", body: "W", art: ["K.", ".."] });
  // The top-left pixel lands at high x in the print frame.
  expect(inks[0].solid.boundingBox().min[0]).toBeGreaterThan(20);
});

test("art in the body's color adds no part", () => {
  const { body, inks } = build(m, { ...dino, body: "W" });
  expect(inks).toEqual([]);
  expect(body.volume()).toBeCloseTo(9435.68, -1);
});
