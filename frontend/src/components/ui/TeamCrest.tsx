interface TeamCrestProps {
  shortCode: string;
  size?: 'sm' | 'md' | 'lg';
}

const TEAM_STYLES: Record<string, { bg: string; ring: string; text: string; flag?: string }> = {
  IND: {
    bg: 'bg-gradient-to-br from-sky-500/20 via-blue-900/40 to-emerald-500/15',
    ring: 'border-sky-400/40',
    text: 'text-sky-100',
    flag: '🇮🇳',
  },
  AUS: {
    bg: 'bg-gradient-to-br from-amber-400/20 via-emerald-900/35 to-amber-500/15',
    ring: 'border-amber-400/40',
    text: 'text-amber-100',
    flag: '🇦🇺',
  },
  ENG: {
    bg: 'bg-gradient-to-br from-rose-500/20 to-indigo-950/60',
    ring: 'border-rose-400/35',
    text: 'text-rose-100',
    flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  },
  SA: {
    bg: 'bg-gradient-to-br from-emerald-500/20 to-amber-500/15',
    ring: 'border-emerald-400/35',
    text: 'text-emerald-100',
    flag: '🇿🇦',
  },
  NZ: {
    bg: 'bg-gradient-to-br from-slate-600/30 to-slate-900',
    ring: 'border-slate-500/40',
    text: 'text-slate-100',
    flag: '🇳🇿',
  },
  PAK: {
    bg: 'bg-gradient-to-br from-emerald-500/25 to-emerald-950/60',
    ring: 'border-emerald-400/40',
    text: 'text-emerald-100',
    flag: '🇵🇰',
  },
};

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-[11px] rounded-lg',
  md: 'h-11 w-11 text-xs rounded-xl',
  lg: 'h-13 w-13 text-sm rounded-xl',
} as const;

export function TeamCrest({ shortCode, size = 'md' }: TeamCrestProps) {
  const code = shortCode.trim().toUpperCase();
  const style = TEAM_STYLES[code] || {
    bg: 'bg-slate-800/80',
    ring: 'border-slate-600/60',
    text: 'text-slate-100',
  };

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 flex-col items-center justify-center border font-bold tracking-wide shadow-sm ${SIZE_CLASSES[size]} ${style.bg} ${style.ring} ${style.text}`}
    >
      {style.flag && size !== 'sm' ? (
        <span className="text-base leading-none">{style.flag}</span>
      ) : (
        <span>{code.slice(0, 3)}</span>
      )}
    </span>
  );
}
