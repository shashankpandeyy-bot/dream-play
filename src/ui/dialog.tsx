import { useEffect, useRef, useState, type ReactNode } from 'react';

/*
 * Modal plumbing shared by every overlay (how to play, settings, pause, daily dreams).
 * - Focus moves into the dialog on open and returns to where it was on close.
 * - Tab and Shift+Tab cycle inside the top-most dialog only.
 * - Everything outside the dialog is made `inert` (no clicks, no focus, hidden from screen readers),
 *   except elements marked `data-keep-live` such as the app's live region.
 * - Escape closes only the top-most dialog, when it has an `onEscape`. The pause dialog has none on
 *   purpose: GameShell's own Escape shortcut toggles pause, and handling it twice would undo it.
 *   So Pause -> Settings -> Escape closes Settings and leaves the game paused.
 */

const stack: number[] = [];
let nextId = 0;

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Makes every sibling of `el` and of each of its ancestors inert. Returns an undo function. */
function inertOutside(el: HTMLElement) {
  const changed: HTMLElement[] = [];
  for (let node: HTMLElement | null = el; node && node !== document.body; node = node.parentElement) {
    const parent: HTMLElement | null = node.parentElement;
    if (!parent) break;
    for (const sib of Array.from(parent.children) as HTMLElement[]) {
      if (sib === node || sib.inert || sib.hasAttribute('data-keep-live')) continue;
      if (sib.tagName === 'SCRIPT' || sib.tagName === 'STYLE') continue;
      sib.inert = true;
      changed.push(sib);
    }
  }
  return () => changed.forEach((n) => (n.inert = false));
}

function focusables(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
}

export function useDialog(ref: React.RefObject<HTMLElement | null>, onEscape?: () => void) {
  const escRef = useRef(onEscape);
  useEffect(() => {
    escRef.current = onEscape;
  });

  useEffect(() => {
    const id = ++nextId;
    stack.push(id);
    const before = document.activeElement as HTMLElement | null;
    const root = ref.current;
    const restoreInert = root ? inertOutside(root) : () => {};
    if (root) {
      const first = root.querySelector<HTMLElement>('[data-autofocus]') ?? focusables(root)[0];
      first?.focus({ preventScroll: true });
    }
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== id || !ref.current) return;
      if (e.key === 'Escape' && escRef.current) {
        e.preventDefault();
        e.stopImmediatePropagation();
        escRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = focusables(ref.current);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const inside = !!active && ref.current.contains(active);
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    // Capture on window runs before GameShell's bubbling shortcut listener.
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      restoreInert();
      const i = stack.indexOf(id);
      if (i >= 0) stack.splice(i, 1);
      if (before && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, [ref]);
}

export function Dialog({
  label,
  className = '',
  onEscape,
  onBackdrop,
  children,
}: {
  label: string;
  className?: string;
  onEscape?: () => void;
  onBackdrop?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, onEscape);
  return (
    <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-label={label} onClick={onBackdrop}>
      <div className={`sheet glass framed ${className}`} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ motion helpers */

export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Counts from `from` to `to` with an ease-out after `delay` ms. Jumps straight there under reduced motion. */
export function useCountUp(to: number, delay = 0, from = 0, duration = 750) {
  const [v, setV] = useState(() => (reducedMotion() ? to : from));
  useEffect(() => {
    if (reducedMotion()) {
      setV(to);
      return;
    }
    setV(from);
    let raf = 0;
    let start = 0;
    const step = (now: number) => {
      if (!start) start = now;
      const k = Math.min(1, (now - start) / duration);
      const e = 1 - (1 - k) ** 3;
      setV(Math.round(from + (to - from) * e));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    const t = window.setTimeout(() => (raf = requestAnimationFrame(step)), delay);
    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [to, from, delay, duration]);
  return v;
}
