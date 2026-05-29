import { useEffect, useRef } from "react";

/**
 * NORTA custom cursor — desktop only.
 *
 * - Inner gold dot (8px) follows pointer 1:1.
 * - Outer ring (36px) lags via spring (stiffness ~150 / damping ~20 → critical-ish).
 * - On hover over interactive elements the dot shrinks and the ring grows.
 * - On click both scale down briefly.
 * - Hidden under 768px or on touch devices.
 * - Respects prefers-reduced-motion (still works but without spring lag).
 */
export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const supportsHover = window.matchMedia("(hover: hover)").matches;
    const isDesktop = window.innerWidth > 768;
    if (!supportsHover || !isDesktop) return;

    document.documentElement.classList.add("has-custom-cursor");

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Target positions (true pointer location)
    let tx = window.innerWidth / 2;
    let ty = window.innerHeight / 2;
    // Ring positions (spring-following)
    let rx = tx;
    let ry = ty;
    // Spring velocity
    let vx = 0;
    let vy = 0;

    // Critical-ish spring: stiffness 150, damping 20, mass 1.
    const stiffness = 150;
    const damping = 20;
    const mass = 1;
    let last = performance.now();
    let raf = 0;

    let hovering = false;
    let pressing = false;

    const setDot = (x: number, y: number) => {
      if (!dotRef.current) return;
      const scale = pressing ? 0.8 : hovering ? 0 : 1;
      dotRef.current.style.transform = `translate3d(${x - 4}px, ${y - 4}px, 0) scale(${scale})`;
    };
    const setRing = (x: number, y: number) => {
      if (!ringRef.current) return;
      const size = hovering ? 48 : 36;
      const scale = pressing ? 0.8 : 1;
      ringRef.current.style.width = `${size}px`;
      ringRef.current.style.height = `${size}px`;
      ringRef.current.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2}px, 0) scale(${scale})`;
      ringRef.current.style.background = hovering ? "rgba(201,169,110,0.06)" : "transparent";
      ringRef.current.style.opacity = hovering ? "0.7" : "0.35";
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (reduceMotion) {
        rx = tx;
        ry = ty;
      } else {
        const fx = -stiffness * (rx - tx) - damping * vx;
        const fy = -stiffness * (ry - ty) - damping * vy;
        vx += (fx / mass) * dt;
        vy += (fy / mass) * dt;
        rx += vx * dt;
        ry += vy * dt;
      }

      setDot(tx, ty);
      setRing(rx, ry);

      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;

      // Detect hoverable target
      const t = e.target as Element | null;
      hovering = !!t?.closest?.(
        'a, button, [role="button"], input, select, textarea, label, [data-cursor="hover"]'
      );
    };
    const onDown = () => { pressing = true; };
    const onUp   = () => { pressing = false; };
    const onLeave = () => {
      if (dotRef.current)  dotRef.current.style.opacity  = "0";
      if (ringRef.current) ringRef.current.style.opacity = "0";
    };
    const onEnter = () => {
      if (dotRef.current)  dotRef.current.style.opacity  = "0.8";
      if (ringRef.current) ringRef.current.style.opacity = "0.35";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup",   onUp,   { passive: true });
    document.addEventListener("mouseleave", onLeave);
    document.addEventListener("mouseenter", onEnter);
    raf = requestAnimationFrame(tick);

    return () => {
      document.documentElement.classList.remove("has-custom-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup",   onUp);
      document.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("mouseenter", onEnter);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        style={{
          position: "fixed",
          top: 0, left: 0,
          width: 36, height: 36,
          borderRadius: "9999px",
          border: "1px solid #c9a96e",
          opacity: 0.35,
          pointerEvents: "none",
          zIndex: 9999,
          transition: "width 180ms ease, height 180ms ease, background 180ms ease, opacity 180ms ease",
          willChange: "transform",
        }}
      />
      <div
        ref={dotRef}
        aria-hidden="true"
        style={{
          position: "fixed",
          top: 0, left: 0,
          width: 8, height: 8,
          borderRadius: "9999px",
          background: "#c9a96e",
          opacity: 0.8,
          pointerEvents: "none",
          zIndex: 10000,
          transition: "transform 80ms linear",
          willChange: "transform",
        }}
      />
    </>
  );
}
