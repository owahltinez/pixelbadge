import { initMancha, Renderer } from "mancha/browser";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { renderSVG } from "uqr";
import { BOUNDS, build, T } from "../src/badge";
import {
  artPixels,
  backgroundColor,
  naturalWidth,
  type Pixels,
  pixelate,
  suggest,
} from "../src/image";
import { fromQuery, toQuery } from "../src/link";
import { cleanup, loadManifold, type MeshData, meshData } from "../src/mesh";
import { type Letter, LETTERS, PALETTE } from "../src/palette";
import { PRESETS } from "../src/presets";
import {
  type Badge,
  inks,
  MAX_COLORS,
  MAX_SIDE,
  problems,
} from "../src/sprite";
import { type Part, to3mf } from "../src/threemf";

interface State {
  badge: Badge;
  colors: { letter: Letter; name: string; hex: string }[];
  problems: string[];
  stats: string;
  used: string;
  picked: Record<string, boolean>;
  chosen: { letter: Letter; name: string; hex: string }[];
  hint: string;
  presets: string[];
  link: string;
  qr: string;
  copied: boolean;
  note: string;
  canSend: boolean;
  editing: boolean;
  choose: (select: HTMLSelectElement) => void;
  upload: (input: HTMLInputElement) => Promise<void>;
  share: () => Promise<void>;
  copy: () => Promise<void>;
  send: () => Promise<void>;
  recolor: (body: Letter) => void;
  toggle: (color: Letter) => void;
  scale: (dc: number) => void;
  download: () => void;
}

function mountViewer(el: HTMLElement) {
  const gl = new THREE.WebGLRenderer({ antialias: true });
  gl.setPixelRatio(devicePixelRatio);
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  el.append(gl.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#dbe4ee");
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(
    new RoomEnvironment(),
    0.04,
  ).texture;
  scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight("#ffffff", 1.8);
  sun.position.set(-110, 130, 170);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 6;
  Object.assign(sun.shadow.camera, {
    left: -120,
    right: 120,
    top: 120,
    bottom: -120,
  });
  scene.add(sun);
  const bed = new THREE.Mesh(
    new THREE.CircleGeometry(400, 96),
    new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.9 }),
  );
  bed.rotation.x = -Math.PI / 2;
  bed.receiveShadow = true;
  scene.add(bed);
  // Stands the badge up with its back, the art, toward the camera.
  const [w, h] = [0, 1].map((i) => BOUNDS.max[i] - BOUNDS.min[i]);
  const stand = new THREE.Group();
  stand.rotation.y = Math.PI;
  scene.add(stand);
  const badge = new THREE.Group();
  badge.position.set(-BOUNDS.min[0] - w / 2, 2 - BOUNDS.min[1], -T / 2);
  stand.add(badge);

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 3000);
  const controls = new OrbitControls(camera, gl.domElement);
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.2;
  controls.enableDamping = true;
  controls.target.set(0, h / 2, 0);
  camera.position.set(0, h * 0.7, h * 2.4);
  new ResizeObserver(() => {
    gl.setSize(el.clientWidth, el.clientHeight);
    camera.aspect = el.clientWidth / el.clientHeight;
    camera.updateProjectionMatrix();
  }).observe(el);
  gl.setAnimationLoop(() => {
    controls.update();
    gl.render(scene, camera);
  });

  return (parts: { mesh: MeshData; color: string }[]) => {
    for (const child of [...badge.children] as THREE.Mesh[]) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
      badge.remove(child);
    }
    for (const { mesh: part, color } of parts) {
      const indexed = new THREE.BufferGeometry();
      indexed.setAttribute(
        "position",
        new THREE.BufferAttribute(part.positions, 3),
      );
      indexed.setIndex(new THREE.BufferAttribute(part.indices, 1));
      const geometry = toCreasedNormals(indexed, Math.PI / 6);
      indexed.dispose();
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.45,
          clearcoat: 0.2,
        }),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      badge.add(mesh);
    }
  };
}

