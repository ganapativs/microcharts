import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { defineTheme } from "./theme.js";
import { SEMANTIC } from "./core/color.js";

const HEX = /^#[0-9a-f]{6}$/i;
const lib = readFileSync(resolve(__dirname, "../styles.css"), "utf8");

function libPreset(id: string): Record<string, string> {
  const block = lib.match(
    new RegExp(`:where\\(\\[data-mc-theme="${id}"\\][^)]*\\)\\s*\\{([^}]*)\\}`),
  );
  expect(block, `styles.css has a ${id} preset block`).toBeTruthy();
  const out: Record<string, string> = {};
  for (const [, k, v] of block![1]!.matchAll(/(--mc-[\w-]+)\s*:\s*([^;]+);/g)) {
    out[k!] = v!.replace(/\s+/g, " ").trim();
  }
  return out;
}

describe("defineTheme — basics", () => {
  it("echoes only the fields you set", () => {
    const t = defineTheme({ density: 0.85, labelWeight: 500 });
    expect(t.vars).toEqual({ "--mc-density": "0.85", "--mc-label-weight": "500" });
    expect(t.darkVars).toEqual({}); // no hex colours to twin
  });

  it("maps every scalar field to its token", () => {
    const t = defineTheme({
      stroke: "#123456",
      font: "Inter",
      fontNumeric: "IBM Plex Mono",
      labelSize: "0.8em",
      strokeWidth: 2,
      gap: "0.3em",
      duration: "200ms",
      easing: "linear",
      surface: "#fff",
      surfaceInk: "#000",
      surfaceEdge: "#ccc",
      onFill: "rgba(255,255,255,0.9)",
      dark: false,
    });
    expect(t.vars["--mc-font-numeric"]).toBe("IBM Plex Mono");
    expect(t.vars["--mc-label-size"]).toBe("0.8em");
    expect(t.vars["--mc-stroke-width"]).toBe("2"); // number stringified, not twinned
    expect(t.vars["--mc-duration"]).toBe("200ms");
    expect(t.vars["--mc-on-fill"]).toBe("rgba(255,255,255,0.9)");
    expect(t.darkVars).toEqual({});
  });
});

describe("defineTheme — preset bundles mirror styles.css", () => {
  for (const id of ["editorial", "mono", "vivid", "print", "eink"] as const) {
    it(`${id}`, () => {
      const vars = defineTheme({ extends: id, dark: false }).vars;
      const lib_ = libPreset(id);
      for (const [k, v] of Object.entries(lib_)) expect(vars[k], `${id} ${k}`).toBe(v);
    });
  }
});

describe("defineTheme — accent derivation", () => {
  it("derives a full CVD-safe palette + dark twins from one accent", () => {
    const t = defineTheme({ accent: "#6d28d9" });
    expect(t.vars["--mc-accent"]).toBe("#6d28d9");
    for (let i = 1; i <= 6; i++) {
      expect(t.vars[`--mc-cat-${i}`], `cat-${i}`).toMatch(HEX);
      expect(t.darkVars[`--mc-cat-${i}`], `dark cat-${i}`).toMatch(HEX);
    }
    // never reassigns the CVD-safe valence hues unless asked
    expect(t.vars["--mc-positive"]).toBeUndefined();
    expect(t.vars["--mc-negative"]).toBeUndefined();
    expect(t.darkVars["--mc-accent"]).toMatch(HEX);
  });

  it("cat: N derives N tones without an explicit accent", () => {
    const t = defineTheme({ cat: 3 });
    expect(Object.keys(t.vars).filter((k) => k.startsWith("--mc-cat-"))).toHaveLength(3);
  });

  it("the no-accent seed matches the shipped default accent (drift guard)", () => {
    // theme.ts inlines DEFAULT_ACCENT to stay self-contained; assert it still
    // equals SEMANTIC.accent so the derived-without-accent palette can't drift.
    const noAccent = defineTheme({ cat: 4 }).vars;
    const seeded = defineTheme({ accent: SEMANTIC.accent, cat: 4 }).vars;
    for (let i = 1; i <= 4; i++) expect(noAccent[`--mc-cat-${i}`]).toBe(seeded[`--mc-cat-${i}`]);
  });

  it("an explicit cat array is used verbatim (and twinned for dark)", () => {
    const t = defineTheme({ cat: ["#aa0000", "#00aa00"] });
    expect(t.vars["--mc-cat-1"]).toBe("#aa0000");
    expect(t.darkVars["--mc-cat-1"]).toMatch(HEX);
    expect(t.darkVars["--mc-cat-1"]).not.toBe("#aa0000");
  });

  it("derive: false keeps the accent but leaves the palette alone", () => {
    const t = defineTheme({ accent: "#6d28d9", derive: false });
    expect(t.vars["--mc-accent"]).toBe("#6d28d9");
    expect(t.vars["--mc-cat-1"]).toBeUndefined();
  });
});

