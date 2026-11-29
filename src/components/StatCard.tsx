import type { ReactNode } from 'react';
import { usePointerMotion } from '../hooks/usePointerMotion';
import { AnimatedCounter } from './motion/AnimatedCounter';

interface StatCardProps {
  title: string;
  value: string;
  numericValue?: number;
  formatter?: (val: number) => string;
  subtitle?: string;
  icon: ReactNode;
  accent?: 'forest' | 'emerald' | 'amber' | 'rose';
  onClick?: () => void;
}

export function StatCard({
  title,
  value,
  numericValue,
  formatter,
  subtitle,
  icon,
  accent = 'forest',
  onClick,
}: StatCardProps) {
  const spotlightRef = usePointerMotion<HTMLDivElement>();

  const badgeClasses =
    accent === 'emerald'
      ? 'bg-[#DCFCE7] text-[#15803D]'
      : accent === 'amber'
        ? 'bg-amber-50 text-amber-700'
        : accent === 'rose'
          ? 'bg-rose-50 text-rose-700'
          : 'bg-[#12372A]/10 text-[#12372A]';

  return (
    <div
      ref={spotlightRef}
      onClick={onClick}
      className={`vd-spotlight-card rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs ${
        onClick
          ? 'cursor-pointer hover:-translate-y-0.5 hover:border-[#16A34A]/50 hover:shadow-md'
          : 'hover:-translate-y-0.5 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5D54]">{title}</p>
          <p className="mt-2 text-2xl sm:text-[26px] font-bold tracking-tight text-[#0F1F18] font-display">
            {numericValue !== undefined && formatter ? (
              <AnimatedCounter value={numericValue} formatter={formatter} />
            ) : (
              value
            )}
          </p>
          {subtitle && <p className="mt-1 text-xs text-[#4A5D54] truncate">{subtitle}</p>}
        </div>
        <div className={`shrink-0 rounded-xl p-2.5 transition-transform duration-200 ${badgeClasses}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
