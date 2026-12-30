import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { lexJsx } from "@/lib/jsx-lex";
import { LeanCodeBlock, splitTokenLines } from "./lean-code-block";

describe("LeanCodeBlock", () => {
  it("groups multi-token single lines inside one .line wrapper", () => {
    const code = 'import { Sparkline } from "@microcharts/react/sparkline";';
    const lines = splitTokenLines(lexJsx(code));
    expect(lines).toHaveLength(1);
    expect(lines[0]!.length).toBeGreaterThan(1);

    const html = renderToStaticMarkup(<LeanCodeBlock lang="tsx" code={code} />);
    const lineMatches = html.match(/<span class="line">/g) ?? [];
    expect(lineMatches).toHaveLength(1);
    expect(html).toContain('class="tok-str"');
    expect(html).toContain("not-fumadocs-codeblock");
  });

  it("emits one .line span per source line and preserves newlines for copy textContent", () => {
    const code = [
      'import { Sparkline } from "@microcharts/react/sparkline";',
      "",
      "<Sparkline data={[3, 5, 4, 8]} />",
    ].join("\n");

    const html = renderToStaticMarkup(<LeanCodeBlock lang="tsx" code={code} />);
    const codeInner = /<code[^>]*>([\s\S]*?)<\/code>/.exec(html)?.[1] ?? "";
    const lineMatches = codeInner.match(/<span class="line">/g) ?? [];
    expect(lineMatches).toHaveLength(3);

    // Stripping HTML tags reproduces the exact source code (newlines intact)
    // so Fumadocs' CopyButton (`clone.textContent`) copies multi-line snippets cleanly.
    const plain = codeInner
      .replace(/<[^>]+>/g, "")
      .replaceAll("&quot;", '"')
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&amp;", "&");
    expect(plain).toBe(code);
  });

  it("splits multiline comment tokens across lines while preserving their class", () => {
    const lines = splitTokenLines([{ text: "/* line 1\nline 2 */", cls: "tok-attr", at: 0 }]);
    expect(lines).toEqual([
      [{ text: "/* line 1", cls: "tok-attr", at: 0 }],
      [{ text: "line 2 */", cls: "tok-attr", at: 10 }],
    ]);
  });
});
