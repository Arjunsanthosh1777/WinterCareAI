import { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  opacity: number;
  layer: 0 | 1 | 2;
  crystalline: boolean;
  rotation: number;
  rotSpeed: number;
}

export function SnowfallOverlay({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) return;

    let animationId = 0;
    let width = 0;
    let height = 0;
    let windTarget = 0;
    let windCurrent = 0;
    let flakes: Flake[] = [];

    const createFlake = (randomY: boolean): Flake => {
      const layerRoll = Math.random();
      const layer: 0 | 1 | 2 = layerRoll < 0.5 ? 0 : layerRoll < 0.86 ? 1 : 2;
      const crystalline = layer === 2 && Math.random() < 0.35;

      const radius =
        layer === 0
          ? 0.9 + Math.random() * 1.1
          : layer === 1
          ? 1.7 + Math.random() * 1.6
          : crystalline
          ? 4.2 + Math.random() * 2.5
          : 2.8 + Math.random() * 2.2;

      return {
        x: Math.random() * Math.max(width, 1),
        y: randomY ? Math.random() * Math.max(height, 1) : -12,
        radius,
        speedY:
          layer === 0
            ? 0.25 + Math.random() * 0.25
            : layer === 1
            ? 0.5 + Math.random() * 0.45
            : 0.85 + Math.random() * 0.55,
        speedX: (Math.random() - 0.35) * 0.22,
        swayAmp: layer === 0 ? 0.2 : layer === 1 ? 0.45 : 0.7,
        swayFreq: 0.008 + Math.random() * 0.012,
        phase: Math.random() * Math.PI * 2,
        opacity:
          layer === 0
            ? 0.25 + Math.random() * 0.25
            : layer === 1
            ? 0.45 + Math.random() * 0.3
            : 0.55 + Math.random() * 0.35,
        layer,
        crystalline,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.012,
      };
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = Math.min(110, Math.max(48, Math.floor((width * height) / 9500)));
      flakes = Array.from({ length: targetCount }, () => createFlake(true));
    };

    const drawCrystal = (f: Flake) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rotation);
      ctx.strokeStyle = `rgba(224, 239, 255, ${f.opacity * 0.85})`;
      ctx.lineWidth = 1;
      ctx.lineCap = 'round';
      const r = f.radius;
      for (let i = 0; i < 3; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawSoftFlake = (f: Flake) => {
      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * 1.4);
      grad.addColorStop(0, `rgba(255, 255, 255, ${f.opacity})`);
      grad.addColorStop(0.55, `rgba(224, 239, 255, ${f.opacity * 0.55})`);
      grad.addColorStop(1, 'rgba(224, 239, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius * 1.4, 0, Math.PI * 2);
      ctx.fill();
    };

    let tick = 0;
    const render = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);
      windCurrent += (windTarget - windCurrent) * 0.03;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY;
        f.x +=
          f.speedX +
          windCurrent * (f.layer + 1) * 0.25 +
          Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp;
        f.rotation += f.rotSpeed;

        if (f.y > height + 14) {
          flakes[i] = createFlake(false);
        } else if (f.x > width + 14) {
          f.x = -10;
        } else if (f.x < -14) {
          f.x = width + 10;
        }

        if (f.crystalline) {
          drawCrystal(f);
        } else {
          drawSoftFlake(f);
        }
      }

      animationId = window.requestAnimationFrame(render);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!width) return;
      const normalized = (e.clientX / width - 0.5) * 1.4;
      windTarget = normalized;
    };

    resize();
    animationId = window.requestAnimationFrame(render);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
