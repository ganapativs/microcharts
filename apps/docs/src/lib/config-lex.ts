/**
 * A tiny config & CSS lexer — the JSON/TOML/YAML/shell/CSS sibling of
 * `jsx-lex.ts`, and for the same reason: rendering code blocks with a zero-dep
 * in-house lexer keeps Shiki's Oniguruma WASM and unused grammar bundles out of
 * the client build.
 *
 * It recognises comments, quoted strings, keys/properties, numbers/booleans,
 * CSS custom properties / selectors, and leading shell commands. Everything
 * else is plain ink, so anything it doesn't understand renders uncoloured
 * rather than wrong. The `tok-*` classes are the ones `jsx-lex` already uses,
 * so config, CSS, and JSX snippets share one palette.
 */
import type { Tok } from "./jsx-lex.ts";

export type ConfigLang = "bash" | "css" | "json" | "toml" | "yaml" | "text";

const TOK_RE =
  /(\/\*[\s\S]*?\*\/|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\[[^\]\n]+\]|--?[A-Za-z][\w-]*|@[a-z-]+|[\w@./-]+|\s+|.)/g;

/** Dedicated CSS tokenizer without `#` line comments so hex colors and ID selectors lex intact. */
const CSS_TOK_RE =
  /(\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|--?[A-Za-z][\w-]*|@[a-z-]+|#[0-9a-fA-F]{3,8}(?![\w-])|#[A-Za-z_][\w-]*|[\w@./-]+|\s+|.)/g;

const NEXT_NON_SPACE = /\s*(\S)/y;

/** O(1) sticky lookahead for the next non-whitespace char after `from`. */
function nextNonSpace(code: string, from: number): string | undefined {
  NEXT_NON_SPACE.lastIndex = from;
  return NEXT_NON_SPACE.exec(code)?.[1];
}

/** Is `s` a bare token that reads as data rather than structure? */
const isNumber = (s: string) =>
  /^-?\d+(?:\.\d+)?(?:px|rem|em|ms|s|%)?$/.test(s) || s === "true" || s === "false";

function lexCss(code: string): Tok[] {
  const out: Tok[] = [];
  for (const m of code.matchAll(CSS_TOK_RE)) {
    const t = m[0];
    const at = m.index ?? 0;
    const next = nextNonSpace(code, at + t.length);

    let cls: string | undefined;
    if (t.startsWith("/*")) cls = "tok-attr";
    else if (t.startsWith("@")) cls = "tok-tag";
    else if (t.startsWith("--")) cls = next === ":" ? "tok-tag" : "tok-attr";
    else if (t.startsWith('"') || t.startsWith("'")) cls = "tok-str";
    else if (/^#[0-9a-fA-F]{3,8}$/.test(t) || isNumber(t)) cls = "tok-num";
    else if (/^[A-Za-z._-]/.test(t) && next === ":") cls = "tok-attr";

    if (!cls && out.length && !out[out.length - 1]!.cls) {
      const prev = out[out.length - 1]!;
      out[out.length - 1] = { text: prev.text + t, at: prev.at };
      continue;
    }
    out.push(cls ? { text: t, cls, at } : { text: t, at });
  }
  return out;
}

export function lexConfig(code: string, lang: ConfigLang): Tok[] {
  if (lang === "text") return [{ text: code, at: 0 }];
  if (lang === "css") return lexCss(code);

  const out: Tok[] = [];
  for (const m of code.matchAll(TOK_RE)) {
    const t = m[0];
    const at = m.index ?? 0;
    /** The next non-space character — what decides key vs value. */
    const next = nextNonSpace(code, at + t.length);
    /** Everything before this token on its line, for "is this the command?" */
    const lineStart = at > 0 ? code.lastIndexOf("\n", at - 1) + 1 : 0;
    const isLineStart = code.slice(lineStart, at).trim() === "";

    let cls: string | undefined;
    if (t.startsWith("#")) cls = "tok-attr";
    else if (t.startsWith("[") && lang === "toml") cls = "tok-tag";
    else if (t.startsWith('"') || t.startsWith("'"))
      cls = next === ":" || next === "=" ? "tok-attr" : "tok-str";
    else if (t.startsWith("-") && lang === "bash") cls = "tok-attr";
    else if (isNumber(t)) cls = "tok-num";
    else if (/^[\w@./-]/.test(t)) {
      if (lang === "bash") cls = isLineStart ? "tok-tag" : undefined;
      else if (next === ":" || next === "=") cls = "tok-attr";
      else if (lang === "yaml" || lang === "toml") cls = "tok-str";
    }

    // Merge runs of uncoloured characters so we don't emit a span per token.
    if (!cls && out.length && !out[out.length - 1]!.cls) {
      const prev = out[out.length - 1]!;
      out[out.length - 1] = { text: prev.text + t, at: prev.at };
      continue;
    }
    out.push(cls ? { text: t, cls, at } : { text: t, at });
  }
  return out;
}
