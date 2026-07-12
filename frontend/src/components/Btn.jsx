/**
 * Shared Button component — single source of truth for all buttons in AssetFlow.
 *
 * Usage:
 *   <Btn>Label</Btn>                        — primary (green)
 *   <Btn variant="secondary">Label</Btn>    — white + border
 *   <Btn variant="outline">Label</Btn>      — light green tint
 *   <Btn variant="danger">Label</Btn>       — red tint
 *   <Btn variant="ghost">Label</Btn>        — transparent
 *   <Btn icon={<svg…/>}>Label</Btn>         — icon left
 *   <Btn size="sm">Label</Btn>              — compact (36px)
 *   <Btn size="lg">Label</Btn>              — large (52px)
 *   <Btn loading>Label</Btn>               — spinner + disabled
 */

const VARIANTS = {
  primary:   'btn btn-primary',
  secondary: 'btn btn-secondary',
  outline:   'btn btn-outline',
  danger:    'btn btn-danger',
  ghost:     'btn btn-ghost',
};

const SIZES = {
  sm: { height: 36, fontSize: 13, padding: '0 14px' },
  md: { height: 44, fontSize: 14, padding: '0 20px' },
  lg: { height: 52, fontSize: 15, padding: '0 24px' },
};

const Spinner = () => (
  <svg
    className="animate-spin"
    width="15" height="15" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
  >
    <path d="M21 12a9 9 0 11-6.219-8.56"/>
  </svg>
);

export default function Btn({
  children,
  variant  = 'primary',
  size     = 'md',
  icon,
  loading  = false,
  disabled = false,
  className = '',
  style,
  onClick,
  type     = 'button',
  ariaLabel,
  ...rest
}) {
  const cls  = VARIANTS[variant] ?? VARIANTS.primary;
  const sz   = SIZES[size]       ?? SIZES.md;
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      className={`${cls} ${className}`}
      style={{ height: sz.height, fontSize: sz.fontSize, padding: sz.padding, ...style }}
      disabled={isDisabled}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-disabled={isDisabled}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

/* ── Named icon helpers used across pages ─────────── */
export const DownloadIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/>
    <line x1="12" y1="15" x2="12" y2="3"/>
  </svg>
);

export const PlusIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M12 5v14M5 12h14"/>
  </svg>
);

export const CheckIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);

export const XIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M18 6L6 18M6 6l12 12"/>
  </svg>
);

export const WrenchIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/>
  </svg>
);

export const PlayIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="5 3 19 12 5 21 5 3"/>
  </svg>
);

export const LockIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
    <path d="M7 11V7a5 5 0 0110 0v4"/>
  </svg>
);
