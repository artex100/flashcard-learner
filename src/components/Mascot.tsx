import { useEffect, useMemo, useState } from 'react';
import { number, useReducedMotion } from 'motion/react';
import { mascotConfig } from '../assets/mascot/mascot.config';

// Vite resolves every image in the mascot folder at build time.
const discoveredCasual = import.meta.glob('../assets/mascot/casual/*.{png,webp,gif,svg}', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

const discoveredSinging = import.meta.glob('../assets/mascot/singing/*.{png,webp,gif,svg}', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

const discoveredSurpriced = import.meta.glob('../assets/mascot/surpriced/*.{png,webp,gif,svg}', {
  eager: true,
  import: 'default',
}) as Record<string, string>;


function getRandomInt(min: number, max: number): number {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
}


// TODO: Build it so that the mascot refreses every time profile is opened

export function discovered(): Record<string, string> {
  const discoveredList: Record<string, string>[] = [discoveredCasual, discoveredSinging, discoveredSurpriced]
  
  
  var randomInt: number = getRandomInt(0, discoveredList.length);
  console.log(randomInt)


  return discoveredList[randomInt]
}

export const mascotFrames: string[] = Object.keys(discovered())
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  .map((k) => discovered()[k]);

export const hasMascot = mascotFrames.length > 0;

/**
 * Frame-by-frame mascot animation. Frames are stitched together by swapping the
 * image source at `mascotConfig.fps`; all frames are preloaded so the swap is
 * seamless. Pauses when the tab is hidden and holds the first frame under
 * reduced motion. Renders a placeholder until frames are added.
 */
export function Mascot({ className = '' }: { className?: string }) {
  const reduce = useReducedMotion();
  const size = mascotConfig.size;
  const sequence = useMemo(
    () => (mascotConfig.sequence.length ? mascotConfig.sequence.filter((i) => i < mascotFrames.length) : mascotFrames.map((_, i) => i)),
    [],
  );
  const [step, setStep] = useState(0);

  // Preload every frame once
  useEffect(() => {
    for (const src of mascotFrames) {
      const img = new Image();
      img.src = src;
    }
  }, []);

  useEffect(() => {
    if (!hasMascot || reduce || sequence.length < 2) return;
    let timer: number | null = null;
    const start = () => {
      if (timer === null) timer = window.setInterval(() => setStep((s) => (s + 1) % sequence.length), 1000 / mascotConfig.fps);
    };
    const stop = () => {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    start();
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduce, sequence]);

  if (!hasMascot) return <MascotPlaceholder size={size} className={className} />;

  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }}>
      <img
        src={mascotFrames[sequence[step] ?? 0]}
        alt={mascotConfig.alt}
        width={size}
        height={size}
        draggable={false}
        className="size-full select-none object-contain"
        style={{ imageRendering: 'auto' }}
      />
    </div>
  );
}

/** Shown where the mascot will go until frames exist in src/assets/mascot/. */
function MascotPlaceholder({ size, className }: { size: number; className: string }) {
  return (
    <div
      className={`relative grid place-items-center rounded-[2rem] border-2 border-dashed border-brand-300/70 dark:border-brand-500/50 ${className}`}
      style={{
        width: size,
        height: size,
        background: 'radial-gradient(circle at 50% 35%, color-mix(in oklab, var(--color-brand-500) 18%, transparent), transparent 70%)',
      }}
      aria-hidden
      title="Mascot frames go in src/assets/mascot/"
    >
      {/* Simple friendly silhouette so the space reads as "a character lives here" */}
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 100 100" fill="none" className="text-brand-400/70">
        <circle cx="50" cy="42" r="26" stroke="currentColor" strokeWidth="4" strokeDasharray="6 5" />
        <circle cx="40" cy="38" r="3.5" fill="currentColor" />
        <circle cx="60" cy="38" r="3.5" fill="currentColor" />
        <path d="M40 50c4 5 16 5 20 0" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <path d="M22 92c4-16 16-24 28-24s24 8 28 24" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 5" />
      </svg>
      <span className="text-muted absolute bottom-3 text-[10px] font-semibold uppercase tracking-wider">mascot</span>
    </div>
  );
}