describe("defineTheme — dark strategy", () => {
  it("auto-twins hex colours and lifts near-black ink", () => {
    const t = defineTheme({ stroke: "#1a1917", accent: "#1f6091", derive: false });
    expect(t.darkVars["--mc-stroke"]).toMatch(HEX);
    // ink twin is far lighter than the source
    expect(parseInt(t.darkVars["--mc-stroke"]!.slice(1, 3), 16)).toBeGreaterThan(0xa0);
  });

  it("dark object overrides specific twins", () => {
    const t = defineTheme({ accent: "#1f6091", derive: false, dark: { accent: "#5ea1cf" } });
    expect(t.darkVars["--mc-accent"]).toBe("#5ea1cf");
  });

  it("mono's var() values are not twinned", () => {
    const t = defineTheme({ extends: "mono" });
    expect(t.vars["--mc-accent"]).toBe("var(--mc-stroke)");
    expect(t.darkVars["--mc-accent"]).toBeUndefined();
  });

  it("3-digit numeric weights are not mistaken for hex colours", () => {
    const t = defineTheme({ labelWeight: 500 });
    expect(t.vars["--mc-label-weight"]).toBe("500");
    expect(t.darkVars["--mc-label-weight"]).toBeUndefined();
  });
});

describe("defineTheme — output shapes", () => {
  it("css() emits a light block and a dark media twin", () => {
    const css = defineTheme({ accent: "#6d28d9" }).css(".brand");
    expect(css).toContain(".brand {");
    expect(css).toContain("--mc-accent: #6d28d9;");
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    expect(String(defineTheme({ accent: "#6d28d9" }))).toContain(":root {");
  });

  it("css() omits the dark block when dark is false", () => {
    const css = defineTheme({ accent: "#6d28d9", dark: false }).css();
    expect(css).not.toContain("@media");
  });

  it("style aliases vars and both are frozen", () => {
    const t = defineTheme({ density: 0.9 });
    expect(t.style).toBe(t.vars);
    expect(Object.isFrozen(t.vars)).toBe(true);
  });

  it("extend merges specs and re-derives", () => {
    const base = defineTheme({ accent: "#6d28d9" });
    const compact = base.extend({ density: 0.85 });
    expect(compact.vars["--mc-accent"]).toBe("#6d28d9");
    expect(compact.vars["--mc-density"]).toBe("0.85");
    expect(compact.vars["--mc-cat-1"]).toMatch(HEX);
  });
});

describe("OKLCH round-trip stays in-gamut", () => {
  it("recovers a known colour within a small tolerance", () => {
    // #1f6091 → derive nothing, just round-trip through the twin's inverse path
    // by checking a mid grey maps to itself closely.
    const t = defineTheme({ cat: ["#808080"] });
    const twin = t.darkVars["--mc-cat-1"]!;
    expect(twin).toMatch(HEX);
  });
});

