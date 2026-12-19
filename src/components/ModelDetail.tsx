import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORY_GROUPS } from '../utils/catalogIndex';
import type { CatalogItem, ModelEntry } from '../types/catalog';
import { PartRow } from './PartRow';

interface ModelDetailProps {
  entry: ModelEntry;
  onBack: () => void;
  quoteQuantities: Map<number, number>;
  onAddToQuote: (item: CatalogItem) => void;
}

const CATEGORY_ORDER = [
  'Módulos',
  'Baterías',
  'Placas de Carga',
  'Pines de Carga',
  'Flex de Carga',
  'Flex y Botones',
  'Tapas Traseras',
  'Vidrios de Cámara',
  'Cámaras',
  'Parlantes y Auriculares',
  'Bandejas SIM',
  'Lectores de Huella',
  'Adhesivos y FPC',
  'Cables y Antenas',
  'Herramientas e Insumos',
];

export function ModelDetail({
  entry,
  onBack,
  quoteQuantities,
  onAddToQuote,
}: ModelDetailProps) {
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);

  const availableGroups = useMemo(() => {
    const presentCats = new Set(entry.items.map((i) => i.category));
    return CATEGORY_GROUPS.filter(
      (g) => g.id === 'all' || g.categories.some((c) => presentCats.has(c))
    );
  }, [entry.items]);

  const filteredItems = useMemo(() => {
    const activeCatSet =
      selectedGroup === 'all'
        ? null
        : new Set(CATEGORY_GROUPS.find((g) => g.id === selectedGroup)?.categories ?? []);

    return entry.items.filter((item) => {
      if (onlyAvailable && item.stock !== 'DISPONIBLE') return false;
      if (activeCatSet && !activeCatSet.has(item.category)) return false;
      return true;
    });
  }, [entry.items, selectedGroup, onlyAvailable]);

  const groupedSections = useMemo(() => {
    const groups = new Map<string, CatalogItem[]>();
    for (const item of filteredItems) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries()).sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a[0]);
      const ib = CATEGORY_ORDER.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [filteredItems]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3.5 py-2 -ml-1 rounded-xl bg-white border border-slate-300 hover:border-[#0088D8] text-sm font-semibold text-[#0B1319] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0 text-[#006FB9]" />
          <span>Volver a {entry.brand}</span>
        </button>

        <button
          type="button"
          onClick={() => setOnlyAvailable((v) => !v)}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            onlyAvailable
              ? 'bg-[#006FB9] text-white border-[#006FB9]'
              : 'bg-white text-slate-700 border-slate-300 hover:border-[#0088D8]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" />
          <span>Solo disponibles</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
        <p className="text-xs font-bold uppercase tracking-wider text-[#006FB9]">
          {entry.brand} · {entry.series}
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#0B1319] tracking-tight">
          {entry.model}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-600">
          <span className="tabular-nums font-medium">
            {entry.items.length} {entry.items.length === 1 ? 'repuesto' : 'repuestos'}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="tabular-nums font-semibold text-[#006FB9]">
            {entry.availableCount} disponibles
          </span>
        </div>

        {availableGroups.length > 2 && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {availableGroups.map((group) => {
              const active = selectedGroup === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setSelectedGroup(group.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#006FB9] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {group.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {groupedSections.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-base font-semibold text-[#0B1319]">
            No hay repuestos con este filtro
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Probá desactivar "Solo disponibles" o elegí otra categoría.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedSections.map(([categoryName, categoryItems]) => (
            <div
              key={categoryName}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
            >
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-[#0B1319]">
                  {categoryName}
                </h2>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {categoryItems.length} {categoryItems.length === 1 ? 'item' : 'items'}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {categoryItems.map((item) => (
                  <PartRow
                    key={item.id}
                    item={item}
                    quantityInQuote={quoteQuantities.get(item.id) ?? 0}
                    onAdd={onAddToQuote}
                    showCategory={false}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
