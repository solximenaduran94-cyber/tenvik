import {
  ChevronRight,
  MapPin,
  MessageCircle,
  Search,
  SlidersHorizontal,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BrandLogo } from './components/BrandLogo';
import { Header, type AppMode } from './components/Header';
import { ModelDetail } from './components/ModelDetail';
import { PartRow } from './components/PartRow';
import { QuoteDrawer } from './components/QuoteDrawer';
import {
  FREE_SHIPPING_LOCALITIES,
  ShippingZoneMap,
} from './components/ShippingZoneMap';
import {
  formatARS,
  WHATSAPP_AGENTS,
  type CatalogItem,
  type ModelEntry,
  type QuoteEntry,
} from './types/catalog';
import {
  BRAND_DIRECTORIES,
  CATALOG_ITEMS,
  CATEGORY_GROUPS,
  searchCatalog,
} from './utils/catalogIndex';

const QUOTE_STORAGE_KEY = 'mega_repuestos_quote_v1';
const PAGE_SIZE = 80;

const ITEM_BY_ID = new Map<number, CatalogItem>(
  CATALOG_ITEMS.map((item) => [item.id, item])
);

const PHONE_BRANDS = BRAND_DIRECTORIES.filter(
  (dir) => dir.brand !== 'Herramientas e Insumos'
);

const TOOLS_DIRECTORY = BRAND_DIRECTORIES.find(
  (dir) => dir.brand === 'Herramientas e Insumos'
);

function loadInitialQuote(): Record<number, number> {
  try {
    const raw = localStorage.getItem(QUOTE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const valid: Record<number, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const id = Number(k);
      const qty = typeof v === 'number' ? Math.floor(v) : 0;
      if (Number.isFinite(id) && qty > 0 && ITEM_BY_ID.has(id)) {
        valid[id] = qty;
      }
    }
    return valid;
  } catch {
    return {};
  }
}

