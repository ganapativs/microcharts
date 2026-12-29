import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { COLLECTIONS, getCollection } from "@/lib/collections";
import type { ChartCollection } from "@/lib/charts/types";
import { CATALOG, SIZE_MARKETING } from "@/lib/docs-facts";
import { OgChartMark } from "@/lib/og-chart-mark";
import { OgShell, ogTitleSize } from "@/lib/og-shell";
import { OG, OG_SIZE } from "@/lib/og-theme";

export const revalidate = false;
export const dynamic = "force-static";
export const contentType = "image/png";

const REPRESENTATIVE_SLUG: Record<ChartCollection | "all", string> = {
  all: "sparkline",
  core: "sparkline",
  decision: "bullet",
  expressive: "moon-phase",
  frontier: "token-confidence",
};

function clip(s: string, n: number) {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  return `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…`;
}

export async function GET(_req: Request, { params }: RouteContext<"/og/charts/[...slug]">) {
  const { slug } = await params;

  // Supports `/og/charts/image.png` (full catalog) and `/og/charts/<collection>/image.png`.
  let eyebrow = `Catalog · ${CATALOG.total} charts`;
  let title = `${CATALOG.total} React microcharts`;
  let blurb = "Every word-sized SVG chart at true size, grouped by the decision it answers.";
  let markSlug = REPRESENTATIVE_SLUG.all;
  let pills = ["4 collections", "0 deps", "RSC-safe"];

  if (slug.length === 1 && slug[0] === "image.png") {
    // defaults above
  } else if (slug.length === 2 && slug[1] === "image.png") {
    const hub = getCollection(slug[0] as ChartCollection);
    if (!hub) notFound();
    const count = CATALOG.collections[hub.key];
    eyebrow = `Collection · ${count} charts`;
    title = hub.label;
    blurb = clip(hub.blurb, 110);
    markSlug = REPRESENTATIVE_SLUG[hub.key];
    pills = [hub.key, `${count} charts`, "@microcharts/react"];
  } else {
    notFound();
  }

  return new ImageResponse(
    <OgShell footerLeft={`Word-sized · ${SIZE_MARKETING} · Accessible`}>
      <div
        style={{
          display: "flex",
          width: "100%",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 32,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
            maxWidth: 480,
            flexShrink: 1,
            justifyContent: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 18,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: OG.accent,
              fontFamily: "monospace",
              fontWeight: 600,
            }}
          >
            {eyebrow}
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontSize: ogTitleSize(title),
              lineHeight: 1.05,
              letterSpacing: "-0.04em",
              fontWeight: 700,
              maxWidth: "100%",
            }}
          >
            {title}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              lineHeight: 1.35,
              color: OG.muted,
              maxWidth: 460,
            }}
          >
            {blurb}
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
            {pills.map((t) => (
              <div
                key={t}
                style={{
                  display: "flex",
                  padding: "8px 14px",
                  borderRadius: 999,
                  border: `1px solid ${OG.rule}`,
                  background: OG.card,
                  fontSize: 15,
                  fontFamily: "monospace",
                }}
              >
                {t}
              </div>
            ))}
          </div>
        </div>
        <OgChartMark slug={markSlug} />
      </div>
    </OgShell>,
    OG_SIZE,
  );
}

export function generateStaticParams() {
  return [{ slug: ["image.png"] }, ...COLLECTIONS.map((c) => ({ slug: [c.key, "image.png"] }))];
}
