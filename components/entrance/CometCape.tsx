"use client";

import { useEffect, useRef } from "react";
import { Emblem } from "@/components/site/Emblem";

/** Flight time from off-screen to the resting position. */
export const COMET_FLIGHT_MS = 3200;

type Pt = { x: number; y: number; t: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; hue: number };

const TRAIL_AGE_MS = 950; // how long a point of the glowing tail lives
const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);

/**
 * The cape flies in from the lower left like a comet, with a tapering gold
 * tail and sparks behind it, then comes to rest upright in the centre.
 * The cape is sized by viewport width (about a third of the page on
 * desktop, larger on phones), capped by height so it never crowds the slogan.
 */
export function CometCape() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const capeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current, cape = capeRef.current;
    if (!wrap || !canvas || !cape) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let W = 0, H = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      W = wrap.clientWidth;
      H = wrap.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const trail: Pt[] = [];
    const sparks: Particle[] = [];
    const start = performance.now();
    let last = start;
    let raf = 0;

    // Quadratic Bézier: lower-left off-screen → sweeping arc → rest point.
    const path = (u: number) => {
      const p0 = { x: -0.18 * W, y: 1.12 * H };
      const p1 = { x: 0.12 * W, y: 0.12 * H };
      const p2 = { x: 0.5 * W, y: 0.38 * H };
      const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
      return {
        x: a * p0.x + b * p1.x + c * p2.x,
        y: a * p0.y + b * p1.y + c * p2.y,
        dx: 2 * (1 - u) * (p1.x - p0.x) + 2 * u * (p2.x - p1.x),
        dy: 2 * (1 - u) * (p1.y - p0.y) + 2 * u * (p2.y - p1.y),
      };
    };

    const frame = (now: number) => {
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      const p = Math.min(1, (now - start) / COMET_FLIGHT_MS);
      const u = easeOutCubic(p);
      const pos = path(u);
      const flying = p < 1;

      // Orientation: the cape's top leads along the path, settling upright on arrival.
      const heading = Math.atan2(pos.dy, pos.dx) + Math.PI / 2;
      const tilt = heading * Math.pow(1 - u, 1.4);
      const capeH = cape.offsetHeight;
      cape.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -50%) rotate(${tilt}rad) scale(${0.55 + 0.45 * u})`;
      cape.style.opacity = String(Math.min(1, p * 4));

      // Tail anchor: the cape's lower tip (behind the direction of travel).
      const back = capeH * 0.36 * (0.55 + 0.45 * u);
      const tx = pos.x - Math.sin(tilt) * back;
      const ty = pos.y + Math.cos(tilt) * back;

      if (flying) {
        trail.push({ x: tx, y: ty, t: now });
        const n = Math.round(6 * (1 - u) + 1);
        for (let i = 0; i < n; i++) {
          const spread = (Math.random() - 0.5) * 0.9;
          const ang = Math.atan2(-pos.dy, -pos.dx) + spread;
          const sp = 20 + Math.random() * 70;
          const max = 0.6 + Math.random() * 0.9;
          sparks.push({ x: tx, y: ty, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: max, max, r: 0.6 + Math.random() * 2.2, hue: Math.random() });
        }
      }
      while (trail.length && now - trail[0].t > TRAIL_AGE_MS) trail.shift();

      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      // Glowing tapered tail: one smooth polygon, widest at the cape and
      // fading to nothing, drawn twice (soft halo, then bright core).
      if (trail.length > 2) {
        const head = trail[trail.length - 1], tailEnd = trail[0];
        const drawTail = (maxW: number, rgb: string, alpha: number, blur: number) => {
          const left: [number, number][] = [], right: [number, number][] = [];
          for (let i = 0; i < trail.length; i++) {
            const a = trail[Math.max(0, i - 1)], b = trail[Math.min(trail.length - 1, i + 1)];
            let nx = -(b.y - a.y), ny = b.x - a.x;
            const len = Math.hypot(nx, ny) || 1;
            nx /= len; ny /= len;
            const k = 1 - (now - trail[i].t) / TRAIL_AGE_MS; // 1 at the cape → 0 at the end
            // Rounded start at the cape (no hard edge), long fade to the end.
            const age = 1 - k;
            const w = (maxW * Math.pow(Math.max(0, k), 1.3) * Math.min(1, Math.sqrt(age / 0.12))) / 2;
            left.push([trail[i].x + nx * w, trail[i].y + ny * w]);
            right.push([trail[i].x - nx * w, trail[i].y - ny * w]);
          }
          const g = ctx.createLinearGradient(head.x, head.y, tailEnd.x, tailEnd.y);
          g.addColorStop(0, `rgba(${rgb},${alpha})`);
          g.addColorStop(0.5, `rgba(${rgb},${alpha * 0.35})`);
          g.addColorStop(1, `rgba(${rgb},0)`);
          ctx.save();
          ctx.shadowColor = `rgba(212,175,55,${alpha})`;
          ctx.shadowBlur = blur;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(left[0][0], left[0][1]);
          for (const [x, y] of left) ctx.lineTo(x, y);
          for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        };
        const width = Math.max(14, capeH * 0.3);
        drawTail(width, "212,175,55", 0.32, 48);
        drawTail(width * 0.35, "255,244,210", 0.85, 12);
      }

      // Sparks.
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vx *= 0.97; s.vy *= 0.97;
        const k = s.life / s.max;
        ctx.fillStyle = s.hue > 0.7 ? `rgba(255,255,255,${0.9 * k})` : `rgba(245,215,122,${0.85 * k})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.4 + 0.6 * k), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      if (flying || trail.length || sparks.length) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div ref={wrapRef} className="absolute inset-0" data-testid="comet-cape">
      <canvas ref={canvasRef} className="absolute inset-0" />
      <div
        ref={capeRef}
        className="absolute left-0 top-0 w-[62vw] max-h-[42vh] max-w-[42vh] opacity-0 will-change-transform sm:w-[40vw] sm:max-h-[58vh] sm:max-w-[58vh]"
        style={{ aspectRatio: "1 / 1" }}
      >
        <Emblem className="cape-glow h-full w-full" />
      </div>
    </div>
  );
}
