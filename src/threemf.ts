import { strToU8, zipSync } from "fflate";
import type { MeshData } from "./mesh";
import { type Letter, PALETTE } from "./palette";

/** A part of the badge: its mesh in print pose and its color. */
export interface Part {
  name: string;
  mesh: MeshData;
  color: Letter;
}

const TYPES = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
</Types>`;
const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

const xml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Nine significant digits round-trip a float32 exactly.
const num = (v: number) => String(Number(v.toPrecision(9)));

/** Packs parts into a core-spec 3MF: one object whose components carry their colors, for kobra. */
export function to3mf(parts: Part[], title: string): Uint8Array {
  const colors = [...new Set(parts.map((p) => p.color))];
  const out = [
    `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">`,
    `<metadata name="Title">${xml(title)}</metadata>`,
    "<resources>",
    '<basematerials id="1">',
    ...colors.map(
      (c) =>
        `<base name="${PALETTE[c].name}" displaycolor="${PALETTE[c].hex}"/>`,
    ),
    "</basematerials>",
  ];
  for (const [i, { name, mesh, color }] of parts.entries()) {
    const { positions: p, indices: t } = mesh;
    out.push(
      `<object id="${i + 2}" type="model" name="${xml(name)}" pid="1" pindex="${colors.indexOf(color)}"><mesh><vertices>`,
    );
    for (let j = 0; j < p.length; j += 3) {
      out.push(
        `<vertex x="${num(p[j])}" y="${num(p[j + 1])}" z="${num(p[j + 2])}"/>`,
      );
    }
    out.push("</vertices><triangles>");
    for (let j = 0; j < t.length; j += 3) {
      out.push(`<triangle v1="${t[j]}" v2="${t[j + 1]}" v3="${t[j + 2]}"/>`);
    }
    out.push("</triangles></mesh></object>");
  }
  const id = parts.length + 2;
  out.push(
    `<object id="${id}" type="model" name="badge"><components>`,
    ...parts.map((_, i) => `<component objectid="${i + 2}"/>`),
    "</components></object>",
    "</resources>",
    `<build><item objectid="${id}"/></build>`,
    "</model>",
  );
  return zipSync({
    "[Content_Types].xml": strToU8(TYPES),
    "_rels/.rels": strToU8(RELS),
    "3D/3dmodel.model": strToU8(out.join("\n")),
  });
}