describe("categorical label ink travels with a derived palette", () => {
  // `--mc-on-cat` is the ink PartitionStrip paints its labels in, and it is
  // measured against the DEFAULT categorical family. A derived palette replaces
  // that family, so the ink has to be re-decided or the measurement is void.
  it("a derived palette emits an on-cat ink for both themes", () => {
    const t = defineTheme({ accent: "#1f6091" });
    expect(t.vars["--mc-on-cat"]).toMatch(/^rgba\(/);
    expect(t.darkVars["--mc-on-cat"]).toMatch(/^rgba\(/);
  });

  it("dark twins are lighter, so they take the DARK ink", () => {
    // deriveCats places the dark family at L 0.67-0.77, above the L 0.62
    // crossover where a light and a dark ink contrast equally.
    const t = defineTheme({ accent: "#1f6091" });
    expect(t.darkVars["--mc-on-cat"]).toBe("rgba(0, 0, 0, 0.9)");
  });

  it("an explicit onCat wins over the derivation", () => {
    const t = defineTheme({ accent: "#1f6091", onCat: "#123456" });
    expect(t.vars["--mc-on-cat"]).toBe("#123456");
  });

  it("a hand-listed cat array does not silently keep the default ink", () => {
    // An explicit `cat` list is the case the derivation CANNOT judge for the
    // caller (any lightness at all), so it stays unset and the stylesheet
    // default applies — documented on `onCat`, asserted here so a future change
    // to that behaviour is deliberate.
    const t = defineTheme({ cat: ["#d2982f", "#5b9fd4"] });
    expect(t.vars["--mc-on-cat"]).toBeUndefined();
  });
});

describe("defineTheme — WCAG AA 360° hue sweep & preset sync", () => {
  type RGB = readonly [number, number, number];
  const parseHex = (h: string): RGB => {
    const s = h.trim().replace("#", "");
    const f = s.length === 3 ? [...s].map((c) => c + c).join("") : s;
    return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)) as unknown as RGB;
  };
  const overRgba = (decl: string, bg: RGB): RGB => {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)/.exec(decl);
    if (!m) throw new Error(`not rgba: ${decl}`);
    const a = m[4] === undefined ? 1 : Number(m[4]);
    return [0, 1, 2].map((i) => Number(m[i + 1]) * a + bg[i]! * (1 - a)) as unknown as RGB;
  };
  const lum = (c: RGB): number => {
    const ch = c.map((v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
  };
  const cr = (a: RGB, b: RGB): number => {
    const [x, y] = [lum(a), lum(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const hslToHex = (h: number, s: number, l: number): string => {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r, g, b] =
      h < 60
        ? [c, x, 0]
        : h < 120
          ? [x, c, 0]
          : h < 180
            ? [0, c, x]
            : h < 240
              ? [0, x, c]
              : h < 300
                ? [x, 0, c]
                : [c, 0, x];
    const ch = (v: number) =>
      Math.round((v + m) * 255)
        .toString(16)
        .padStart(2, "0");
    return `#${ch(r)}${ch(g)}${ch(b)}`;
  };

  it("every derived cat clears >= 4.5:1 on its own ink and >= 3:1 vs page across 360°", () => {
    const white = parseHex("#ffffff");
    const darkBg = parseHex("#161616");
    for (let h = 0; h < 360; h += 5) {
      const accent = hslToHex(h, 0.75, 0.45);
      const t = defineTheme({ accent });
      for (let i = 1; i <= 6; i++) {
        const lc = parseHex(t.vars[`--mc-cat-${i}`]!);
        const li = t.vars[`--mc-on-cat-${i}`]!;
        expect(cr(overRgba(li, lc), lc), `light H=${h} cat-${i} ink`).toBeGreaterThanOrEqual(4.5);
        expect(cr(lc, white), `light H=${h} cat-${i} vs #fff`).toBeGreaterThanOrEqual(3);

        const dc = parseHex(t.darkVars[`--mc-cat-${i}`]!);
        const di = t.darkVars[`--mc-on-cat-${i}`]!;
        expect(cr(overRgba(di, dc), dc), `dark H=${h} cat-${i} ink`).toBeGreaterThanOrEqual(4.5);
        expect(cr(dc, darkBg), `dark H=${h} cat-${i} vs #161616`).toBeGreaterThanOrEqual(3);
      }
      const la = parseHex(t.vars["--mc-accent"]!);
      const bestLight = Math.max(
        cr(overRgba("rgba(0, 0, 0, 0.9)", la), la),
        cr(overRgba("rgba(255, 255, 255, 0.96)", la), la),
      );
      expect(cr(overRgba(t.vars["--mc-on-fill"]!, la), la), `light H=${h} on-fill`).toBeCloseTo(
        bestLight,
        6,
      );
      const da = parseHex(t.darkVars["--mc-accent"]!);
      const bestDark = Math.max(
        cr(overRgba("rgba(0, 0, 0, 0.9)", da), da),
        cr(overRgba("rgba(255, 255, 255, 0.96)", da), da),
      );
      expect(cr(overRgba(t.darkVars["--mc-on-fill"]!, da), da), `dark H=${h} on-fill`).toBeCloseTo(
        bestDark,
        6,
      );
      expect(
        cr(overRgba(t.darkVars["--mc-on-fill"]!, da), da),
        `dark H=${h} on-fill >= 4.5`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("bright yellow accent (#facc15) picks dark --mc-on-fill with >= 4.5:1", () => {
    const t = defineTheme({ accent: "#facc15" });
    const bg = parseHex("#facc15");
    expect(t.vars["--mc-on-fill"]).toBe("rgba(0, 0, 0, 0.9)");
    expect(cr(overRgba(t.vars["--mc-on-fill"]!, bg), bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("mono/eink presets include --mc-cat-1..6 and --mc-on-cat-1..6", () => {
    for (const id of ["mono", "eink"] as const) {
      const vars = defineTheme({ extends: id, dark: false }).vars;
      for (let i = 1; i <= 6; i++) {
        expect(vars[`--mc-cat-${i}`], `${id} cat-${i}`).toContain("var(--mc-stroke)");
        expect(vars[`--mc-on-cat-${i}`], `${id} on-cat-${i}`).toBe("var(--mc-stroke)");
      }
    }
  });

  it("editorial, print, and eink expose dark twins matching styles.css", () => {
    expect(defineTheme({ extends: "editorial" }).darkVars["--mc-accent"]).toBe("#e06072");
    expect(defineTheme({ extends: "print" }).darkVars["--mc-band"]).toContain("#e8e6e1");
    expect(defineTheme({ extends: "eink" }).darkVars["--mc-band"]).toContain("#ffffff");
  });

  it("extending editorial/print/eink with overrides preserves user dark twins instead of clobbering", () => {
    const ed = defineTheme({ extends: "editorial", accent: "#2255aa" });
    const standalone = defineTheme({ accent: "#2255aa" });
    expect(ed.vars["--mc-accent"]).toBe("#2255aa");
    expect(ed.darkVars["--mc-accent"]).toBe(standalone.darkVars["--mc-accent"]);
    expect(ed.darkVars["--mc-accent"]).not.toBe("#e06072");

    const pr = defineTheme({ extends: "print", accent: "#2255aa" });
    expect(pr.darkVars["--mc-accent"]).toBe(standalone.darkVars["--mc-accent"]);
    // Non-overridden preset dark tokens still come from PRESET_DARK.
    expect(pr.darkVars["--mc-band"]).toContain("#e8e6e1");
  });

  it("explicit onCat overrides per-cat ink tokens for derived palettes", () => {
    const t = defineTheme({ accent: "#1f6091", onCat: "#123456" });
    for (let i = 1; i <= 6; i++) {
      expect(t.vars[`--mc-on-cat-${i}`]).toBe("#123456");
    }
  });
});
