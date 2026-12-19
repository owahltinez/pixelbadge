import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "./badge";
import { cleanup, loadManifold, meshData } from "./mesh";
import { PRESETS } from "./presets";
import { to3mf } from "./threemf";

const ORCA = "/Applications/OrcaSlicer.app";
const KOBRA = Bun.which("kobra");
const m = await loadManifold();

// The download goes through kobra as one object, swapping filament only within the inlay's layers.
test.skipIf(!existsSync(ORCA) || !KOBRA)(
  "kobra slices a badge as one multi-color object",
  async () => {
    const { body, inks } = build(m, PRESETS[0]);
    const bytes = to3mf(
      [
        { name: "W", mesh: meshData(inks[0].solid), color: "W" },
        { name: "body", mesh: meshData(body), color: "B" },
      ],
      "Dino",
    );
    cleanup();
    const dir = mkdtempSync(join(tmpdir(), "pixelbadge-"));
    const file = join(dir, "dino.3mf");
    await Bun.write(file, bytes);
    const slice = Bun.spawnSync(
      [
        KOBRA as string,
        "slice",
        file,
        "--slot-for",
        "white=1",
        "--slot-for",
        "blue=4",
      ],
      { stderr: "pipe" },
    );
    expect(slice.stderr.toString()).toBe("");
    expect(slice.exitCode).toBe(0);
    const gcode = readdirSync(dir).find((f) => f.endsWith(".gcode")) as string;
    const text = await Bun.file(join(dir, gcode)).text();
    const tools = text.match(/^T\d/gm) ?? [];
    expect(new Set(tools)).toEqual(new Set(["T0", "T3"]));
    // Three inlay layers, so about three swaps, not one per layer of the badge.
    expect(tools.length).toBeLessThan(8);
  },
  180_000,
);
