import { useEffect, useRef } from 'react';

export interface WheelOption<T extends number> {
  value: T;
  label: string;
}

interface WheelPickerProps<T extends number> {
  options: WheelOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

const ITEM_HEIGHT = 42;

export function WheelPicker<T extends number>({
  options,
  value,
  onChange,
  className = '',
}: WheelPickerProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isProgrammaticScroll = useRef(false);
  const dragState = useRef<{ startY: number; startScrollTop: number; dragging: boolean } | null>(null);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => Math.abs(o.value - value) < 0.001)
  );

  // Sync scroll position when external value changes
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const targetTop = selectedIndex * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      isProgrammaticScroll.current = true;
      el.scrollTo({ top: targetTop, behavior: 'auto' });
      window.setTimeout(() => {
        isProgrammaticScroll.current = false;
      }, 60);
    }
  }, [selectedIndex]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || isProgrammaticScroll.current) return;
    const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
    const clamped = Math.max(0, Math.min(options.length - 1, idx));
    const opt = options[clamped];
    if (opt && Math.abs(opt.value - value) >= 0.001) {
      onChange(opt.value);
    }
  };

  const scrollToIndex = (idx: number) => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
  };

  return (
    <div className={`relative w-full select-none ${className}`} style={{ height: ITEM_HEIGHT * 3 }}>
      {/* Center selection highlight pill */}
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-xl bg-neutral-100 dark:bg-neutral-800/90"
        style={{ height: ITEM_HEIGHT }}
      />

      {/* Top & bottom fade masks */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white dark:from-[#0D0F12] to-transparent z-10" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white dark:from-[#0D0F12] to-transparent z-10" />

      {/* Scrollable snap list */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        onMouseDown={(e) => {
          const el = containerRef.current;
          if (!el) return;
          dragState.current = {
            startY: e.clientY,
            startScrollTop: el.scrollTop,
            dragging: true,
          };
        }}
        onMouseMove={(e) => {
          const el = containerRef.current;
          if (!el || !dragState.current?.dragging) return;
          const dy = e.clientY - dragState.current.startY;
          el.scrollTop = dragState.current.startScrollTop - dy;
        }}
        onMouseUp={() => {
          dragState.current = null;
        }}
        onMouseLeave={() => {
          dragState.current = null;
        }}
        className="relative z-0 h-full overflow-y-auto no-scrollbar snap-y snap-mandatory touch-pan-y cursor-grab active:cursor-grabbing"
        style={{
          paddingTop: ITEM_HEIGHT,
          paddingBottom: ITEM_HEIGHT,
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {options.map((opt, idx) => {
          const isSelected = idx === selectedIndex;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                scrollToIndex(idx);
              }}
              className={`w-full flex items-center justify-center snap-center transition-all duration-150 ${
                isSelected
                  ? 'text-[17px] font-bold text-neutral-900 dark:text-white scale-105'
                  : 'text-sm font-medium text-neutral-400 dark:text-neutral-500'
              }`}
              style={{ height: ITEM_HEIGHT }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
