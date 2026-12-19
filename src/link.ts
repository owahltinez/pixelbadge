import { letterOf, PALETTE } from "./palette";
import { type Badge, decodeArt, encodeArt } from "./sprite";

/** A badge as URL parameters: `name`, `body` color name and run-length `art`. */
export function toQuery(badge: Badge): string {
  return new URLSearchParams({
    name: badge.name,
    body: PALETTE[badge.body].name,
    art: encodeArt(badge.art),
  }).toString();
}

/** The badge in a link, if it has art; `problems` validates the rest. */
export function fromQuery(params: URLSearchParams): Badge | undefined {
  const art = decodeArt(params.get("art") ?? "");
  if (!art) return undefined;
  return {
    name: params.get("name") ?? "",
    body: letterOf(params.get("body") ?? "") ?? "W",
    art,
  };
}
