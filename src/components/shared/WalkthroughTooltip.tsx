import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useThemeClasses } from '../../lib/theme';
import { cn } from '../../lib/utils';
import { X } from '../icons';
import { Button } from '../ui';

interface WalkthroughTooltipProps {
  /** Element ids to point at; the first one on screen wins */
  targets: string[];
  progress: string;
  title: string;
  content: string;
  action: string;
  onAction: () => void;
  onClose: () => void;
  onSkip: () => void;
}

const GAP = 12;
const EDGE = 12;

/** The first target that's really on screen (the phone menu keeps its items just off it) */
function findTarget(ids: string[]): DOMRect | null {
  for (const id of ids) {
    const r = document.getElementById(id)?.getBoundingClientRect();
    if (r && r.width > 0 && r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight) return r;
  }
  return null;
}

const same = (a: DOMRect | null, b: DOMRect | null) =>
  a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);

/** One tip of the guide: dims the page around what it points at, with one button that does the step */
export function WalkthroughTooltip({ targets, progress, title, content, action, onAction, onClose, onSkip }: WalkthroughTooltipProps) {
  const t = useThemeClasses();
  const card = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<DOMRect | null>(null);
  const [size, setSize] = useState({ width: 288, height: 180 });
  const key = targets.join('|');

  useEffect(() => {
    const update = () => {
      const next = findTarget(key.split('|'));
      setTarget((prev) => (same(prev, next) ? prev : next));
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    const interval = setInterval(update, 300); // pages and pictures settle after they load
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      clearInterval(interval);
    };
  }, [key]);

  const shown = !!target;
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shown, onClose]);

  useLayoutEffect(() => {
    const el = card.current;
    if (el) setSize((s) => (s.width === el.offsetWidth && s.height === el.offsetHeight ? s : { width: el.offsetWidth, height: el.offsetHeight }));
  }, [target, title, content]);

  if (!target) return null;

  // Beside the target if there's room, else under it, else above; always on screen
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clamp = (v: number, max: number) => Math.max(EDGE, Math.min(v, max - EDGE));
  const midX = target.left + target.width / 2;
  const midY = target.top + target.height / 2;
  const side = target.right + GAP + size.width + EDGE <= vw && target.left < vw / 3 ? 'right' : target.bottom + GAP + size.height + EDGE <= vh ? 'bottom' : 'top';
  const top = side === 'right' ? clamp(midY - size.height / 2, vh - size.height) : side === 'bottom' ? target.bottom + GAP : Math.max(EDGE, target.top - GAP - size.height);
  const left = side === 'right' ? target.right + GAP : clamp(midX - size.width / 2, vw - size.width);
  const arrow =
    side === 'right'
      ? { left: -6, top: midY - top - 6 }
      : { left: Math.max(16, Math.min(midX - left - 6, size.width - 28)), ...(side === 'bottom' ? { top: -6 } : { bottom: -6 }) };

  const block = 'absolute pointer-events-auto';
  return (
    <>
      {/* The page dimmed, with a hole over the target so it can still be pressed */}
      <div className="fixed inset-0 z-[9998] pointer-events-none overflow-hidden" aria-hidden="true">
        <div className={block} style={{ top: 0, left: 0, right: 0, height: target.top }} />
        <div className={block} style={{ top: target.top, left: 0, width: target.left, height: target.height }} />
        <div className={block} style={{ top: target.top, left: target.right, right: 0, height: target.height }} />
        <div className={block} style={{ top: target.bottom, left: 0, right: 0, bottom: 0 }} />
        <div
          className="absolute rounded-lg"
          style={{ top: target.top, left: target.left, width: target.width, height: target.height, boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.5)' }}
        />
      </div>

      <div
        ref={card}
        role="dialog"
        aria-label={title}
        className={cn('fixed z-[9999] w-72 max-w-[calc(100vw-24px)] rounded-xl border p-4 shadow-xl', t.isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200')}
        style={{ top, left }}
      >
        <span className={cn('absolute h-3 w-3 rotate-45', t.isDark ? 'bg-gray-800' : 'bg-white')} style={arrow} aria-hidden="true" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={cn('absolute right-2 top-2 rounded-lg p-2', t.textTertiary, t.isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100')}
        >
          <X size={16} />
        </button>
        <p className={cn('text-xs font-medium', t.textSecondary)}>{progress}</p>
        <h3 className={cn('mt-1 pr-6 text-base font-semibold', t.text)}>{title}</h3>
        <p className={cn('mt-1 text-sm', t.textSecondary)}>{content}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" onClick={onSkip} className={cn('py-2 text-sm hover:underline', t.textSecondary)}>
            Skip guide
          </button>
          <Button onClick={onAction}>{action}</Button>
        </div>
      </div>
    </>
  );
}
