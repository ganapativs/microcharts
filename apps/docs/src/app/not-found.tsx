import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteNav } from "@/components/site-nav";
import { SiteFooter } from "@/components/site-footer";
import "./surface.css";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

/**
 * The HTML 404, inside the full site shell (`SiteNav` + `.surface` +
 * `SiteFooter`) so a lost reader keeps navigation, search, and appearance
 * controls. Every other client gets the same information as Markdown or RFC
 * 9457 problem details at the edge via `worker.ts` and `/404.md`.
 */
const RECOVERY = [
  { href: "/docs", label: "Documentation" },
  { href: "/charts", label: "All charts" },
  { href: "/examples", label: "Examples" },
];

const MACHINE = [
  { href: "/llms.txt", label: "/llms.txt" },
  { href: "/sitemap.xml", label: "/sitemap.xml" },
  { href: "/catalog.json", label: "/catalog.json" },
  { href: "/openapi.json", label: "/openapi.json" },
];

export default function NotFound() {
  return (
    <div className="surface relative flex min-h-screen flex-col">
      <SiteNav />
      <main id="main-content" className="surface-main flex-1">
        <section className="act-open">
          <div className="shell">
            <p className="kicker">404 · Not found</p>
            <h1 className="display-2 mt-3" style={{ maxWidth: "var(--m-head)" }}>
              This page doesn&apos;t exist.
            </h1>
            <p className="prose u-lede" style={{ maxWidth: "var(--m-prose)" }}>
              The chart or guide you&apos;re looking for may have moved. Browse the catalog, or
              start from the docs.
            </p>

            <nav
              aria-label="Recover"
              className="u-block flex flex-wrap items-baseline gap-x-8 gap-y-4"
            >
              <Link href="/" className="door group" data-primary>
                <span className="door-label">Home</span>
                <ArrowRight
                  aria-hidden
                  className="size-[1em] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>
              {RECOVERY.map((item) => (
                <Link key={item.href} href={item.href} className="door">
                  <span className="door-label">{item.label}</span>
                </Link>
              ))}
            </nav>

            <div className="u-ruled" style={{ maxWidth: "var(--m-prose)" }}>
              <p className="kicker">Machine-readable index</p>
              <nav
                aria-label="Machine-readable index"
                className="mono mt-3 flex flex-wrap items-center gap-x-5 gap-y-2"
                style={{ color: "var(--ink-2)" }}
              >
                {MACHINE.map((item) => (
                  <a key={item.href} href={item.href} className="ulink">
                    {item.label}
                  </a>
                ))}
              </nav>
              <p className="mono-s mt-4" style={{ color: "var(--ink-3)" }}>
                Reading this with a script?{" "}
                <a href="/404.md" className="ulink">
                  /404.md
                </a>{" "}
                is this page as Markdown, and any page here answers{" "}
                <code>Accept: text/markdown</code>.
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
