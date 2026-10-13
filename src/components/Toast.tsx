import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from './Icons';

type Kind = 'success' | 'error';
interface Toast {
  id: number;
  kind: Kind;
  text: string;
  leaving?: boolean;
}

const Ctx = createContext<(text: string, kind?: Kind) => void>(() => {});
export const useToast = () => useContext(Ctx);

let seq = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<number, number>());

  const remove = useCallback((id: number) => {
    setToasts((ts) => ts.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 200);
  }, []);

  const push = useCallback(
    (text: string, kind: Kind = 'success') => {
      const id = ++seq;
      setToasts((ts) => [...ts.slice(-3), { id, kind, text }]);
      timers.current.set(id, window.setTimeout(() => remove(id), kind === 'error' ? 6000 : 3200));
    },
    [remove],
  );

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach((h) => clearTimeout(h));
  }, []);

  return (
    <Ctx.Provider value={push}>
      {children}
      {createPortal(
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="toast pointer-events-auto surface flex max-w-md items-center gap-3 px-4 py-3 text-sm"
            data-leaving={t.leaving || undefined}
          >
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full text-white ${
                t.kind === 'error' ? 'bg-rose-500' : 'bg-emerald-500'
              }`}
            >
              {t.kind === 'error' ? <X width={14} height={14} /> : <Check width={14} height={14} />}
            </span>
            <span>{t.text}</span>
          </div>
        ))}
      </div>,
      document.body,
      )}
      <style>{`
        .toast { opacity: 1; transform: translateY(0); transition: opacity 200ms var(--ease-out-strong), transform 260ms var(--ease-out-strong); }
        @starting-style { .toast { opacity: 0; transform: translateY(100%); } }
        .toast[data-leaving] { opacity: 0; transform: translateY(100%); transition-duration: 180ms; }
        @media (prefers-reduced-motion: reduce) { .toast, .toast[data-leaving] { transform: none; } @starting-style { .toast { transform: none; } } }
      `}</style>
    </Ctx.Provider>
  );
}
