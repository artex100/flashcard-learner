import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ThemeToggle } from './ThemeToggle';
import { useT } from '../i18n';
import { Layers, Settings, User } from './Icons';

export function Layout() {
  const { t } = useT();
  const location = useLocation();
  const reduce = useReducedMotion();

  const nav = [
    { to: '/', label: t('nav.projects'), icon: Layers, end: true },
    { to: '/profile', label: t('nav.profile'), icon: User },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line backdrop-blur-md" style={{ background: 'color-mix(in oklab, var(--bg) 80%, transparent)' }}>
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight">
            <span className="grid size-8 place-items-center rounded-lg text-white shadow-glow" style={{ backgroundImage: 'linear-gradient(135deg, var(--color-brand-500), var(--color-accent-500))' }}>
              <Layers width={17} height={17} />
            </span>
            <span className="hidden sm:inline">{t('app.name')}</span>
          </NavLink>
          <nav className="ml-auto flex items-center gap-1">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `pressable flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-brand-500/12 text-brand-600 dark:text-brand-200' : 'text-muted hover:text-(--fg)'
                  }`
                }
              >
                <Icon width={18} height={18} />
                <span className="hidden sm:inline">{label}</span>
              </NavLink>
            ))}
            <div className="ml-2">
              <ThemeToggle />
            </div>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {/* Entrance-only transition: an exit phase would keep a stale copy of the outgoing page mounted. */}
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, transform: reduce ? 'none' : 'translateY(6px)' }}
          animate={{ opacity: 1, transform: 'translateY(0px)' }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
}
