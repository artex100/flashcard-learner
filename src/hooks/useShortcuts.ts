import { useEffect, useRef } from 'react';
import type { ShortcutAction } from '@shared/types';
import { useSettings } from './useSettings';

/** Canonical key string for a KeyboardEvent, e.g. "Space", "Enter", "s", "Ctrl+s", "Shift+ArrowUp". */
export function keyFromEvent(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey && e.key.length > 1) parts.push('Shift');
  let key = e.key === ' ' ? 'Space' : e.key;
  if (key.length === 1) key = key.toLowerCase();
  parts.push(key);
  return parts.join('+');
}

export function keyMatches(binding: string, key: string): boolean {
  return binding.split('|').some((b) => b.trim() === key);
}

export function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

type Handlers = Partial<Record<ShortcutAction, (e: KeyboardEvent) => void>>;

/**
 * Registers global shortcut handlers for the current page. Keys pressed while
 * typing in an input are ignored, except Enter / Escape / Ctrl-combos which
 * still work so "check answer" and "save" feel natural.
 */
export function useShortcuts(handlers: Handlers, enabled = true) {
  const { settings } = useSettings();
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const key = keyFromEvent(e);
      const typing = isTypingTarget(e.target);
      const passThroughWhileTyping = key === 'Enter' || key === 'Escape' || key.startsWith('Ctrl+');
      if (typing && !passThroughWhileTyping) return;
      for (const [action, binding] of Object.entries(settings.shortcuts) as [ShortcutAction, string][]) {
        const h = ref.current[action];
        if (h && keyMatches(binding, key)) {
          e.preventDefault();
          h(e);
          return;
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, settings.shortcuts]);
}

/** Display a binding as pretty key labels */
export function bindingLabels(binding: string): string[] {
  return binding.split('|').map((b) => b.trim()).filter(Boolean);
}
