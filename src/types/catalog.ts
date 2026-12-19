export type StockStatus = 'DISPONIBLE' | 'AGOTADO';

export interface ModelRef {
  brand: string;
  model: string;
}

export interface CatalogItem {
  id: number;
  name: string;
  category: string;
  stock: StockStatus;
  price: number;
  brand: string;
  models: ModelRef[];
}

export interface ModelEntry {
  brand: string;
  model: string;
  series: string;
  items: CatalogItem[];
  availableCount: number;
  minPrice: number;
}

export interface BrandDirectory {
  brand: string;
  totalModels: number;
  totalItems: number;
  seriesGroups: {
    series: string;
    models: ModelEntry[];
  }[];
}

export interface QuoteEntry {
  item: CatalogItem;
  quantity: number;
}

export function formatARS(amount: number): string {
  return '$ ' + amount.toLocaleString('es-AR');
}

export interface WhatsAppAgent {
  id: string;
  name: string;
  displayPhone: string;
  waNumber: string;
}

export const WHATSAPP_AGENTS: WhatsAppAgent[] = [
  {
    id: 'gustavo',
    name: 'Agente Gustavo',
    displayPhone: '11 3699-6959',
    waNumber: '5491136996959',
  },
  {
    id: 'jimena',
    name: 'Agente Jimena',
    displayPhone: '11 7356-8300',
    waNumber: '5491173568300',
  },
];

