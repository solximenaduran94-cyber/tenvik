import rawCatalog from '../data/catalog.json';
import type { BrandDirectory, CatalogItem, ModelEntry } from '../types/catalog';

export const CATALOG_ITEMS: CatalogItem[] = rawCatalog as CatalogItem[];

export const BRAND_ORDER: string[] = [
  'Samsung',
  'Motorola',
  'iPhone',
  'Xiaomi',
  'LG',
  'TCL / Alcatel',
  'ZTE / Nubia',
  'Infinix / Tecno / Realme',
  'Huawei / Honor',
  'Tablets',
  'Otras Marcas',
  'Cables y Antenas',
  'Herramientas e Insumos',
];

export const CATEGORY_GROUPS: { id: string; label: string; categories: string[] }[] = [
  { id: 'all', label: 'Todos', categories: [] },
  { id: 'modulos', label: 'Módulos', categories: ['Módulos'] },
  { id: 'baterias', label: 'Baterías', categories: ['Baterías'] },
  { id: 'carga', label: 'Carga', categories: ['Placas de Carga', 'Pines de Carga', 'Flex de Carga'] },
  { id: 'flex', label: 'Flex y Botones', categories: ['Flex y Botones'] },
  { id: 'tapas', label: 'Tapas y Vidrios', categories: ['Tapas Traseras', 'Vidrios de Cámara'] },
  {
    id: 'otros',
    label: 'Otros',
    categories: ['Cámaras', 'Parlantes y Auriculares', 'Bandejas SIM', 'Lectores de Huella', 'Adhesivos y FPC', 'Cables y Antenas'],
  },
];

function getSeriesName(brand: string, model: string): string {
  const u = model.toUpperCase();
  if (brand === 'Samsung') {
    if (/^A\d/.test(u)) return 'Serie A';
    if (/^S\d/.test(u)) return 'Serie S';
    if (/^J\d/.test(u) || u.includes('GRAND PRIME')) return 'Serie J / Prime';
    return 'Serie M / Note / Otros';
  }
  if (brand === 'Motorola') {
    if (/^G\d|^G\s/.test(u)) return 'Moto G';
    if (/^E\d/.test(u)) return 'Moto E';
    if (u.startsWith('EDGE')) return 'Moto Edge';
    return 'Moto One / Razr / Otros';
  }
  if (brand === 'iPhone') {
    const m = u.match(/IPHONE\s+(\d+)/);
    if (m) {
      const num = parseInt(m[1], 10);
      if (num >= 15) return 'iPhone 15 · 16 · 17';
      if (num >= 12) return 'iPhone 12 · 13 · 14';
      return 'iPhone 6 – 11';
    }
    return 'iPhone X · XR · XS · SE';
  }
  if (brand === 'Xiaomi') {
    if (u.startsWith('REDMI NOTE')) return 'Redmi Note';
    if (u.startsWith('REDMI')) return 'Redmi';
    if (u.startsWith('POCO')) return 'Poco';
    if (u.startsWith('MI ')) return 'Serie Mi';
    return 'Otros Xiaomi';
  }
  if (brand === 'TCL / Alcatel') {
    if (u.startsWith('ALCATEL') || /^[135][HVXS]/.test(u)) return 'Alcatel';
    return 'TCL';
  }
  if (brand === 'ZTE / Nubia') {
    if (u.includes('NUBIA') || u.includes('FOCUS') || u.includes('MUSIC')) return 'Nubia';
    if (u.includes('BLADE')) return 'Blade';
    return 'ZTE Serie A / V / Axon';
  }
  if (brand === 'Infinix / Tecno / Realme') {
    if (u.includes('INFINIX') || u.includes('HOT ') || u.includes('SMART ')) return 'Infinix';
    if (u.includes('TECNO') || u.includes('SPARK') || u.includes('POVA') || u.includes('CAMON')) return 'Tecno';
    return 'Realme';
  }
  if (brand === 'Huawei / Honor') {
    if (u.includes('HONOR') || u.startsWith('X') || u.includes('MAGIC') || u.includes('LITE') && /^(70|90|200|10)\s/.test(u)) return 'Honor';
    return 'Huawei';
  }
  if (brand === 'Herramientas e Insumos') {
    return 'Categorías de Taller';
  }
  return 'Modelos';
}

