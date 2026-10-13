import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

interface Props {
  value: number; // 0..1
  correct: number;
  total: number;
  /** Show the "x / y" pill riding the fill edge */
  showLabel?: boolean;
  size?: 'sm' | 'lg';
  suffix?: string;
  /** Spit sparks from the fill tip while it moves and burst when it reaches 100% (off under reduced motion) */
  particles?: boolean;
}

const FILL_SPRING = { type: 'spring', duration: 0.9, bounce: 0.12 } as const;

/**
 * How far the particle canvas bleeds past the track (px). Horizontal bleed stays
 * inside a card's padding + page gutter so it never adds horizontal scroll.
 */
const BLEED = { x: 40, y: 96 };
const GRAVITY = 700; // px/s²
const DRAG = 3; // 1/s
const SPARK_COLORS = ['#7c21d9', '#a35ee9', '#f472b6', '#ec4899'];
const BURST_COLORS = ['#7c21d9', '#a35ee9', '#ec4899', '#f59e0b', '#10b981'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number; // seconds left
  ttl: number; // seconds total
  r: number;
  color: string;
  shape: 'dot' | 'flake';
  rot: number;
  spin: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];

/**
 * Tiny canvas particle system drawn over the track. The rAF loop only runs
 * while something is alive, so an idle bar costs nothing.
 */
function createParticleField(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const particles: Particle[] = [];
  let raf = 0;
  let last = 0;
  let w = 0;
  let h = 0;
  /** Track size in CSS px; the canvas is BLEED larger on every side */
  const track = { w: 0, h: 0 };

  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    track.w = Math.max(0, w - BLEED.x * 2);
    track.h = Math.max(0, h - BLEED.y * 2);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); // clamped so a backgrounded tab doesn't teleport particles
    last = now;
    const decay = Math.exp(-DRAG * dt);
    ctx.clearRect(0, 0, w, h);
    let alive = 0;
    for (const q of particles) {
      q.life -= dt;
      if (q.life <= 0) continue;
      particles[alive++] = q;
      q.vx *= decay;
      q.vy = q.vy * decay + GRAVITY * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.rot += q.spin * dt;
      const t = q.life / q.ttl; // 1 → 0
      // Hold, then fade over the last 40% of life; soft-clip near the canvas edge instead of a hard cut
      const edge = Math.min(q.x, w - q.x, q.y, h - q.y) / 16;
      ctx.globalAlpha = Math.max(0, Math.min(1, t * 2.5, edge));
      ctx.fillStyle = q.color;
      if (q.shape === 'dot') {
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r * (0.35 + 0.65 * t), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.rot);
        ctx.fillRect(-q.r, -q.r / 2, q.r * 2, q.r);
        ctx.restore();
      }
    }
    particles.length = alive;
    ctx.globalAlpha = 1;
    raf = alive ? requestAnimationFrame(tick) : 0;
  };
  const start = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  /** Canvas coords of the fill tip for progress `p` (0..1) */
  const tip = (p: number) => ({ x: BLEED.x + Math.max(0, Math.min(1, p)) * track.w, y: BLEED.y + track.h / 2 });

  return {
    track,
    /** Sparks scattered along the tip's path this frame, thrown slightly ahead of the direction of travel */
    spark(from: number, to: number, count: number) {
      const a = tip(from);
      const b = tip(to);
      const dir = to >= from ? 1 : -1;
      for (let i = 0; i < count; i++) {
        const ang = rand(-Math.PI, Math.PI);
        const speed = rand(40, 160);
        const ttl = rand(0.35, 0.7);
        particles.push({
          x: a.x + (b.x - a.x) * Math.random(),
          y: a.y,
          vx: Math.cos(ang) * speed + dir * 40,
          vy: Math.sin(ang) * speed - 40,
          life: ttl,
          ttl,
          r: rand(1.2, 2.6),
          color: pick(SPARK_COLORS),
          shape: 'dot',
          rot: 0,
          spin: 0,
        });
      }
      start();
    },
    /** Celebration at 100%: a fountain of dots and confetti flakes arcing back over the bar */
    burst(p: number) {
      const { x, y } = tip(p);
      for (let i = 0; i < 40; i++) {
        const ang = rand(-Math.PI * 0.95, -Math.PI * 0.05); // upward half only
        const speed = rand(100, 300);
        const flake = Math.random() < 0.4;
        const ttl = rand(0.6, 1.1);
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * speed - 60,
          vy: Math.sin(ang) * speed - 60,
          life: ttl,
          ttl,
          r: flake ? rand(2.5, 4) : rand(1.6, 3.2),
          color: pick(BURST_COLORS),
          shape: flake ? 'flake' : 'dot',
          rot: rand(0, Math.PI),
          spin: rand(-12, 12),
        });
      }
      start();
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}

