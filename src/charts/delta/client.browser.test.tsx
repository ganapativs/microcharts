import { describe, it, expect } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { Delta } from "./client.js";
import { pointerAway } from "../../test/pointer.js";

const key = (el: HTMLElement, k: string) =>
  el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));

describe("interactive <Delta>", () => {
  it("renders the static delta plus a mount-silent polite live region", async () => {
    const screen = await render(<Delta value={0.12} />);
    const wrap =
      screen.container.querySelector(".mc-delta-live") ?? document.querySelector(".mc-delta-live")!;
    expect(wrap.querySelector('[role="img"]')).not.toBeNull();
    // Mount stays silent so screen readers do not speak on page load.
    expect(wrap.querySelector('[aria-live="polite"]')!.textContent).toBe("");
  });

  it("live region announces on value change; pulses on change", async () => {
    const screen = await render(<Delta value={0.1} />);
    const live = document.querySelector('[aria-live="polite"]')!;
    expect(live.textContent).toBe("");
    await screen.rerender(<Delta value={-0.05} />);
    expect(live.textContent).toBe("Down 5%.");
    expect(document.querySelector('.mc-delta-live[data-pulse="1"]')).not.toBeNull();
  });

  it("live={false} → the live region stays mounted but says nothing", async () => {
    const screen = await render(<Delta value={0.1} live={false} />);
    // The region is the inline-seat host (shared/live-region.tsx), so it must
    // never be unmounted to silence a chart — silence is empty children.
    const region = screen.container.querySelector('[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(region!.textContent).toBe("");
  });

  it("click fires onSelect with the encoded change", async () => {
    const picks: unknown[] = [];
    const screen = await render(<Delta value={0.12} onSelect={(d) => picks.push(d)} />);
    const wrap = screen.container.querySelector(".mc-delta-live") as HTMLElement;
    wrap.click();
    expect(picks).toMatchObject([{ index: 0, value: 0.12 }]);
  });

  it("Enter fires onSelect from the focused wrapper", async () => {
    const picks: unknown[] = [];
    const screen = await render(<Delta value={120} from={100} onSelect={(d) => picks.push(d)} />);
    const wrap = screen.container.querySelector(".mc-delta-live") as HTMLElement;
    expect(wrap.getAttribute("tabindex")).toBe("0");
    wrap.focus();
    key(wrap, "Enter");
    expect(picks).toMatchObject([{ index: 0, value: 0.2 }]);
  });

  // Edge-only `onActive` — shared/interactive.ts; pointerAway() before blur (src/test/pointer.ts).
  it("onActive reports the change once, then null when the active state clears", async () => {
    const seen: unknown[] = [];
    const screen = await render(<Delta value={0.12} onActive={(d) => seen.push(d)} />);
    const wrap = screen.container.querySelector(".mc-delta-live") as HTMLElement;
    // `onActive` alone makes the glyph a tab stop — there is something to report.
    expect(wrap.getAttribute("tabindex")).toBe("0");
    await userEvent.hover(wrap);
    expect(seen.at(-1)).toMatchObject({ index: 0, value: 0.12, formatted: "+12%" });
    wrap.focus(); // already active — must not re-announce
    expect(seen.length).toBe(1);
    // pointerAway before blur — see src/test/pointer.ts (hover+blur order flakes edge counts).
    await pointerAway();
    await expect.poll(() => seen.at(-1)).toBeNull();
    wrap.blur(); // already cleared — must not re-announce
    expect(seen.length).toBe(2);
  });

  it("the focusable wrapper is a styling host, so it keeps the accent ring", async () => {
    const screen = await render(<Delta value={0.12} onSelect={() => {}} />);
    const wrap = screen.container.querySelector(".mc-delta-live") as HTMLElement;
    // styles.css draws the ring on [data-mc-host]:focus-visible; without the
    // attribute a focusable Delta fell back to the UA outline.
    expect(wrap.getAttribute("data-mc-host")).toBe("");
    expect(wrap.getAttribute("tabindex")).toBe("0");
  });

  it("an overflowing ratio reports no reading rather than ∞", async () => {
    const picks: unknown[] = [];
    const screen = await render(
      <Delta value={1} from={Number.MIN_VALUE} onSelect={(d) => picks.push(d)} />,
    );
    const wrap = screen.container.querySelector(".mc-delta-live") as HTMLElement;
    wrap.click();
    expect(picks).toMatchObject([{ index: 0, value: null, formatted: "—" }]);
  });

  it("the decorative form reports nothing", async () => {
    const seen: unknown[] = [];
    const screen = await render(
      <Delta value={0.12} summary={false} onActive={(d) => seen.push(d)} />,
    );
    const wrap = screen.container.querySelector(".mc-delta-live") as HTMLElement;
    await userEvent.hover(wrap);
    expect(wrap.getAttribute("tabindex")).toBeNull();
    expect(seen).toEqual([]);
  });
});
