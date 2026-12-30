import { source } from "@/lib/source";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { baseOptions } from "@/lib/layout.shared";
import { DocsSidebarChrome } from "@/components/docs-sidebar-chrome";

export default function Layout({ children }: LayoutProps<"/docs">) {
  return (
    <DocsLayout
      tree={source.getPageTree()}
      {...baseOptions()}
      // prefetch=false: with 100+ sidebar links, Link prefetch floods first load
      // with every route's flight payload + chunk graph (~1 MB before idle).
      sidebar={{ tabs: false, prefetch: false, footer: <DocsSidebarChrome /> }}
      themeSwitch={{ enabled: false }}
    >
      {/* Keep DocsPage slots (#nd-toc, #nd-tocnav, <main>) as direct children of
          #nd-docs-layout so Fumadocs' `:has(> &)` layout rules set --fd-toc-width.
          DocsPage owns the <main> landmark and the pages set id="main-content". */}
      {children}
    </DocsLayout>
  );
}
