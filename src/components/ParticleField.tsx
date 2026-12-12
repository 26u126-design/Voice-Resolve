import { useEffect, useRef } from 'react';
import { getStateTheme, type FatigueState } from '../lib/fatigue';

interface ParticleFieldProps {
  currentState: FatigueState;
  isLight: boolean;
  isActiveDrive: boolean;
  christmasMode: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  twinklePhase: number;
  colorIndex: number;
  isSnow: boolean;
}

const FESTIVE_COLORS = ['#FBBF24', '#34D399', '#F87171', '#FFFFFF', '#6ED3CF'];

export function ParticleField({
  currentState,
  isLight,
  isActiveDrive,
  christmasMode,
}: ParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const themeColorRef = useRef<string>(getStateTheme(currentState, isLight).color);
  const speedBoostRef = useRef<number>(isActiveDrive ? 1.45 : 1);
  const christmasRef = useRef<boolean>(christmasMode);
  const isLightRef = useRef<boolean>(isLight);

  themeColorRef.current = getStateTheme(currentState, isLight).color;
  speedBoostRef.current = isActiveDrive ? 1.45 : 1;
  christmasRef.current = christmasMode;
  isLightRef.current = isLight;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const count = 48;
    const particles: Particle[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: 0.22 + Math.random() * 0.45,
      radius: 1.2 + Math.random() * 2.4,
      alpha: 0.22 + Math.random() * 0.5,
      twinklePhase: Math.random() * Math.PI * 2,
      colorIndex: idx % FESTIVE_COLORS.length,
      isSnow: idx % 2 === 0,
    }));

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    let frame = 0;
    const tick = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);
      const baseColor = themeColorRef.current;
      const boost = speedBoostRef.current;
      const pointer = pointerRef.current;
      const isChristmas = christmasRef.current;
      const light = isLightRef.current;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < 14400) {
            const d = Math.sqrt(distSq);
            const force = (1 - d / 120) * 0.7;
            p.vx += (dx / d) * force;
            p.vy += (dy / d) * force;
          }
        }

        if (isChristmas) {
          // Gentle downward snowfall + slight horizontal sway
          p.vx = p.vx * 0.97 + Math.sin(frame * 0.02 + p.twinklePhase) * 0.015;
          p.vy = p.vy * 0.97 + (p.isSnow ? 0.018 : 0.008) * boost;
        } else {
          // Antigravity upward drift
          p.vx *= 0.985;
          p.vy = p.vy * 0.985 - 0.01 * boost;
        }

        p.x += p.vx * boost;
        p.y += p.vy * boost;

        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -12) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;

        const twinkle = isChristmas
          ? 0.65 + 0.35 * Math.sin(frame * 0.05 + p.twinklePhase)
          : 1;

        let drawColor = baseColor;
        if (isChristmas) {
          drawColor = p.isSnow
            ? light
              ? '#94A3B8'
              : '#F8FAFC'
            : FESTIVE_COLORS[p.colorIndex];
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = drawColor;
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.fill();
      }

      if (!isChristmas) {
        ctx.lineWidth = 0.7;
        for (let i = 0; i < particles.length; i += 1) {
          for (let j = i + 1; j < particles.length; j += 1) {
            const a = particles[i];
            const b = particles[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 9000) {
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.strokeStyle = baseColor;
              ctx.globalAlpha = (1 - distSq / 9000) * 0.14;
              ctx.stroke();
            }
          }
        }
      }

      ctx.globalAlpha = 1;
      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
