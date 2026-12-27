"use client";

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import { IOS_SNAPPY_SPRING } from "@/lib/motion/ios";
import { mobileHaptic } from "@/lib/motion/haptics";
import { cn } from "@/lib/utils";

const EDGE_PX = 36;
const RELEASE_RATIO = 0.35;
const CORNER_PX = 40;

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
  const x = useMotionValue(0);
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const pointerId = useRef<number | null>(null);
  const startX = useRef(0);
  const startY = useRef(0);
  const edgeStart = useRef(false);
  const hapticFired = useRef(false);
  const lastMoveX = useRef(0);
  const lastMoveT = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const progress = useTransform(x, (value) =>
    width > 0 ? Math.min(1, Math.max(0, value / width)) : 0,
  );
  const radius = useTransform(progress, (p) => p * CORNER_PX);
  const backdropOpacity = useTransform(progress, (p) => p * 0.42);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth || window.innerWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const disabledReason = useCallback(() => {
    if (typeof document === "undefined") return true;
    if (document.documentElement.dataset.bloubSheet === "1") return true;
    return false;
  }, []);

  const finishBack = useCallback(async () => {
    if (!backHref) return;
    await animate(x, width, { ...IOS_SNAPPY_SPRING, stiffness: 380 });
    router.push(backHref);
    x.set(0);
    setDragging(false);
  }, [backHref, router, width, x]);

  const snapBack = useCallback(() => {
    animate(x, 0, IOS_SNAPPY_SPRING);
    setDragging(false);
    hapticFired.current = false;
  }, [x]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!phone || !backHref || reduce) return;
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
    lastMoveX.current = event.clientX;
    lastMoveT.current = event.timeStamp;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!edgeStart.current || pointerId.current !== event.pointerId) return;
    const dx = event.clientX - startX.current;
    const dy = Math.abs(event.clientY - startY.current);
    if (dx <= 0 && !dragging) return;
    if (!dragging && dy > dx) {
      edgeStart.current = false;
      return;
    }
    if (!dragging && dx > 8) setDragging(true);
    const next = Math.max(0, dx);
    x.set(next);
    lastMoveX.current = event.clientX;
    lastMoveT.current = event.timeStamp;
    if (
      width > 0 &&
      !hapticFired.current &&
      next / width >= RELEASE_RATIO
    ) {
      hapticFired.current = true;
      mobileHaptic(8);
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!edgeStart.current || pointerId.current !== event.pointerId) return;
    edgeStart.current = false;
    pointerId.current = null;
    const dx = x.get();
    const dt = Math.max(1, event.timeStamp - lastMoveT.current);
    const velocityX = (event.clientX - lastMoveX.current) / dt;
    const fling = velocityX > 0.65;
    if (width > 0 && (dx / width >= RELEASE_RATIO || fling)) {
      void finishBack();
      return;
    }
    snapBack();
  };

  const onPointerCancel = () => {
    edgeStart.current = false;
    pointerId.current = null;
    snapBack();
  };

  if (!phone || !backHref || reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative min-h-0 min-w-0 flex-1", className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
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
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}