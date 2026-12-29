"use client";
import { useMemo } from "react";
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
  const tokens = useMemo(() => tokenize(code, lang), [code, lang]);

  return (
    <CodeBlock {...codeblock}>
      <Pre>
        <code className="font-mono text-[0.8125rem] leading-[1.65]">
          {tokens.map((t) =>
            t.cls ? (
              <span key={t.at} className={t.cls}>
                {t.text}
              </span>
            ) : (
              t.text
            ),
          )}
        </code>
      </Pre>
    </CodeBlock>
  );
}
