export type SpringBox = {
  x: number;
  y: number;
  w: number;
  h: number;
};

type SpringOptions = {
  k?: number;
  c?: number;
  settle?: number;
};

const KEYS: (keyof SpringBox)[] = ["x", "y", "w", "h"];

/**
 * Simple damped spring stepped with requestAnimationFrame (k=300, c=32, 0.5px settle).
 */
export function createSpringBox(
  initial: SpringBox,
  options?: SpringOptions,
): {
  setTarget: (next: SpringBox) => void;
  tick: (onFrame: (value: SpringBox) => void) => void;
  cancel: () => void;
  read: () => SpringBox;
} {
  const k = options?.k ?? 300;
  const c = options?.c ?? 32;
  const settle = options?.settle ?? 0.5;

  const value: SpringBox = { ...initial };
  let target: SpringBox = { ...initial };
  const velocity: SpringBox = { x: 0, y: 0, w: 0, h: 0 };
  let rafId = 0;
  let last = 0;

  function setTarget(next: SpringBox) {
    target = next;
  }

  function read() {
    return { ...value };
  }

  function cancel() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function tick(onFrame: (value: SpringBox) => void) {
    const step = (now: number) => {
      const dt = Math.min(0.032, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      let moving = false;
      for (const key of KEYS) {
        const displacement = value[key] - target[key];
        const force = -k * displacement - c * velocity[key];
        velocity[key] += force * dt;
        value[key] += velocity[key] * dt;
        if (
          Math.abs(value[key] - target[key]) > settle ||
          Math.abs(velocity[key]) > settle
        ) {
          moving = true;
        }
      }
      onFrame(read());
      if (moving) rafId = requestAnimationFrame(step);
      else rafId = 0;
    };
    if (!rafId) {
      last = performance.now();
      rafId = requestAnimationFrame(step);
    }
  }

  return { setTarget, tick, cancel, read };
}