function seriesOrder(brand: string, series: string): number {
  const orders: Record<string, string[]> = {
    Samsung: ['Serie A', 'Serie S', 'Serie J / Prime', 'Serie M / Note / Otros'],
    Motorola: ['Moto G', 'Moto E', 'Moto Edge', 'Moto One / Razr / Otros'],
    iPhone: ['iPhone 15 · 16 · 17', 'iPhone 12 · 13 · 14', 'iPhone X · XR · XS · SE', 'iPhone 6 – 11'],
    Xiaomi: ['Redmi Note', 'Redmi', 'Poco', 'Serie Mi', 'Otros Xiaomi'],
  };
  const list = orders[brand];
  if (!list) return 0;
  const idx = list.indexOf(series);
  return idx === -1 ? 99 : idx;
}

const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

export function buildBrandDirectories(): BrandDirectory[] {
  // Map: brand -> model -> CatalogItem[]
  const map = new Map<string, Map<string, CatalogItem[]>>();

  for (const item of CATALOG_ITEMS) {
    const seenKeys = new Set<string>();
    for (const ref of item.models) {
      const key = `${ref.brand}|||${ref.model}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      let modelMap = map.get(ref.brand);
      if (!modelMap) {
        modelMap = new Map();
        map.set(ref.brand, modelMap);
      }
      let list = modelMap.get(ref.model);
      if (!list) {
        list = [];
        modelMap.set(ref.model, list);
      }
      list.push(item);
    }
  }

  const orderedBrands = Array.from(map.keys()).sort((a, b) => {
    const ia = BRAND_ORDER.indexOf(a);
    const ib = BRAND_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  return orderedBrands.map((brand) => {
    const modelMap = map.get(brand)!;
    const seriesMap = new Map<string, ModelEntry[]>();
    const uniqueItemIds = new Set<number>();

    for (const [model, items] of modelMap.entries()) {
      for (const it of items) uniqueItemIds.add(it.id);
      const series = getSeriesName(brand, model);
      const availableItems = items.filter((i) => i.stock === 'DISPONIBLE');
      const minPrice = Math.min(...items.map((i) => i.price));
      const entry: ModelEntry = {
        brand,
        model,
        series,
        items,
        availableCount: availableItems.length,
        minPrice,
      };
      let arr = seriesMap.get(series);
      if (!arr) {
        arr = [];
        seriesMap.set(series, arr);
      }
      arr.push(entry);
    }

    const seriesGroups = Array.from(seriesMap.entries())
      .sort((a, b) => seriesOrder(brand, a[0]) - seriesOrder(brand, b[0]) || collator.compare(a[0], b[0]))
      .map(([series, models]) => ({
        series,
        models: models.sort((a, b) => {
          if (brand === 'iPhone') {
            // Newest iPhone first or natural numeric
            return collator.compare(b.model, a.model);
          }
          return collator.compare(a.model, b.model);
        }),
      }));

    return {
      brand,
      totalModels: modelMap.size,
      totalItems: uniqueItemIds.size,
      seriesGroups,
    };
  });
}

export const BRAND_DIRECTORIES: BrandDirectory[] = buildBrandDirectories();

export const ALL_MODEL_ENTRIES: ModelEntry[] = BRAND_DIRECTORIES.flatMap((b) =>
  b.seriesGroups.flatMap((sg) => sg.models)
);

function normalizeQuery(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function searchCatalog(query: string): {
  models: ModelEntry[];
  items: CatalogItem[];
} {
  const norm = normalizeQuery(query);
  if (!norm) return { models: [], items: [] };
  const terms = norm.split(/\s+/).filter(Boolean);

  const models = ALL_MODEL_ENTRIES.filter((m) => {
    const hay = normalizeQuery(`${m.brand} ${m.model}`);
    return terms.every((t) => hay.includes(t));
  }).slice(0, 24);

  const items = CATALOG_ITEMS.filter((it) => {
    const hay = normalizeQuery(`${it.name} ${it.category} ${it.brand}`);
    return terms.every((t) => hay.includes(t));
  }).slice(0, 120);

  return { models, items };
}
