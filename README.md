# pixelbadge

Turns a pixel-art sprite into a 3D-printable ID badge holder:
<https://owahltinez.github.io/pixelbadge>. Upload or drop an image, pick up to
four filament colors, and download a 3MF with the art inlaid in the holder's
back face.

Forked from [toybox](https://github.com/owahltinez/toybox): the same mancha,
three.js and manifold-3d app, with the robot kit swapped for one badge.

## Layout

*   `src/badge.ts`: the sleeve, ported from the badge holder's OpenSCAD model,
    and the art inlaid 0.6 mm (three layers) into its back face, one part per
    color; the sleeve's cuts punch through the art
*   `src/image.ts`: images to art: crops the background, finds the sprite's own
    pixel size, scales to the chosen width and snaps colors (CIELAB) to the
    chosen filaments
*   `src/palette.ts`: filament colors, one letter each
*   `src/sprite.ts`: badges, their validity, and run-length art for links
*   `src/presets.ts`: 22 examples: Chrome's offline T. rex (from Chromium's
    BSD-licensed sprite sheet), game sprites as fan art, and originals
*   `src/link.ts`: badges as shareable URL parameters
*   `src/threemf.ts`: the 3MF download
*   `src/mesh.ts`: manifold-3d loading and mesh copies
*   `src/server.ts`: serves the build locally
*   `web/`: the page: upload, preview, colors, a 3D view of the back; works on
    phones; `?tv=1` hides the controls (or press E)
*   `web/public/`: icon, PWA manifest and service worker

## Images

A sprite with a transparent background, or one solid background color, works
best. The background is cropped, and an upscaled sprite is found at its own
resolution from the runs of same-colored pixels, so an 8x Mario comes back as
12 x 16. Bigger images shrink to 48 pixels on their long side; "Pixels across"
rescales from the original. A solid background's color becomes the badge's,
and upload suggests the art's commonest colors; pick any one to four, and
which of them is the badge.

Text works like any other art and reads correctly on the printed back. Pixel
fonts come back exactly; smooth fonts snap to the grid, so keep letters at
least five pixels tall at the chosen width.

## Links

The address bar always holds the badge, so any link shares it:
`?body=white&art=2.3R3.3R2.-...`. The art is run-length encoded,
rows joined by `-`, one letter per color from `src/palette.ts` and `.` for the
badge color.

## Printing

Download gives `<name>.3mf`: one object whose components each carry a color,
in print pose, back face down. [kobra](https://github.com/owahltinez/kobra)
slices it as one multi-color object that swaps filament only in the inlay's
three layers; the app shows the command:

```sh
kobra slice dino.3mf --slot-for blue=4 --slot-for white=1
```

## Commands

```sh
bun install
bun run test    # the kobra check runs only where OrcaSlicer and kobra are set up
bun start       # http://localhost:4180
```

Pushes to `main` test, build and publish to GitHub Pages.
