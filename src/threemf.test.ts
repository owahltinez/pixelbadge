import { afterEach, expect, test } from "bun:test";
import { strFromU8, unzipSync } from "fflate";
import { build } from "./badge";
import { cleanup, loadManifold, meshData } from "./mesh";
import { PRESETS } from "./presets";
import { to3mf } from "./threemf";

const m = await loadManifold();
afterEach(cleanup);

test("a badge is one object whose components carry their colors", () => {
  const { body, inks } = build(m, PRESETS[0]);
  const bytes = to3mf(
    [
      ...inks.map((i) => ({
        name: i.letter,
        mesh: meshData(i.solid),
        color: i.letter,
      })),
      { name: "body", mesh: meshData(body), color: "B" },
    ],
    "Dino & me",
  );
  const xml = strFromU8(unzipSync(bytes)["3D/3dmodel.model"]);
  expect(xml).toContain('<metadata name="Title">Dino &#38; me</metadata>');
  expect(
    [...xml.matchAll(/<base name="(\w+)" displaycolor="(#\w+)"/g)].map((b) =>
      b.slice(1),
    ),
  ).toEqual([
    ["white", "#F5F5F0"],
    ["blue", "#1E50C8"],
  ]);
  expect(
    [...xml.matchAll(/<object id="(\d+)"[^>]*pindex="(\d)"/g)].map((o) =>
      o.slice(1),
    ),
  ).toEqual([
    ["2", "0"],
    ["3", "1"],
  ]);
  expect(xml).toContain(
    '<object id="4" type="model" name="badge"><components>\n<component objectid="2"/>\n<component objectid="3"/>\n</components></object>',
  );
  expect(xml).toContain('<build><item objectid="4"/></build>');
});
