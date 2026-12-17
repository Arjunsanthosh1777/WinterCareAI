import { useEffect, useRef } from 'react';

interface Ripple {
  x: number;
  y: number;
  startTime: number;
  duration: number;
  maxRadius: number;
  color: string;
}

export function TouchFeedback() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) return;

    let width = 0;
    let height = 0;
    let rafId = 0;
    const ripples: Ripple[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        const elapsed = now - r.startTime;
        const progress = Math.min(1, elapsed / r.duration);

        if (progress >= 1) {
          ripples.splice(i, 1);
          continue;
        }

        // Fast-out cubic easing
        const eased = 1 - Math.pow(1 - progress, 3);
        const radius = 6 + eased * r.maxRadius;
        const alpha = (1 - progress) * 0.45;

        // Soft luminous center bloom
        const grad = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, radius);
        grad.addColorStop(0, `rgba(${r.color}, ${alpha * 0.35})`);
        grad.addColorStop(0.7, `rgba(${r.color}, ${alpha * 0.18})`);
        grad.addColorStop(1, `rgba(${r.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp outer frost ring
        ctx.strokeStyle = `rgba(${r.color}, ${alpha * 0.9})`;
        ctx.lineWidth = 1.6 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Six delicate radial frost glints expanding outward
        const glintDist = radius * 0.85;
        const glintAlpha = (1 - progress) * 0.65;
        ctx.fillStyle = `rgba(255, 255, 255, ${glintAlpha})`;
        for (let k = 0; k < 6; k++) {
          const angle = (k * Math.PI) / 3 + eased * 0.35;
          const gx = r.x + Math.cos(angle) * glintDist;
          const gy = r.y + Math.sin(angle) * glintDist;
          ctx.beginPath();
          ctx.arc(gx, gy, 1.4 * (1 - progress * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (ripples.length > 0) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const interactive = target.closest(
        'button:not(:disabled), a[href], [role="button"]'
      ) as HTMLElement | null;
      if (!interactive) return;

      // Determine contrasting frost tint based on button surface brightness
      const bg = window.getComputedStyle(interactive).backgroundColor;
      const isDarkSurface =
        bg.includes('11, 31, 68') ||
        bg.includes('79, 70, 229') ||
        bg.includes('52, 86, 209') ||
        bg.includes('22, 163, 106');

      ripples.push({
        x: e.clientX,
        y: e.clientY,
        startTime: performance.now(),
        duration: 380,
        maxRadius: 34,
        color: isDarkSurface ? '224, 239, 255' : '52, 86, 209',
      });

      if (!rafId) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('pointerdown', handlePointerDown, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[9999] pointer-events-none select-none"
    />
  );
}
