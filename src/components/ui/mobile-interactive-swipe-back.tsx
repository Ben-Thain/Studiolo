"use client";

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import { NAV_SPRING, iosTapHaptic } from "@/lib/motion/ios";
import { cn } from "@/lib/utils";

const EDGE_PX = 36;
const RELEASE_RATIO = 0.5;
const CORNER_PX = 42;
const VELOCITY_WINDOW_MS = 90;
const CANCEL_FLING_PX_S = 300;

export function MobileInteractiveSwipeBack({
  backHref,
  children,
  className,
}: {
  backHref: string | null;
  children: ReactNode;
  className?: string;
}) {
  const phone = usePhoneViewport();
  const reduce = useReducedMotion();
  const router = useRouter();
  const pathname = usePathname();
  const x = useMotionValue(0);
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const pointerId = useRef<number | null>(null);
  const startX = useRef(0);
  const startY = useRef(0);
  const edgeStart = useRef(false);
  const hapticFired = useRef(false);
  const samples = useRef<{ x: number; t: number }[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const pendingHref = useRef<string | null>(null);

  const progress = useTransform(x, (value) =>
    width > 0 ? Math.min(1, Math.max(0, value / width)) : 0,
  );
  const radius = useTransform(x, (value) => {
    if (value <= 0) return 0;
    return Math.min(CORNER_PX, (value / 16) * CORNER_PX);
  });
  const backdropOpacity = useTransform(progress, (p) => 0.2 * (1 - p));
  const parallaxX = useTransform(x, (value) => (width > 0 ? value * -0.3 : 0));

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth || window.innerWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!backHref) return;
    router.prefetch(backHref);
  }, [backHref, router]);

  useEffect(() => {
    if (!navigating || !pendingHref.current) return;
    if (pathname === pendingHref.current || !backHref) {
      x.set(0);
      setDragging(false);
      setNavigating(false);
      pendingHref.current = null;
      hapticFired.current = false;
    }
  }, [backHref, navigating, pathname, x]);

  const disabledReason = useCallback(() => {
    if (typeof document === "undefined") return true;
    if (document.documentElement.dataset.bloubSheet === "1") return true;
    return false;
  }, []);

  const releaseVelocity = (clientX: number, timeStamp: number) => {
    const list = samples.current;
    list.push({ x: clientX, t: timeStamp });
    const cutoff = timeStamp - VELOCITY_WINDOW_MS;
    while (list.length > 2 && list[0]!.t < cutoff) list.shift();
    if (list.length < 2) return 0;
    const first = list[0]!;
    const last = list[list.length - 1]!;
    const dt = Math.max(1, last.t - first.t);
    return ((last.x - first.x) / dt) * 1000;
  };

  const finishBack = useCallback(
    async (velocityX: number) => {
      if (!backHref) return;
      setNavigating(true);
      pendingHref.current = backHref;
      await animate(x, width, { ...NAV_SPRING, velocity: velocityX });
      router.push(backHref);
    },
    [backHref, router, width, x],
  );

  const snapBack = useCallback(
    (velocityX = 0) => {
      animate(x, 0, { ...NAV_SPRING, velocity: velocityX });
      setDragging(false);
      hapticFired.current = false;
      samples.current = [];
    },
    [x],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!phone || !backHref || navigating) return;
    if (disabledReason()) return;
    if (event.button !== 0) return;
    if (event.clientX > EDGE_PX) return;
    const target = event.target as HTMLElement;
    if (target.closest("textarea, input, select, [data-no-swipe-back]")) return;

    edgeStart.current = true;
    pointerId.current = event.pointerId;
    startX.current = event.clientX;
    startY.current = event.clientY;
    hapticFired.current = false;
    samples.current = [{ x: event.clientX, t: event.timeStamp }];
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!edgeStart.current || pointerId.current !== event.pointerId) return;
    const dx = event.clientX - startX.current;
    const dy = Math.abs(event.clientY - startY.current);
    if (dx <= 0 && !dragging) {
      const resisted = Math.min(0, dx) * 0.35;
      x.set(resisted);
      return;
    }
    if (!dragging && dy > dx) {
      edgeStart.current = false;
      return;
    }
    if (!dragging && dx > 8) setDragging(true);
    const next = Math.max(0, dx);
    x.set(next);
    if (
      width > 0 &&
      !hapticFired.current &&
      next / width >= RELEASE_RATIO
    ) {
      hapticFired.current = true;
      iosTapHaptic(8);
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!edgeStart.current || pointerId.current !== event.pointerId) return;
    edgeStart.current = false;
    pointerId.current = null;
    const dx = x.get();
    const velocityX = releaseVelocity(event.clientX, event.timeStamp);
    if (velocityX < -CANCEL_FLING_PX_S) {
      snapBack(velocityX);
      return;
    }
    const projected = dx + velocityX * 0.2;
    if (width > 0 && (projected >= width * RELEASE_RATIO || dx / width >= RELEASE_RATIO)) {
      void finishBack(Math.max(0, velocityX));
      return;
    }
    snapBack(velocityX);
  };

  const onPointerCancel = () => {
    edgeStart.current = false;
    pointerId.current = null;
    snapBack();
  };

  if (!phone || !backHref) {
    return <div className={className}>{children}</div>;
  }

  if (reduce) {
    return (
      <div className={className}>
        <button
          type="button"
          className="sr-only"
          onClick={() => backHref && router.push(backHref)}
        >
          Back
        </button>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative min-h-0 min-w-0 flex-1 overflow-hidden", className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 bg-[#F2F2F5]"
        style={{ x: parallaxX }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[18] bg-black min-[900px]:hidden"
        style={{ opacity: backdropOpacity }}
      />
      <motion.div
        className={cn(
          "relative z-[19] min-h-0 min-w-0 flex flex-1 flex-col bg-white min-[900px]:z-auto min-[900px]:bg-transparent",
          dragging && "shadow-[-12px_0_40px_-8px_rgba(0,0,0,0.28)]",
        )}
        style={{
          x,
          borderTopLeftRadius: radius,
          borderBottomLeftRadius: radius,
          overflow: dragging ? "clip" : undefined,
          willChange: dragging ? "transform" : undefined,
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}