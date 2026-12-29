import { describe, expect, it } from "vitest";
import type { Knob } from "@/lib/charts/types";
import { decodePlaygroundSearch, encodePlaygroundSearch } from "./playground-url";
import { DEFAULT_FIXTURE, DEFAULT_LOCALE, DEFAULT_THEME, FORMATS } from "./playground-options";

const KNOBS: readonly Knob[] = [
  { key: "dots", kind: "segmented", options: ["last", "all", "none"], init: "last" },
  { key: "area", kind: "toggle", init: false },
  { key: "strokeWidth", kind: "range", min: 1, max: 4, step: 0.5, init: 1.5 },
];

const DEFAULT_FORMAT = FORMATS[0]!.key;

describe("playground-url", () => {
  it("emits an empty query string when every field matches defaults", () => {
    const search = encodePlaygroundSearch(
      {
        mode: "interactive",
        theme: DEFAULT_THEME,
        format: DEFAULT_FORMAT,
        locale: DEFAULT_LOCALE,
        fixture: DEFAULT_FIXTURE,
        animate: false,
        knobs: { dots: "last", area: false, strokeWidth: 1.5 },
      },
      { mode: "interactive" },
      KNOBS,
    );
    expect(search).toBe("");
  });

  it("round-trips non-default playground state and all three knob kinds", () => {
    const search = encodePlaygroundSearch(
      {
        mode: "static",
        theme: "editorial",
        format: "currency",
        locale: "de-DE",
        fixture: "gaps",
        animate: true,
        knobs: { dots: "all", area: true, strokeWidth: 2.5 },
      },
      { mode: "interactive" },
      KNOBS,
    );
    expect(search).toContain("mode=static");
    expect(search).toContain("theme=editorial");
    expect(search).toContain("animate=1");
    expect(search).toContain("k.dots=all");
    expect(search).toContain("k.area=1");
    expect(search).toContain("k.strokeWidth=2.5");

    const decoded = decodePlaygroundSearch(search, KNOBS);
    expect(decoded).toEqual({
      mode: "static",
      theme: "editorial",
      format: "currency",
      locale: "de-DE",
      fixture: "gaps",
      animate: true,
      knobs: { dots: "all", area: true, strokeWidth: 2.5 },
    });
  });

  it("ignores invalid values and clamps out-of-range numbers", () => {
    const decoded = decodePlaygroundSearch(
      "?mode=bogus&theme=neon&format=nope&locale=xx-YY&fixture=broken&k.dots=invalid&k.area=maybe&k.strokeWidth=99&unknown=1",
      KNOBS,
    );
    expect(decoded).toEqual({
      knobs: { strokeWidth: 4 },
    });
  });

  it("ignores NaN and Infinity for range knobs", () => {
    const decoded = decodePlaygroundSearch("?k.strokeWidth=NaN", KNOBS);
    expect(decoded.knobs).toEqual({});
  });
});