export default function App() {
  const [mode, setMode] = useState<AppMode>('models');
  const [selectedBrand, setSelectedBrand] = useState<string>(
    PHONE_BRANDS[0]?.brand ?? 'Samsung'
  );
  const [selectedModel, setSelectedModel] = useState<ModelEntry | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [allCategoryGroup, setAllCategoryGroup] = useState<string>('all');
  const [toolsSubCategory, setToolsSubCategory] = useState<string>('all');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);
  const [quoteMap, setQuoteMap] = useState<Record<number, number>>(loadInitialQuote);
  const [quoteOpen, setQuoteOpen] = useState<boolean>(false);
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(QUOTE_STORAGE_KEY, JSON.stringify(quoteMap));
    } catch {
      // Ignore storage errors on restricted mobile browsers
    }
  }, [quoteMap]);

  const quoteQuantities = useMemo(() => {
    const map = new Map<number, number>();
    for (const [idStr, qty] of Object.entries(quoteMap)) {
      if (qty > 0) map.set(Number(idStr), qty);
    }
    return map;
  }, [quoteMap]);

  const quoteEntries: QuoteEntry[] = useMemo(() => {
    const entries: QuoteEntry[] = [];
    for (const [idStr, quantity] of Object.entries(quoteMap)) {
      const item = ITEM_BY_ID.get(Number(idStr));
      if (item && quantity > 0) {
        entries.push({ item, quantity });
      }
    }
    return entries;
  }, [quoteMap]);

  const quoteCount = useMemo(
    () => quoteEntries.reduce((sum, e) => sum + e.quantity, 0),
    [quoteEntries]
  );

  const quoteTotal = useMemo(
    () => quoteEntries.reduce((sum, e) => sum + e.item.price * e.quantity, 0),
    [quoteEntries]
  );

  const handleAddToQuote = (item: CatalogItem) => {
    setQuoteMap((prev) => ({
      ...prev,
      [item.id]: (prev[item.id] ?? 0) + 1,
    }));
  };

  const handleUpdateQty = (itemId: number, delta: number) => {
    setQuoteMap((prev) => {
      const nextQty = (prev[itemId] ?? 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextQty };
    });
  };

  const handleClearQuote = () => {
    setQuoteMap({});
  };

  const handleGoHome = () => {
    setMode('models');
    setSelectedModel(null);
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleModeChange = (nextMode: AppMode) => {
    setMode(nextMode);
    setSelectedModel(null);
    setSearchQuery('');
    setVisibleLimit(PAGE_SIZE);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenModel = (entry: ModelEntry) => {
    setSelectedModel(entry);
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const trimmedQuery = searchQuery.trim();
  const isSearching = trimmedQuery.length > 0;

  const searchResults = useMemo(() => {
    if (!isSearching) return { models: [], items: [] };
    const raw = searchCatalog(trimmedQuery);
    if (!onlyAvailable) return raw;
    return {
      models: raw.models.filter((m) => m.availableCount > 0),
      items: raw.items.filter((i) => i.stock === 'DISPONIBLE'),
    };
  }, [isSearching, trimmedQuery, onlyAvailable]);

  const activeBrandDir = useMemo(
    () =>
      PHONE_BRANDS.find((b) => b.brand === selectedBrand) ?? PHONE_BRANDS[0],
    [selectedBrand]
  );

  const filteredAllItems = useMemo(() => {
    const activeCatSet =
      allCategoryGroup === 'all'
        ? null
        : new Set(
            CATEGORY_GROUPS.find((g) => g.id === allCategoryGroup)?.categories ??
              []
          );

    return CATALOG_ITEMS.filter((item) => {
      if (onlyAvailable && item.stock !== 'DISPONIBLE') return false;
      if (activeCatSet && !activeCatSet.has(item.category)) return false;
      return true;
    });
  }, [allCategoryGroup, onlyAvailable]);

  const visibleAllItems = useMemo(
    () => filteredAllItems.slice(0, visibleLimit),
    [filteredAllItems, visibleLimit]
  );

  const toolsModels = useMemo(
    () => TOOLS_DIRECTORY?.seriesGroups.flatMap((sg) => sg.models) ?? [],
    []
  );

  const filteredToolsItems = useMemo(() => {
    const sourceModels =
      toolsSubCategory === 'all'
        ? toolsModels
        : toolsModels.filter((m) => m.model === toolsSubCategory);
    const items = sourceModels.flatMap((m) => m.items);
    if (!onlyAvailable) return items;
    return items.filter((i) => i.stock === 'DISPONIBLE');
  }, [toolsModels, toolsSubCategory, onlyAvailable]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-[#0B1319]">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-sm text-amber-800 sticky top-0 z-50">
          Google Maps API quota exceeded. For unrestricted access, supply your own Google Maps Platform API key &mdash; see{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-medium hover:text-amber-900"
          >
            maps developer site
          </a>
          .
        </div>
      )}

      <Header
        activeMode={mode}
        onModeChange={handleModeChange}
        onGoHome={handleGoHome}
        quoteCount={quoteCount}
        quoteTotal={quoteTotal}
        onOpenQuote={() => setQuoteOpen(true)}
      />

      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 sm:pt-6 ${
          quoteCount > 0 ? 'pb-24 sm:pb-12' : 'pb-12'
        }`}
      >
        {/* Top TENVIK Brand Hero + Free Shipping Highlight + Global Search */}
        <section className="mb-6 space-y-3.5">
          {!selectedModel && !isSearching && mode !== 'shipping' && (
            <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Crisp White Identity + WhatsApp Agents */}
              <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <BrandLogo className="h-16 sm:h-20 w-auto max-w-[220px] object-contain object-left shrink-0" />
                  <div className="sm:border-l sm:border-slate-200 sm:pl-4 min-w-0">
                    <h1 className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-[#0B1319]">
                      Lista de Precios
                    </h1>
                    <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                      Organizada por marca y modelo ·{' '}
                      <span className="font-semibold text-[#006FB9] tabular-nums">
                        {CATALOG_ITEMS.length.toLocaleString('es-AR')} repuestos
                      </span>
                    </p>
                  </div>
                </div>

                {/* Free Shipping Banner Strip */}
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Truck className="w-5 h-5 text-[#0088D8] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold text-[#0B1319]">
                        Envío gratuito en 9 localidades
                      </p>
                      <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
                        {FREE_SHIPPING_LOCALITIES.map((l) => l.label).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleModeChange('shipping')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#006FB9] hover:bg-[#005B99] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Ver mapa y zonas</span>
                  </button>
                </div>

                {/* Two WhatsApp Agents */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {WHATSAPP_AGENTS.map((agent) => (
                    <a
                      key={agent.id}
                      href={`https://wa.me/${agent.waNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#0B1319] hover:bg-slate-800 text-white flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <MessageCircle className="w-4 h-4 text-[#38BDF8] shrink-0" />
                        <span className="text-xs sm:text-sm font-bold truncate">
                          {agent.name}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-xs text-sky-300 shrink-0">
                        {agent.displayPhone}
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              {/* Right: TENVIK Brand Studio Visual */}
              <div className="lg:col-span-5 relative min-h-[180px] sm:min-h-[220px] lg:min-h-full bg-[#0B1319] overflow-hidden">
                <img
                  src="/src/assets/images/tenvik_hero_banner_1797646387847.jpg"
                  alt="TENVIK Laboratorio Técnico y Repuestos de Celulares"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1319]/90 via-[#0B1319]/25 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Precisión · Calidad · Confianza
                    </p>
                    <p className="font-display text-sm sm:text-base font-bold leading-snug">
                      Módulos, baterías, placas y servicio técnico
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Search Input (16px font prevents iOS Safari zoom) */}
          {mode !== 'shipping' && (
            <div className="relative">
              <Search
                className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar modelo o repuesto... ej: A12, G20, iPhone 13, batería"
                aria-label="Buscar modelo o repuesto"
                className="w-full min-h-[48px] pl-11 pr-11 py-3 rounded-2xl bg-white border border-slate-300 focus:border-[#0088D8] focus:outline-none text-base text-[#0B1319] placeholder:text-slate-400 shadow-xs transition-colors"
              />
              {isSearching && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] rounded-xl text-slate-500 hover:text-[#0B1319] hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Mobile Mode Switcher (4 clean views including Envío Gratis) */}
          {!selectedModel && !isSearching && (
            <div className="md:hidden grid grid-cols-4 gap-1 p-1 bg-slate-200/80 rounded-xl">
              <button
                type="button"
                onClick={() => handleModeChange('models')}
                className={`min-h-[42px] px-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  mode === 'models'
                    ? 'bg-[#006FB9] text-white shadow-xs'
                    : 'text-slate-700'
                }`}
              >
                Modelos
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('all')}
                className={`min-h-[42px] px-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  mode === 'all'
                    ? 'bg-[#006FB9] text-white shadow-xs'
                    : 'text-slate-700'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('tools')}
                className={`min-h-[42px] px-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  mode === 'tools'
                    ? 'bg-[#006FB9] text-white shadow-xs'
                    : 'text-slate-700'
                }`}
              >
                Herram.
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('shipping')}
                className={`min-h-[42px] px-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  mode === 'shipping'
                    ? 'bg-[#006FB9] text-white shadow-xs'
                    : 'text-slate-700'
                }`}
              >
                Envíos
              </button>
            </div>
          )}
        </section>

        {/* View Routing: Search Results > Model Detail > Shipping View / Mode View */}
        {isSearching ? (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-medium text-slate-600 tabular-nums">
                Resultados para "<strong className="text-[#0B1319]">{trimmedQuery}</strong>" ·{' '}
                {searchResults.models.length} modelos · {searchResults.items.length} repuestos
              </p>
              <button
                type="button"
                onClick={() => setOnlyAvailable((v) => !v)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  onlyAvailable
                    ? 'bg-[#006FB9] text-white border-[#006FB9]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Solo disponibles</span>
              </button>
            </div>

            {searchResults.models.length === 0 && searchResults.items.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                <p className="text-base font-bold text-[#0B1319]">
                  No encontramos coincidencias
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Probá buscar por número de modelo (ej. A14, G22, Note 12, iPhone 13) o tipo de repuesto.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setOnlyAvailable(false);
                  }}
                  className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#006FB9] text-white text-sm font-bold cursor-pointer"
                >
                  Ver todos los modelos
                </button>
              </div>
            ) : (
              <>
                {searchResults.models.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="font-display text-sm font-bold text-slate-600 uppercase tracking-wide">
                      Modelos encontrados
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {searchResults.models.map((entry) => (
                        <button
                          key={`${entry.brand}-${entry.model}`}
                          type="button"
                          onClick={() => handleOpenModel(entry)}
                          className="min-h-[68px] p-4 rounded-xl bg-white border border-slate-200 hover:border-[#0088D8] flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#006FB9]">
                              {entry.brand}
                            </p>
                            <p className="font-display text-base font-bold text-[#0B1319] truncate">
                              {entry.model}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                              {entry.items.length} repuestos ·{' '}
                              <span
                                className={
                                  entry.availableCount > 0
                                    ? 'text-[#006FB9] font-semibold'
                                    : 'text-slate-400 font-medium'
                                }
                              >
                                {entry.availableCount} disp.
                              </span>
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {searchResults.items.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="font-display text-sm font-bold text-slate-600 uppercase tracking-wide">
                      Repuestos ({searchResults.items.length})
                    </h2>
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
                      {searchResults.items.map((item) => (
                        <PartRow
                          key={item.id}
                          item={item}
                          quantityInQuote={quoteQuantities.get(item.id) ?? 0}
                          onAdd={handleAddToQuote}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        ) : selectedModel ? (
          <ModelDetail
            entry={selectedModel}
            onBack={() => setSelectedModel(null)}
            quoteQuantities={quoteQuantities}
            onAddToQuote={handleAddToQuote}
          />
        ) : mode === 'shipping' ? (
          <ShippingZoneMap quotaExceeded={quotaExceeded} />
        ) : mode === 'models' ? (
          <div className="space-y-10">
            <section className="space-y-5">
              {/* Brand Quick Selector */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap">
                {PHONE_BRANDS.map((dir) => {
                  const active = dir.brand === activeBrandDir?.brand;
                  return (
                    <button
                      key={dir.brand}
                      type="button"
                      onClick={() => setSelectedBrand(dir.brand)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-2 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#006FB9] text-white border-[#006FB9] shadow-xs'
                          : 'bg-white text-[#0B1319] border-slate-300 hover:border-[#0088D8]'
                      }`}
                    >
                      <span>{dir.brand}</span>
                      <span
                        className={`font-mono tabular-nums text-xs ${
                          active ? 'text-sky-100' : 'text-slate-400'
                        }`}
                      >
                        {dir.totalModels}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Brand Directory */}
              {activeBrandDir && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1319]">
                        {activeBrandDir.brand}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 tabular-nums">
                        {activeBrandDir.totalModels} modelos · {activeBrandDir.totalItems} repuestos
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOnlyAvailable((v) => !v)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        onlyAvailable
                          ? 'bg-[#006FB9] text-white border-[#006FB9]'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-[#0088D8]'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Solo disponibles</span>
                    </button>
                  </div>

                  {activeBrandDir.seriesGroups.map((group) => {
                    const models = onlyAvailable
                      ? group.models.filter((m) => m.availableCount > 0)
                      : group.models;
                    if (models.length === 0) return null;

                    return (
                      <div key={group.series} className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#0B1319]">
                            {group.series}
                          </h3>
                          <span className="text-xs font-medium text-slate-500 tabular-nums">
                            {models.length} {models.length === 1 ? 'modelo' : 'modelos'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                          {models.map((entry) => (
                            <button
                              key={entry.model}
                              type="button"
                              onClick={() => handleOpenModel(entry)}
                              className="min-h-[68px] p-4 rounded-xl bg-white border border-slate-200 hover:border-[#0088D8] flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] cursor-pointer shadow-2xs"
                            >
                              <div className="min-w-0">
                                <p className="font-display text-base font-bold text-[#0B1319] truncate">
                                  {entry.model}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                                  {entry.items.length}{' '}
                                  {entry.items.length === 1 ? 'repuesto' : 'repuestos'} ·{' '}
                                  <span
                                    className={
                                      entry.availableCount > 0
                                        ? 'text-[#006FB9] font-semibold'
                                        : 'text-slate-400 font-medium'
                                    }
                                  >
                                    {entry.availableCount} disp.
                                  </span>
                                </p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Interactive Free Shipping Map & Other-Zone Inquiry below catalog */}
            <ShippingZoneMap quotaExceeded={quotaExceeded} />
          </div>
        ) : mode === 'tools' ? (
          <section className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-xs">
              <div className="md:col-span-8 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#006FB9] text-white flex items-center justify-center shrink-0">
                      <Wrench className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B1319]">
                        Herramientas e Insumos
                      </h2>
                      <p className="text-xs text-slate-600 tabular-nums">
                        {filteredToolsItems.length} artículos de taller
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOnlyAvailable((v) => !v)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      onlyAvailable
                        ? 'bg-[#006FB9] text-white border-[#006FB9]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Solo disponibles</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => setToolsSubCategory('all')}
                    className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      toolsSubCategory === 'all'
                        ? 'bg-[#006FB9] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Todas
                  </button>
                  {toolsModels.map((tm) => (
                    <button
                      key={tm.model}
                      type="button"
                      onClick={() => setToolsSubCategory(tm.model)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        toolsSubCategory === tm.model
                          ? 'bg-[#006FB9] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {tm.model}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-4 relative min-h-[140px] bg-slate-100 border-t md:border-t-0 md:border-l border-slate-200">
                <img
                  src="/src/assets/images/tenvik_parts_showcase_1797646388086.jpg"
                  alt="Insumos y repuestos técnicos TENVIK"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
              {filteredToolsItems.map((item) => (
                <PartRow
                  key={item.id}
                  item={item}
                  quantityInQuote={quoteQuantities.get(item.id) ?? 0}
                  onAdd={handleAddToQuote}
                  showCategory={false}
                />
              ))}
            </div>
          </section>
        ) : (
          <section className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-semibold text-slate-600 tabular-nums">
                  Mostrando {visibleAllItems.length} de {filteredAllItems.length} repuestos
                </p>
                <button
                  type="button"
                  onClick={() => setOnlyAvailable((v) => !v)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    onlyAvailable
                      ? 'bg-[#006FB9] text-white border-[#006FB9]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Solo disponibles</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {CATEGORY_GROUPS.map((group) => {
                  const active = allCategoryGroup === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => {
                        setAllCategoryGroup(group.id);
                        setVisibleLimit(PAGE_SIZE);
                      }}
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
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
              {visibleAllItems.map((item) => (
                <PartRow
                  key={item.id}
                  item={item}
                  quantityInQuote={quoteQuantities.get(item.id) ?? 0}
                  onAdd={handleAddToQuote}
                />
              ))}
            </div>

            {visibleAllItems.length < filteredAllItems.length && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#006FB9] hover:bg-[#005B99] text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  Cargar más repuestos (quedan{' '}
                  {(filteredAllItems.length - visibleAllItems.length).toLocaleString('es-AR')})
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-slate-800 bg-[#0B1319] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col md:flex-row items-center justify-between gap-5 text-xs text-slate-300">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <div className="bg-white rounded-xl px-3 py-1.5 shrink-0">
              <BrandLogo className="h-10 w-auto object-contain" />
            </div>
            <div>
              <p className="font-semibold text-white">
                Envío sin cargo: Berazategui, Villa España, Plátanos, Hudson, Ranelagh, Barrio Marítimo, Ezpeleta, Cruce Varela y Quilmes Centro.
              </p>
              <p className="mt-0.5 text-slate-400">
                Otras localidades consultar costo por WhatsApp.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            {WHATSAPP_AGENTS.map((agent) => (
              <a
                key={agent.id}
                href={`https://wa.me/${agent.waNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#006FB9] hover:bg-[#005B99] text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{agent.name}:</span>
                <span className="font-mono tabular-nums">{agent.displayPhone}</span>
              </a>
            ))}
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Quote Bar */}
      {quoteCount > 0 && !quoteOpen && (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 h-14 px-4 bg-[#0B1319] text-white border-t border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-300 tabular-nums">
              {quoteCount} {quoteCount === 1 ? 'repuesto' : 'repuestos'}
            </p>
            <p className="font-mono tabular-nums text-base font-bold text-white leading-tight">
              {formatARS(quoteTotal)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuoteOpen(true)}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0088D8] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
          >
            Ver presupuesto
          </button>
        </div>
      )}

      <QuoteDrawer
        open={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        entries={quoteEntries}
        onUpdateQty={handleUpdateQty}
        onClear={handleClearQuote}
      />
    </div>
  );
}
