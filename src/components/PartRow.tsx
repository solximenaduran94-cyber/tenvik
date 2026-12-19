import { Check, Plus } from 'lucide-react';
import { formatARS, type CatalogItem } from '../types/catalog';

interface PartRowProps {
  item: CatalogItem;
  quantityInQuote: number;
  onAdd: (item: CatalogItem) => void;
  showCategory?: boolean;
}

export function PartRow({
  item,
  quantityInQuote,
  onAdd,
  showCategory = true,
}: PartRowProps) {
  const isAvailable = item.stock === 'DISPONIBLE';

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-white hover:bg-slate-50/90 transition-colors">
      <div className="min-w-0 flex-1">
        <p className="text-sm sm:text-[15px] font-semibold text-[#0B1319] leading-snug break-words">
          {item.name}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
          {showCategory && (
            <>
              <span className="text-slate-500 font-medium">{item.category}</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <span
            className={
              isAvailable
                ? 'text-[#006FB9] font-semibold'
                : 'text-slate-400 font-medium'
            }
          >
            {isAvailable ? 'Disponible' : 'Agotado'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <span className="font-mono tabular-nums text-base sm:text-[17px] font-bold text-[#0B1319] whitespace-nowrap">
          {formatARS(item.price)}
        </span>
        <button
          type="button"
          onClick={() => onAdd(item)}
          aria-label={`Agregar ${item.name} al presupuesto`}
          className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer whitespace-nowrap border ${
            quantityInQuote > 0
              ? 'bg-[#006FB9] text-white border-[#006FB9]'
              : 'bg-slate-100 hover:bg-[#006FB9] hover:text-white text-[#0B1319] border-slate-200 hover:border-[#006FB9]'
          }`}
        >
          {quantityInQuote > 0 ? (
            <>
              <Check className="w-4 h-4 shrink-0" />
              <span className="font-mono tabular-nums">{quantityInQuote}</span>
            </>
          ) : (
            <Plus className="w-5 h-5 shrink-0" />
          )}
        </button>
      </div>
    </div>
  );
}