/**
 * Animated progress bar. Fills from 0 to `value` with a spring on mount so
 * opening a project page shows the progress "arriving". With `particles`, the
 * fill tip throws sparks while it moves and bursts when it lands on 100%.
 */
export function ProgressBar({ value, correct, total, showLabel = true, size = 'lg', suffix, particles = false }: Props) {
  const reduce = useReducedMotion();
  const pct = Math.max(0, Math.min(1, value)) * 100;
  const [shown, setShown] = useState(0);
  const showParticles = particles && !reduce;

  // The fill lives in a motion value so the emitter can read the tip position every frame
  const progress = useMotionValue(reduce ? pct / 100 : 0);
  const fillTransform = useTransform(progress, (p) => `scaleX(${p})`);
  const labelLeft = useTransform(progress, (p) => `clamp(2.75rem, ${p * 100}%, calc(100% - 2.75rem))`);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<ReturnType<typeof createParticleField>>(null);
  const prevRef = useRef(progress.get());
  const targetRef = useRef(pct);
  const burstDone = useRef(false);

  useEffect(() => {
    if (!showParticles || !canvasRef.current) return;
    const field = createParticleField(canvasRef.current);
    fieldRef.current = field;
    return () => {
      field?.destroy();
      fieldRef.current = null;
    };
  }, [showParticles]);

  useEffect(() => {
    targetRef.current = pct;
    burstDone.current = false;
    const controls = animate(progress, pct / 100, reduce ? { duration: 0 } : FILL_SPRING);
    return () => controls.stop();
  }, [pct, reduce, progress]);

  useMotionValueEvent(progress, 'change', (p) => {
    const from = prevRef.current;
    prevRef.current = p;
    const field = fieldRef.current;
    if (!field) return;
    // Emission scales with tip speed, so the trail tapers off as the spring settles
    const count = Math.min(5, Math.round((Math.abs(p - from) * field.track.w) / 4));
    if (count > 0) field.spark(from, p, count);
    if (targetRef.current >= 100 && p >= 0.99 && !burstDone.current) {
      burstDone.current = true;
      field.burst(p);
    }
  });

  // Count the label up alongside the fill
  useEffect(() => {
    if (reduce) {
      setShown(correct);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const dur = 900;
    const from = shown;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(from + (correct - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [correct, reduce]);

  const h = size === 'lg' ? 'h-4' : 'h-2';
  return (
    <div className="relative">
      <div
        className={`${h} w-full overflow-hidden rounded-full`}
        style={{ background: 'color-mix(in oklab, var(--color-brand-500) 12%, var(--border))' }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={correct}
      >
        <motion.div
          className="h-full rounded-full"
          style={{
            transform: fillTransform,
            transformOrigin: 'left center',
            backgroundImage:
              'linear-gradient(90deg, var(--color-brand-600), var(--color-brand-400) 70%, var(--color-accent-400))',
            backgroundSize: '200% 100%',
          }}
        />
      </div>
      {showParticles && (
        <canvas
          ref={canvasRef}
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            top: -BLEED.y,
            left: -BLEED.x,
            width: `calc(100% + ${BLEED.x * 2}px)`,
            height: `calc(100% + ${BLEED.y * 2}px)`,
          }}
        />
      )}
      {showLabel && (
        <motion.div className="pointer-events-none absolute -top-8 whitespace-nowrap" style={{ left: labelLeft }}>
          <span
            className="chip translate-x-[-50%] font-semibold tabular-nums shadow-sm"
            style={{ background: 'var(--bg-elev)', border: '1px solid var(--border)' }}
          >
            {shown} / {total}
            {suffix ? ` ${suffix}` : ''}
          </span>
        </motion.div>
      )}
    </div>
  );
}
