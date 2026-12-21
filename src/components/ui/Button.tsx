import type { ButtonHTMLAttributes, ReactNode } from 'react';
import Link from 'next/link';

type Variant = 'primary' | 'secondary';
type Size = 'default' | 'hero';

type Props = {
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  href?: string;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'>;

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold text-white transition-[transform,box-shadow,background-color,border-color] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary';

const sizes: Record<Size, string> = {
  default: 'rounded-md px-5 py-2.5 text-sm shadow-sm hover:shadow-md',
  hero: 'rounded-xl px-7 py-3.5 text-base shadow-lg shadow-blue-900/40 hover:scale-[1.02] hover:shadow-xl hover:shadow-blue-900/50 active:scale-[0.98]',
};

const variants: Record<Variant, string> = {
  primary: 'bg-accent-solid hover:bg-accent-solid-hover',
  secondary:
    'border border-white/15 bg-white/5 text-text-primary backdrop-blur hover:border-white/25 hover:bg-white/10 focus-visible:outline-text-primary',
};

export function Button({
  children,
  variant = 'primary',
  size = 'default',
  href,
  className = '',
  type = 'button',
  ...rest
}: Props) {
  const cls = `${base} ${sizes[size]} ${variants[variant]} ${className}`;
  if (href) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={cls} {...rest}>
      {children}
    </button>
  );
}
