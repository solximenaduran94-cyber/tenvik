interface BrandLogoProps {
  className?: string;
}

const TENVIK_LOGO_SRC = '/assets/aistudio/8a90efa6-cf2b-4fce-a2a1-3758087fab2c_eae04cae.png';

export function BrandLogo({ className = 'h-10 w-auto' }: BrandLogoProps) {
  return (
    <img
      src={TENVIK_LOGO_SRC}
      alt="TENVIK — Repuestos para Celulares"
      referrerPolicy="no-referrer"
      className={className}
    />
  );
}
