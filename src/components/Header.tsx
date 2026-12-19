import { ClipboardList, MapPin } from 'lucide-react';
import { formatARS } from '../types/catalog';
import { BrandLogo } from './BrandLogo';

export type AppMode = 'models' | 'all' | 'tools' | 'shipping';

interface HeaderProps {
  activeMode: AppMode;
  onModeChange: (mode: AppMode) => void;
  onGoHome: () => void;
  quoteCount: number;
  quoteTotal: number;
  onOpenQuote: () => void;
}

export function Header({
  activeMode,
  onModeChange,
  onGoHome,
  quoteCount,
  quoteTotal,
  onOpenQuote,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md text-[#0B1319] border-b border-slate-200">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={onGoHome}
          aria-label="TENVIK Inicio"
          className="flex items-center text-left whitespace-nowrap shrink-0 min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0088D8] rounded-lg cursor-pointer"
        >
          <BrandLogo className="h-11 sm:h-12 w-auto object-contain shrink-0" />
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
          <button
            type="button"
            onClick={() => onModeChange('models')}
            className={`py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMode === 'models'
                ? 'text-[#006FB9] font-bold underline underline-offset-8 decoration-2 decoration-[#0088D8]'
                : 'hover:text-[#0B1319]'
            }`}
          >
            Por Modelos
          </button>
          <button
            type="button"
            onClick={() => onModeChange('all')}
            className={`py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMode === 'all'
                ? 'text-[#006FB9] font-bold underline underline-offset-8 decoration-2 decoration-[#0088D8]'
                : 'hover:text-[#0B1319]'
            }`}
          >
            Todos los Repuestos
          </button>
          <button
            type="button"
            onClick={() => onModeChange('tools')}
            className={`py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMode === 'tools'
                ? 'text-[#006FB9] font-bold underline underline-offset-8 decoration-2 decoration-[#0088D8]'
                : 'hover:text-[#0B1319]'
            }`}
          >
            Herramientas e Insumos
          </button>
          <button
            type="button"
            onClick={() => onModeChange('shipping')}
            className={`py-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
              activeMode === 'shipping'
                ? 'text-[#006FB9] font-bold underline underline-offset-8 decoration-2 decoration-[#0088D8]'
                : 'hover:text-[#0B1319]'
            }`}
          >
            <MapPin className="w-4 h-4 text-[#0088D8]" />
            <span>Envío Gratuito</span>
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenQuote}
            className="min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#006FB9] hover:bg-[#005B99] active:scale-[0.98] text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span>Presupuesto</span>
            {quoteCount > 0 && (
              <span className="font-mono tabular-nums text-xs bg-[#0B1319] text-white px-1.5 py-0.5 rounded-md">
                {quoteCount}
              </span>
            )}
            {quoteCount > 0 && (
              <span className="hidden lg:inline font-mono tabular-nums text-xs font-semibold">
                {formatARS(quoteTotal)}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