/** Draws the art on a canvas, one square per pixel with faint grid lines. */
function drawArt(canvas: HTMLCanvasElement, badge: Badge) {
  const { art } = badge;
  const cols = art[0].length;
  // As wide as the panel, but never taller than 320 px.
  const room = (canvas.parentElement as HTMLElement).clientWidth - 24;
  const size = Math.max(1, Math.floor(Math.min(room / cols, 320 / art.length)));
  canvas.width = size * cols;
  canvas.height = size * art.length;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  for (const [r, row] of art.entries()) {
    for (const [c, ch] of [...row].entries()) {
      // Letters outside the palette, from a hand-edited link, show magenta.
      ctx.fillStyle =
        PALETTE[ch === "." ? badge.body : (ch as Letter)]?.hex ?? "#FF00FF";
      ctx.fillRect(c * size, r * size, size, size);
    }
  }
  if (size < 6) return;
  ctx.strokeStyle = "rgba(128, 128, 128, 0.35)";
  ctx.beginPath();
  for (let c = 1; c < cols; c++) {
    ctx.moveTo(c * size + 0.5, 0);
    ctx.lineTo(c * size + 0.5, canvas.height);
  }
  for (let r = 1; r < art.length; r++) {
    ctx.moveTo(0, r * size + 0.5);
    ctx.lineTo(canvas.width, r * size + 0.5);
  }
  ctx.stroke();
}

// Offline support and installing as an app.
navigator.serviceWorker?.register("sw.js").catch((err) => {
  console.error("service worker failed to register", { err });
});
const manifold = await loadManifold(() => "manifold.wasm");

const params = new URLSearchParams(location.search);
const renderer = new Renderer<State>({
  badge: PRESETS[0],
  colors: LETTERS.map((letter) => ({ letter, ...PALETTE[letter] })),
  problems: [],
  stats: "",
  used: "",
  picked: {},
  chosen: [],
  hint: "",
  presets: PRESETS.map((p) => p.name),
  link: "",
  qr: "",
  copied: false,
  note: "",
  canSend: "share" in navigator,
  editing: !params.has("tv"),
  choose: () => {},
  upload: async () => {},
  share: async () => {},
  copy: async () => {},
  send: async () => {},
  recolor: () => {},
  toggle: () => {},
  scale: () => {},
  download: () => {},
});
const $ = renderer.$;

