import { expect, test } from "bun:test";
import { fromQuery, toQuery } from "./link";
import type { Badge } from "./sprite";

const badge: Badge = { name: "Me & You", body: "B", art: ["..WW", "KKKK"] };

test("a badge survives the trip through a link", () => {
  expect(fromQuery(new URLSearchParams(toQuery(badge)))).toEqual(badge);
});

test("links stay short and readable", () => {
  expect(toQuery(badge)).toBe("name=Me+%26+You&body=blue&art=2.2W-4K");
});

test("a link without art has no badge", () => {
  expect(fromQuery(new URLSearchParams("tv=1"))).toBeUndefined();
});

test("an unknown body color falls back to white", () => {
  expect(fromQuery(new URLSearchParams("body=plaid&art=W"))?.body).toBe("W");
});
