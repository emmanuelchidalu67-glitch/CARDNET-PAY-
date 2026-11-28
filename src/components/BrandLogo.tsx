interface BrandLogoProps {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ inverted = false, size = 'md' }: BrandLogoProps) {
  const dim = size === 'lg' ? 40 : size === 'sm' ? 28 : 34;
  const textClass =
    size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap">
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="40"
          height="40"
          rx="11"
          fill={inverted ? '#FFFFFF' : '#2459E9'}
        />
        <rect
          x="8"
          y="12"
          width="24"
          height="16"
          rx="3.5"
          stroke={inverted ? '#2459E9' : '#FFFFFF'}
          strokeWidth="2.2"
        />
        <path
          d="M8 17.5H32"
          stroke={inverted ? '#2459E9' : '#FFFFFF'}
          strokeWidth="2.2"
        />
        <circle
          cx="25.5"
          cy="23"
          r="2"
          fill={inverted ? '#2459E9' : '#FFFFFF'}
        />
      </svg>
      <span
        className={`font-display font-bold tracking-tight ${textClass} ${
          inverted ? 'text-white' : 'text-slate-900'
        }`}
      >
        CARDNET PAY
      </span>
    </div>
  );
}