await initMancha({
  renderer,
  css: ["utils"],
  callback: async (r) => {
    await r.mount(document.body);
    document.body.dataset.mounted = "1";
    const show = mountViewer(
      document.getElementById("viewport") as HTMLElement,
    );
    const canvas = document.getElementById("art") as HTMLCanvasElement;

    /** The badge's parts in print pose, art colors first. */
    const parts = (badge: Badge): Part[] => {
      const built = build(manifold, badge);
      return [
        ...built.inks.map(({ letter, solid }) => ({
          name: PALETTE[letter].name,
          mesh: meshData(solid),
          color: letter,
        })),
        { name: "body", mesh: meshData(built.body), color: badge.body },
      ];
    };
    const render = (badge: Badge) => {
      const found = problems(badge);
      $.problems = found;
      if (found.length) return;
      const started = performance.now();
      try {
        show(parts(badge).map((p) => ({ ...p, color: PALETTE[p.color].hex })));
      } catch (err) {
        $.problems = [(err as Error).message];
        return;
      } finally {
        // Meshes are copied out, so free the WASM side of every edit.
        cleanup();
      }
      $.stats = `${badge.art[0].length} × ${badge.art.length} px · ${(performance.now() - started).toFixed(0)} ms`;
      document.body.dataset.ready = "1";
    };
    /** Shows a badge and puts it in the address bar, ready to share. */
    const update = (badge: Badge, rebuild = true) => {
      $.badge = badge;
      const colors = [badge.body, ...inks(badge)];
      $.used = `${$.chosen.length} of ${MAX_COLORS}`;
      $.hint = `kobra slice ${slug()}.3mf ${colors.map((l) => `--slot-for ${PALETTE[l].name}=SLOT`).join(" ")}`;
      const tv = params.has("tv") ? "&tv=1" : "";
      history.replaceState(null, "", `?${toQuery(badge)}${tv}`);
      drawArt(canvas, badge);
      if (rebuild) render(badge);
    };
    // Names the download: the uploaded file's or the example's name.
    let title = "Badge";
    const slug = () =>
      title.toLowerCase().replace(/\W+/g, "-").replace(/^-|-$/g, "") || "badge";

    // The image the art was scaled from: an upload, or the art itself.
    let source: Pixels = artPixels(PRESETS[0].art);
    /** Sets the filaments the art may use. */
    const choose = (colors: Letter[]) => {
      $.picked = Object.fromEntries(colors.map((l) => [l, true]));
      $.chosen = colors.map((letter) => ({ letter, ...PALETTE[letter] }));
    };
    /** Rescales the source to `cols` pixels across in the chosen filaments. */
    const fit = (cols: number, base: Badge) => {
      const colors = $.chosen.map((c) => c.letter);
      const art = pixelate(source, cols, colors);
      update({ ...base, art: art.map((r) => r.replaceAll(base.body, ".")) });
    };
    /** Shows a badge's own art, ready to rescale. */
    const load = (body: Letter, art: string[], name = "Badge") => {
      title = name;
      source = artPixels(art);
      const badge = { body, art };
      choose([body, ...inks(badge)]);
      update(badge);
    };
    /** Scales an image file into art. */
    const open = async (file: File) => {
      let bitmap: ImageBitmap;
      try {
        bitmap = await createImageBitmap(file);
      } catch (err) {
        $.problems = [`Couldn't read ${file.name}: ${(err as Error).message}`];
        return;
      }
      const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext(
        "2d",
      );
      if (!ctx) return;
      ctx.drawImage(bitmap, 0, 0);
      source = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      bitmap.close();
      title = file.name.replace(/\.[^.]*$/, "");
      const cols = naturalWidth(source);
      const body = backgroundColor(source) ?? $.badge.body;
      choose(suggest(pixelate(source, cols), body));
      fit(cols, { ...$.badge, body });
    };
    document.addEventListener("dragover", (e) => e.preventDefault());
    document.addEventListener("drop", (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files[0];
      if (file) open(file);
    });
    new ResizeObserver(() => drawArt(canvas, $.badge)).observe(
      canvas.parentElement as HTMLElement,
    );

    const dialog = document.getElementById("share") as HTMLDialogElement;
    // Clicks outside the content land on the dialog itself: the backdrop.
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });

    $.choose = (select: HTMLSelectElement) => {
      const preset = PRESETS.find((p) => p.name === select.value);
      // Back to the placeholder, so picking the same example again reloads it.
      select.value = "";
      if (preset) load(preset.body, preset.art, preset.name);
    };
    $.upload = async (input: HTMLInputElement) => {
      const file = input.files?.[0];
      // Cleared, so picking the same file again reloads it.
      input.value = "";
      if (file) await open(file);
    };
    /** Opens the share dialog with a QR code for this badge's link. */
    $.share = async () => {
      const link = `${location.origin}${location.pathname}?${toQuery($.badge)}`;
      // Dark on white with the 4-module quiet zone scanners expect.
      const qr = renderSVG(link, { ecc: "L", border: 4 }).replace(
        "<svg ",
        '<svg width="100%" height="100%" shape-rendering="crispEdges" ',
      );
      await Promise.all([
        renderer.set("link", link),
        renderer.set("qr", qr),
        renderer.set("copied", false),
        renderer.set("note", ""),
      ]);
      dialog.showModal();
    };
    $.copy = async () => {
      try {
        await navigator.clipboard.writeText($.link);
        $.copied = true;
        $.note = "Link copied";
        setTimeout(() => ($.copied = false), 2000);
      } catch (err) {
        console.error("couldn't copy the link", { err });
        (document.getElementById("share-link") as HTMLInputElement).select();
        $.note = "Press Ctrl+C or ⌘C to copy the selected link";
      }
    };
    $.send = async () => {
      try {
        await navigator.share({
          title: "My pixel badge",
          url: $.link,
        });
      } catch (err) {
        // Closing the share sheet is not a problem.
        if ((err as Error).name !== "AbortError") {
          $.note = `Couldn't open sharing: ${(err as Error).message}`;
        }
      }
    };
    const cols = () => $.badge.art[0].length;
    $.recolor = (body: Letter) => fit(cols(), { ...$.badge, body });
    /** Adds or drops a filament; the badge color stays, and four is the most. */
    $.toggle = (color: Letter) => {
      const colors = $.chosen.map((c) => c.letter);
      if (colors.includes(color)) {
        if (color === $.badge.body) return;
        choose(colors.filter((l) => l !== color));
      } else {
        if (colors.length >= MAX_COLORS) return;
        choose([...colors, color]);
      }
      fit(cols(), $.badge);
    };
    $.scale = (dc: number) =>
      fit(Math.max(1, Math.min(MAX_SIDE, cols() + dc)), $.badge);
    /** Saves the badge in print pose as one multi-color 3MF. */
    $.download = () => {
      let bytes: Uint8Array;
      try {
        bytes = to3mf(parts($.badge), title);
      } catch (err) {
        $.problems = [(err as Error).message];
        return;
      } finally {
        cleanup();
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([bytes as BlobPart], { type: "model/3mf" }),
      );
      a.download = `${slug()}.3mf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href));
    };
    window.addEventListener("keydown", (e) => {
      const typing = e.target instanceof HTMLInputElement;
      if (e.key === "e" && !typing && !dialog.open) $.editing = !$.editing;
    });

    const linked = fromQuery(params);
    if (linked) load(linked.body, linked.art);
    else load(PRESETS[0].body, PRESETS[0].art, PRESETS[0].name);
  },
});
