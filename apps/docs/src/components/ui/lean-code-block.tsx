"use client";
import { Fragment, useMemo } from "react";
import { CodeBlock, Pre, type CodeBlockProps } from "fumadocs-ui/components/codeblock";
import { lexJsx, type Tok } from "@/lib/jsx-lex";
import { lexConfig, type ConfigLang } from "@/lib/config-lex";

const CONFIG_LANGS = new Set<ConfigLang>(["bash", "css", "json", "toml", "yaml", "text"]);

function tokenize(code: string, lang: string): Tok[] {
  const normalized = lang.toLowerCase();
  if (normalized === "sh" || normalized === "shell") return lexConfig(code, "bash");
  if (CONFIG_LANGS.has(normalized as ConfigLang)) return lexConfig(code, normalized as ConfigLang);
  if (normalized === "tsx" || normalized === "ts" || normalized === "jsx" || normalized === "js") {
    return lexJsx(code);
  }
  return [{ text: code, at: 0 }];
}

/**
 * Split a flat token stream on `\n` into per-line token arrays so each row
 * renders inside a `<span className="line">` matching Fumadocs `<Pre>`'s
 * `*:flex *:flex-col` contract.
 */
export function splitTokenLines(tokens: readonly Tok[]): Tok[][] {
  const lines: Tok[][] = [[]];
  for (const tok of tokens) {
    if (!tok.text.includes("\n")) {
      lines[lines.length - 1]!.push(tok);
      continue;
    }
    const parts = tok.text.split("\n");
    let offset = tok.at;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]!;
      if (i > 0) lines.push([]);
      if (part.length > 0) {
        lines[lines.length - 1]!.push(
          tok.cls ? { text: part, cls: tok.cls, at: offset } : { text: part, at: offset },
        );
      }
      offset += part.length + 1;
    }
  }
  return lines;
}

/**
 * Zero-WASM dynamic code block — drop-in replacement for Fumadocs'
 * `DynamicCodeBlock` without shipping Shiki's Oniguruma WASM or hundreds of
 * unused language grammars into `out/_next/static/chunks/`.
 *
 * Uses Fumadocs' own `<CodeBlock>` / `<Pre>` chrome (copy button, title bar,
 * scroll container) paired with the site's zero-dep lexers (`jsx-lex` and
 * `config-lex`), so highlighting is synchronous on first paint and follows the
 * site's accent and theme tokens.
 */
export function LeanCodeBlock({
  lang,
  code,
  codeblock,
}: {
  lang: string;
  code: string;
  codeblock?: CodeBlockProps;
}) {
  const lines = useMemo(() => splitTokenLines(tokenize(code, lang)), [code, lang]);

  return (
    <div className="not-fumadocs-codeblock contents">
      <CodeBlock {...codeblock}>
        <Pre>
          <code className="font-mono text-[0.8125rem] leading-[1.65]">
            {lines.map((line, i) => (
              <Fragment key={i}>
                <span className="line">
                  {line.map((t) =>
                    t.cls ? (
                      <span key={t.at} className={t.cls}>
                        {t.text}
                      </span>
                    ) : (
                      t.text
                    ),
                  )}
                </span>
                {i < lines.length - 1 ? "\n" : null}
              </Fragment>
            ))}
          </code>
        </Pre>
      </CodeBlock>
    </div>
  );
}
