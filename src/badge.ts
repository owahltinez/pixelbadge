import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";
import type { Letter } from "./palette";
import { type Badge, inks } from "./sprite";

// The sleeve from owahltinez/cad badge-holder.scad: loads from the top, sprung
// tongues clamp the card's edges, the lanyard slit sits in the channel above it.
const CARD = [54.0, 85.6]; // ISO/IEC 7810 ID-1, portrait
const CLR = 0.4; // per side, in XY
const BT = 1.2; // back plate
const GAP = 1.0; // pocket height; ID-1 cards are 0.76 mm
const WALL = 2.4;
const LIP = 2; // lip overlap onto the card
const LIP_H = 1.6; // chamfer rise under the lip (51 degree overhang)
const LAND = 0.4; // flat lip top above the chamfer
const SPRING: [number, number] = [6, 15]; // tongue cut into the back plate under each side lip
const HOOK = [4, 8]; // lip overlap over the card's top corners, and its reach down the card
const STOP = [0.6, 1]; // ridge above the card's top edge (height, ramp run); the card bows over it going in
const PRESS = 1.0; // tongue bump height for PLA
const SLOT = [15, 4]; // fits badge-clip straps, lanyard clasps and split rings
/** Art depth on the back face: three layers hide a dark body behind white. */
export const INLAY = 0.6;
const SEGMENTS = 64;

const PK = [CARD[0] + 2 * CLR, CARD[1] + 2 * CLR];
const PR = 3.18 + CLR;
const Z1 = BT + GAP;
/** Sleeve thickness. */
export const T = Z1 + LIP_H + LAND;
const TOP = PK[1] + 8;
/** Outline bounds in the print frame: the pocket starts at the origin. */
export const BOUNDS = { min: [-WALL, -WALL], max: [PK[0] + WALL, TOP] };

export interface Built {
  body: Manifold;
  inks: { letter: Letter; solid: Manifold }[];
}

/** Builds a badge in print pose, back face on the bed: the body and one inlay per art color. */
export function build(m: ManifoldToplevel, badge: Badge): Built {
  const { CrossSection: CS, Manifold: M } = m;
  const rr = (x0: number, y0: number, x1: number, y1: number, r: number) =>
    CS.square([x1 - x0 - 2 * r, y1 - y0 - 2 * r])
      .translate([x0 + r, y0 + r])
      .offset(r, "Round", 2, SEGMENTS);
  const at = (s: CrossSection, z: number, h: number) =>
    s.extrude(h).translate([0, 0, z]);
  /** A shape and its mirror across the pocket's centre line. */
  const sides = (s: Manifold) =>
    s.add(s.mirror([1, 0, 0]).translate([PK[0], 0, 0]));

  const outline = at(
    CS.union([
      rr(-WALL, -WALL, PK[0] + WALL, PK[1] / 2, PR + WALL),
      rr(-WALL, PK[1] / 4, PK[0] + WALL, TOP, WALL),
    ]),
    0,
    T,
  );
  const hookY = PK[1] - HOOK[1];
  // The front opening inset i from the pocket, and i + HOOK[0] - LIP beside the card's top corners.
  const window = (i: number) => {
    const j = i + HOOK[0] - LIP;
    return [
      rr(i, i, PK[0] - i, TOP + 10, PR - i).intersect(
        CS.square([PK[0], hookY]),
      ),
      // Overlaps its neighbours, so no sliver is left where they meet.
      CS.square([PK[0] - 2 * j, HOOK[1] + 0.02]).translate([j, hookY - 0.01]),
      CS.square([PK[0] - 2 * i, TOP + 10 - PK[1]]).translate([i, PK[1]]),
    ];
  };
  const [inner, outer] = [window(0), window(LIP)];
  const lipped = CS.union(outer);
  const pocket = M.union([
    at(rr(0, 0, PK[0], TOP + 10, PR), BT, GAP),
    // Each convex part of the window chamfered on its own.
    ...inner.map((w, k) =>
      M.hull([at(w, BT, GAP), at(outer[k], Z1 + LIP_H, 0.01)]),
    ),
  ]);
  const tongue = at(
    CS.square([SPRING[0] + 2.4, SPRING[1] + 1.2])
      .translate([0, 35])
      .subtract(CS.square(SPRING).translate([1.2, 35])),
    -1,
    BT + 2,
  );
  const slit = CS.hull([
    CS.circle(SLOT[1] / 2, SEGMENTS).translate([(SLOT[1] - SLOT[0]) / 2, 0]),
    CS.circle(SLOT[1] / 2, SEGMENTS).translate([(SLOT[0] - SLOT[1]) / 2, 0]),
  ]).translate([PK[0] / 2, TOP - 5]);
  const cuts = M.union([
    pocket,
    at(lipped, Z1 + LIP_H, T),
    sides(tongue),
    at(slit, -1, BT + 2),
  ]);
  const r = 2;
  const bump = M.cylinder(SPRING[0], r, r, SEGMENTS)
    .rotate([0, 90, 0])
    .translate([1.2, 35 + SPRING[1] - 4, BT + PRESS - r])
    .intersect(M.cube([PK[0], TOP, PRESS]).translate([0, 0, BT]));
  // Square to the card, so pulling it up never lifts it over; ramped the other way.
  const stop = CS.ofPolygons([
    [
      [0, 0],
      [STOP[1], 0],
      [0, STOP[0]],
    ],
  ])
    .extrude(PK[0] - 2 * HOOK[0] - 2)
    .rotate([90, 0, 90])
    .translate([HOOK[0] + 1, PK[1], BT]);
  const sleeve = outline.subtract(cuts).add(sides(bump)).add(stop);

  const layers = pixels(m, badge).map(({ letter, area }) => ({
    letter,
    solid: sleeve.intersect(at(area, 0, INLAY)),
  }));
  const art = layers.map((l) => l.solid);
  return {
    body: art.length ? sleeve.subtract(M.union(art)) : sleeve,
    inks: layers,
  };
}

/** Each inlay color's pixels as one area, scaled to fill the pocket and centred in the outline. */
function pixels(m: ManifoldToplevel, badge: Badge) {
  const { art } = badge;
  const cols = art[0].length;
  const px = Math.min(PK[0] / cols, PK[1] / art.length);
  const x0 = PK[0] / 2 - (cols * px) / 2;
  const y0 = (TOP - WALL) / 2 + (art.length * px) / 2;
  return inks(badge).map((letter) => {
    const runs: CrossSection[] = [];
    for (const [r, row] of art.entries()) {
      for (const run of row.matchAll(/(.)\1*/g)) {
        if (run[1] !== letter) continue;
        const end = run.index + run[0].length;
        // Mirrored, so the back face reads as drawn; 0.01 overlap fuses neighbours.
        runs.push(
          m.CrossSection.square([
            run[0].length * px + 0.01,
            px + 0.01,
          ]).translate([x0 + (cols - end) * px, y0 - (r + 1) * px]),
        );
      }
    }
    return { letter, area: m.CrossSection.union(runs) };
  });
}
