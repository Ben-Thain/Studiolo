import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSpringBox } from "@/components/sites/ask/spring";

describe("ask spring helper", () => {
  beforeEach(() => {
    let now = 0;
    vi.stubGlobal("performance", {
      now: () => {
        now += 16;
        return now;
      },
    });
    const rafQueue: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
      rafQueue.push(fn);
      return rafQueue.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
    (
      globalThis as { __flushRaf?: () => void }
    ).__flushRaf = () => {
      const fn = rafQueue.shift();
      if (fn) fn(performance.now());
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("settles toward the target box", () => {
    const spring = createSpringBox({ x: 0, y: 0, w: 10, h: 10 });
    spring.setTarget({ x: 100, y: 50, w: 20, h: 30 });
    let last = { x: 0, y: 0, w: 10, h: 10 };
    const flushRaf = (globalThis as { __flushRaf?: () => void }).__flushRaf!;
    spring.tick((box) => {
      last = box;
    });
    for (let i = 0; i < 240; i += 1) flushRaf();
    expect(Math.abs(last.x - 100)).toBeLessThan(2);
    expect(Math.abs(last.y - 50)).toBeLessThan(2);
    expect(Math.abs(last.w - 20)).toBeLessThan(2);
    expect(Math.abs(last.h - 30)).toBeLessThan(2);
    spring.cancel();
  });
});