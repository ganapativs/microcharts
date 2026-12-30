import { collectionMarkdown } from "@/lib/page-mirrors";

export const revalidate = false;
export const dynamic = "force-static";

export function GET() {
  return new Response(collectionMarkdown("expressive") ?? "", {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
