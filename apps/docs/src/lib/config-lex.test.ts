import { describe, expect, it } from "vitest";
import { lexConfig, type ConfigLang } from "./config-lex";

describe("lexConfig", () => {
  it("highlights CSS hex colors and trailing inline comments separately", () => {
    const css = "--mc-accent: #1f6091; /* brand blue */";
    const toks = lexConfig(css, "css");
    expect(toks.map((t) => t.text).join("")).toBe(css);
    expect(toks).toContainEqual({ text: "--mc-accent", cls: "tok-tag", at: 0 });
    expect(toks).toContainEqual({ text: "#1f6091", cls: "tok-num", at: 13 });
    expect(toks).toContainEqual({ text: "/* brand blue */", cls: "tok-attr", at: 22 });
  });

  it("lexes CSS ID selectors without swallowing declarations on the same line", () => {
    const css = "#chart { --mc-accent: #0e7a5f; }";
    const toks = lexConfig(css, "css");
    expect(toks.map((t) => t.text).join("")).toBe(css);
    expect(toks).toContainEqual({ text: "--mc-accent", cls: "tok-tag", at: 9 });
    expect(toks).toContainEqual({ text: "#0e7a5f", cls: "tok-num", at: 22 });
  });

  it("does not mis-lex a hyphenated ID selector starting with hex letters as a hex color", () => {
    const css = "#abc-panel { color: #fff; }";
    const toks = lexConfig(css, "css");
    expect(toks.map((t) => t.text).join("")).toBe(css);
    expect(toks.find((t) => t.text === "#abc")).toBeUndefined();
    expect(toks).toContainEqual({ text: "#fff", cls: "tok-num", at: 20 });
  });

  it("keeps # line comments working in bash, yaml, and toml", () => {
    const sh = "# install\nnpx -y @microcharts/mcp";
    const toks = lexConfig(sh, "bash");
    expect(toks.map((t) => t.text).join("")).toBe(sh);
    expect(toks).toContainEqual({ text: "# install", cls: "tok-attr", at: 0 });
    expect(toks).toContainEqual({ text: "npx", cls: "tok-tag", at: 10 });
    expect(toks).toContainEqual({ text: "-y", cls: "tok-attr", at: 14 });
  });

  it("preserves exact source text across all supported languages", () => {
    const samples: [ConfigLang, string][] = [
      ["css", ":root {\n  --mc-accent: #2f52d4;\n  font-size: 14px;\n}"],
      ["json", '{"command": "npx", "args": ["-y", "@microcharts/mcp"], "ok": true}'],
      ["toml", "[mcp_servers.microcharts]\ncommand = 'npx'\nretries = 2"],
      ["yaml", "name: microcharts # comment\nport: 3000\n"],
      ["bash", "pnpm add @microcharts/react"],
      ["text", "plain #123456 text"],
    ];
    for (const [lang, code] of samples) {
      expect(
        lexConfig(code, lang)
          .map((t) => t.text)
          .join(""),
        lang,
      ).toBe(code);
    }
  });
});
