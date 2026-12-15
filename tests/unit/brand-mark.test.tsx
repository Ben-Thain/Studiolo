// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BrandMark } from "@/components/brand/brand-mark";
import {
  BRAND_GAP_EM,
  BRAND_GAP_UNITS,
  SYMBOL_SMALL_PATH,
  SYMBOL_WIDTH,
  WORDMARK_X,
} from "@/components/brand/brand-paths";
import { StudioloCredit } from "@/components/ui/credit";

describe("BrandMark", () => {
  afterEach(cleanup);

  it("renders lockup with accessible name and default geometry", () => {
    render(<BrandMark />);
    const svg = screen.getByRole("img", { name: "Studiolo" });
    expect(svg.getAttribute("viewBox")).toBe("0 -1514 8639 1539");
    expect(Number(svg.getAttribute("width"))).toBeCloseTo(75.93, 1);
  });

  it("clamps lockup size to at least 16", () => {
    render(<BrandMark size={12} />);
    const svg = screen.getByRole("img", { name: "Studiolo" });
    expect(Number(svg.getAttribute("width"))).toBeCloseTo(
      (16 * 8639) / 2048,
      1,
    );
  });

  it("exposes the gap token in path geometry", () => {
    expect(WORDMARK_X).toBe(SYMBOL_WIDTH + BRAND_GAP_UNITS - 69);
    expect(BRAND_GAP_EM).toBeCloseTo(0.206, 3);
  });

  it("renders symbol sizes with the correct viewBox", () => {
    const { rerender } = render(<BrandMark variant="symbol" size={16} />);
    let svg = screen.getByRole("img", { name: "Studiolo" });
    expect(svg.getAttribute("viewBox")).toBe("0 0 16 16");

    rerender(<BrandMark variant="symbol" size={64} />);
    svg = screen.getByRole("img", { name: "Studiolo" });
    expect(svg.getAttribute("viewBox")).toBe("0 -1514 1200 1514");
  });

  it("marks decorative symbols hidden from accessibility", () => {
    const { container } = render(
      <BrandMark variant="symbol" size={16} decorative />,
    );
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("role")).toBeNull();
  });

  it("includes the favicon path constant for live-icon guards", () => {
    expect(SYMBOL_SMALL_PATH.length).toBeGreaterThan(10);
  });
});

describe("StudioloCredit", () => {
  it("keeps the credit link name and shows a decorative mark", () => {
    render(<StudioloCredit href="https://example.test" />);
    const link = screen.getByRole("link", { name: "Made with Studiolo" });
    expect(link.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
  });
});
