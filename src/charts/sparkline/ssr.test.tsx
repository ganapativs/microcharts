// @vitest-environment node
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToString } from "react-dom/server";
import { Sparkline } from "./client.js";

describe("interactive <Sparkline> SSR", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("server-renders with zero React useLayoutEffect warnings", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const html = renderToString(<Sparkline data={[4, 6, 5, 9, 7]} title="Revenue" />);
    expect(html).toContain("mc-spark-interactive");
    expect(error).not.toHaveBeenCalled();
  });
});
