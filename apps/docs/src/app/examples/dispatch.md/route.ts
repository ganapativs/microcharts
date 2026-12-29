import { exampleMarkdown } from "@/lib/page-mirrors";

export const revalidate = false;
export const dynamic = "force-static";

export function GET() {
  return new Response(exampleMarkdown("dispatch") ?? "", {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
