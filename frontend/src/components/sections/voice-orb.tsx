"use client";

import * as React from "react";

export type VoiceOrbState = "idle" | "connecting" | "listening" | "speaking";

type VoiceOrbProps = {
  state?: VoiceOrbState;
  level?: number;
  statusLabel?: string;
  onClick?: () => void;
};

const RIBBONS = [
  { color: "#38BDF8", alpha: 0.95, speed: 1.55, amp: 13, freq: 2.3, phase: 0.0, width: 2.8 },
  { color: "#F59E0B", alpha: 0.9, speed: -1.15, amp: 11, freq: 3.1, phase: 1.9, width: 2.4 },
  { color: "#A78BFA", alpha: 0.88, speed: 1.85, amp: 15, freq: 1.9, phase: 3.7, width: 2.4 },
  { color: "#E0F2FE", alpha: 0.72, speed: -0.85, amp: 8, freq: 2.7, phase: 5.1, width: 1.5 },
];

export function VoiceOrb({
  state = "idle",
  level = 0,
  statusLabel = "AI Receptionist: Active",
  onClick,
}: VoiceOrbProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const liveRef = React.useRef({ state, level });

  React.useEffect(() => {
    liveRef.current = {
      state,
      level: Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0)),
    };
  }, [state, level]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let lastTime = performance.now();
    let time = 0;
    let smoothLevel = 0;

    const sizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    const draw = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      sizeCanvas();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      if (!w || !h) {
        if (!document.hidden) raf = requestAnimationFrame(draw);
        return;
      }

      const current = liveRef.current;
      const targetLevel =
        current.state === "idle"
          ? 0.08 + 0.04 * Math.sin(time * 1.4)
          : current.state === "connecting"
            ? 0.28 + 0.12 * Math.sin(time * 5.2)
            : Math.max(0.2, current.level);

      smoothLevel += (targetLevel - smoothLevel) * (1 - Math.exp(-10 * dt));
      if (!reduceMotion) {
        const speedMult =
          current.state === "speaking"
            ? 2.0
            : current.state === "listening"
              ? 1.45
              : current.state === "connecting"
                ? 2.2
                : 0.78;
        time += dt * speedMult;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const baseR = Math.min(w, h) * 0.37;
      const r = baseR * (1 + smoothLevel * 0.065);

      // Soft atmospheric ambient glow
      const halo = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 1.42);
      halo.addColorStop(0, "rgba(56, 189, 248, 0.14)");
      halo.addColorStop(0.55, "rgba(139, 92, 246, 0.08)");
      halo.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.42, 0, Math.PI * 2);
      ctx.fill();

      // Audio-reactive outer concentric pulse rings
      const ringCount = 3;
      for (let i = 0; i < ringCount; i++) {
        const wave = (time * 0.42 + i / ringCount) % 1;
        const expand =
          current.state === "idle"
            ? wave * 0.14
            : wave * (0.24 + smoothLevel * 0.24);
        const ringR = r * (1.03 + expand);
        const ringAlpha =
          (current.state === "idle" ? 0.16 : 0.38) *
          (1 - wave) *
          (0.65 + smoothLevel * 0.5);
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle =
          i === 0
            ? `rgba(56, 189, 248, ${ringAlpha.toFixed(3)})`
            : i === 1
              ? `rgba(245, 158, 11, ${(ringAlpha * 0.85).toFixed(3)})`
              : `rgba(167, 139, 250, ${ringAlpha.toFixed(3)})`;
        ctx.lineWidth = 1.2 + smoothLevel * 1.1;
        ctx.stroke();
      }

      // Translucent crystal glass sphere (transparent center so background reception room shows through)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      // Glass edge vignette + light upper dome reflection (kept translucent!)
      const sphereGlass = ctx.createRadialGradient(
        cx - r * 0.22,
        cy - r * 0.26,
        r * 0.12,
        cx,
        cy,
        r,
      );
      sphereGlass.addColorStop(0, "rgba(255, 255, 255, 0.22)");
      sphereGlass.addColorStop(0.55, "rgba(15, 30, 56, 0.28)");
      sphereGlass.addColorStop(0.86, "rgba(9, 22, 46, 0.52)");
      sphereGlass.addColorStop(1, "rgba(9, 30, 66, 0.72)");
      ctx.fillStyle = sphereGlass;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Subtle inner cyan/gold tint on active state
      const innerTint = ctx.createRadialGradient(
        cx + Math.cos(time * 0.9) * r * 0.22,
        cy + Math.sin(time * 0.7) * r * 0.15,
        0,
        cx,
        cy,
        r * 0.85,
      );
      innerTint.addColorStop(0, "rgba(56, 189, 248, 0.16)");
      innerTint.addColorStop(0.7, "rgba(139, 92, 246, 0.06)");
      innerTint.addColorStop(1, "rgba(9, 30, 66, 0)");
      ctx.fillStyle = innerTint;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Glowing horizontal cyan, gold, and violet 3D waveform ribbons
      const ribbonGain =
        current.state === "idle"
          ? 0.42
          : current.state === "connecting"
            ? 0.75
            : 0.9 + smoothLevel * 1.45;

      RIBBONS.forEach((ribbon, idx) => {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.beginPath();
        const steps = 72;
        for (let s = 0; s <= steps; s++) {
          const u = (s / steps) * 2 - 1;
          const x = cx + u * r * 0.98;
          const envelope = Math.pow(Math.max(0, 1 - u * u), 0.58);
          const arch = Math.sin(u * Math.PI * 0.9 + time * 0.45 + idx) * (r * 0.05);
          const waveY =
            Math.sin(u * Math.PI * ribbon.freq + time * ribbon.speed + ribbon.phase) *
            ribbon.amp *
            ribbonGain *
            envelope;
          const harmY =
            Math.cos(u * Math.PI * (ribbon.freq + 1.2) - time * (ribbon.speed * 0.75)) *
            (ribbon.amp * 0.36) *
            ribbonGain *
            envelope;
          const y = cy + arch + waveY + harmY;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.shadowColor = ribbon.color;
        ctx.shadowBlur = 14 + smoothLevel * 10;
        ctx.strokeStyle = ribbon.color;
        ctx.globalAlpha = ribbon.alpha;
        ctx.lineWidth = ribbon.width + smoothLevel * 1.2;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.restore();
      });

      // Top-left glass crescent highlight
      const spec = ctx.createRadialGradient(
        cx - r * 0.25,
        cy - r * 0.46,
        r * 0.04,
        cx - r * 0.25,
        cy - r * 0.46,
        r * 0.58,
      );
      spec.addColorStop(0, "rgba(255, 255, 255, 0.48)");
      spec.addColorStop(0.55, "rgba(255, 255, 255, 0.12)");
      spec.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = spec;
      ctx.beginPath();
      ctx.ellipse(
        cx - r * 0.2,
        cy - r * 0.44,
        r * 0.52,
        r * 0.22,
        -0.35,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      ctx.restore();

      // Delicate crystalline glass rim
      const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      rim.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      rim.addColorStop(0.42, "rgba(255, 255, 255, 0.42)");
      rim.addColorStop(0.76, "rgba(56, 189, 248, 0.48)");
      rim.addColorStop(1, "rgba(255, 255, 255, 0.72)");
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      if (!document.hidden && !reduceMotion) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);

    const onVisibility = () => {
      if (!document.hidden && !raf && !reduceMotion) {
        lastTime = performance.now();
        raf = requestAnimationFrame(draw);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const dotColor =
    state === "speaking"
      ? "bg-[#38BDF8]"
      : state === "listening"
        ? "bg-[#10B981]"
        : state === "connecting"
          ? "bg-[#F59E0B]"
          : "bg-[#10B981]";

  return (
    <div className="relative flex flex-col items-center justify-center">
      <button
        type="button"
        suppressHydrationWarning
        onClick={onClick}
        aria-label={statusLabel}
        className="group relative flex size-[224px] cursor-pointer items-center justify-center rounded-full backdrop-blur-[1.5px] focus-visible:ring-3 focus-visible:ring-[#1668E3]/40 focus-visible:outline-none sm:size-[252px]"
      >
        <canvas ref={canvasRef} className="block size-full" aria-hidden />
      </button>

      <div
        role="status"
        aria-live="polite"
        className="-mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#091E42]/92 px-4 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-[0_14px_30px_-10px_rgba(9,30,66,0.7)] backdrop-blur-md"
      >
        <span>{statusLabel}</span>
        <span
          aria-hidden
          className={`size-2 shrink-0 rounded-full ${dotColor} ${
            state !== "idle" ? "animate-pulse" : ""
          }`}
        />
      </div>
    </div>
  );
}
