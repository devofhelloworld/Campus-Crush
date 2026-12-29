interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'auto' | 'crush' | 'anon';
  className?: string;
}

const PALETTES = [
  'bg-[#e6efe9] text-[#14533c] border-[#c3ddd0]',
  'bg-[#eceae3] text-[#3c3830] border-[#d6d0c4]',
  'bg-[#e6ecf0] text-[#1f4259] border-[#c3d3df]',
  'bg-[#f2ebe0] text-[#6d4512] border-[#e2d2ba]',
  'bg-[#ede9f0] text-[#433357] border-[#d4cae0]',
  'bg-[#e7efec] text-[#1c4b43] border-[#c3dbd4]',
];

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-xl',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function Avatar({ name, src, size = 'md', variant = 'auto', className = '' }: AvatarProps) {
  const sizeClass = SIZE_CLASSES[size];

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        className={`${sizeClass} shrink-0 rounded-2xl border border-[#e2ddd4] object-cover ${className}`}
      />
    );
  }

  const tone =
    variant === 'crush'
      ? 'bg-[#fce6ec] text-[#b82f52] border-[#efc8d2]'
      : variant === 'anon'
      ? 'bg-[#262c31] text-[#d5dce0] border-[#384047]'
      : PALETTES[hashName(name) % PALETTES.length];

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} ${tone} inline-flex shrink-0 items-center justify-center rounded-2xl border font-display font-semibold tracking-tight select-none ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}
