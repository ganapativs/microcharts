import { collectionMarkdown } from "@/lib/page-mirrors";

export const revalidate = false;
export const dynamic = "force-static";

export function GET() {
  return new Response(collectionMarkdown("frontier") ?? "", {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
