/**
 * A tiny JS/TS/JSX lexer — enough colour for the snippets this site shows, and
 * zero dependencies, which is the whole point of a library that ships none.
 *
 * It is deliberately not a parser. It recognises comments, component tags,
 * keywords, attribute names, string literals and numbers. Everything else is
 * plain ink, so anything it doesn't understand degrades to uncoloured rather
 * than wrong. The token classes (`tok-*`) live in global.css and ride the
 * theme, so a preset or accent change moves the syntax colours with everything
 * else.
 *
 * Shared by the home page's code surfaces and the docs' dynamic code blocks.
 */

export interface Tok {
  text: string;
  cls?: string;
  /** Byte offset in the source string — a stable, data-derived React key. */
  at: number;
}

const KEYWORDS = new Set([
  "import",
  "export",
  "from",
  "default",
  "const",
  "let",
  "var",
  "function",
  "return",
  "type",
  "interface",
  "async",
  "await",
  "switch",
  "case",
  "if",
  "else",
  "for",
  "of",
  "in",
  "as",
  "new",
  "true",
  "false",
  "null",
  "undefined",
]);

const TOK_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|<\/?[A-Z]\w*|\/>|>|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[A-Za-z_$][\w$-]*|-?\d+(?:\.\d+)?|\s+|.)/g;

export function lexJsx(code: string): Tok[] {
  const out: Tok[] = [];
  for (const m of code.matchAll(TOK_RE)) {
    const t = m[0];
    const at = m.index ?? 0;
    let cls: string | undefined;
    if (t.startsWith("//") || t.startsWith("/*")) cls = "tok-attr";
    else if (/^<\/?[A-Z]/.test(t) || t === "/>" || t === ">") cls = "tok-tag";
    else if (t.startsWith('"') || t.startsWith("'") || t.startsWith("`")) cls = "tok-str";
    else if (/^-?\d/.test(t)) cls = "tok-num";
    else if (/^[A-Za-z_$]/.test(t)) {
      if (code[at + t.length] === "=") cls = "tok-attr";
      else if (KEYWORDS.has(t)) cls = "tok-tag";
    }
    // Merge runs of uncoloured characters so we don't emit a span per character.
    if (!cls && out.length && !out[out.length - 1]!.cls) {
      const prev = out[out.length - 1]!;
      out[out.length - 1] = { text: prev.text + t, at: prev.at };
      continue;
    }
    out.push(cls ? { text: t, cls, at } : { text: t, at });
  }
  return out;
}
