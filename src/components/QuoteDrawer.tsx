import { Check, Copy, MessageCircle, Minus, Plus, Trash2, Truck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatARS, WHATSAPP_AGENTS, type QuoteEntry } from '../types/catalog';

interface QuoteDrawerProps {
  open: boolean;
  onClose: () => void;
  entries: QuoteEntry[];
  onUpdateQty: (itemId: number, delta: number) => void;
  onClear: () => void;
}

export function QuoteDrawer({
  open,
  onClose,
  entries,
  onUpdateQty,
  onClear,
}: QuoteDrawerProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const total = entries.reduce((sum, e) => sum + e.item.price * e.quantity, 0);
  const totalUnits = entries.reduce((sum, e) => sum + e.quantity, 0);

  const buildShareText = () => {
    const lines = [
      '*Presupuesto TENVIK*',
      '',
      ...entries.map(
        (e) =>
          `• ${e.quantity > 1 ? `${e.quantity}x ` : ''}${e.item.name}: ${formatARS(
            e.item.price * e.quantity
          )}`
      ),
      '',
      `*Total: ${formatARS(total)}*`,
    ];
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const encodedMessage = encodeURIComponent(buildShareText());

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-[#0B1319]/65 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Presupuesto"
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-none sm:rounded-l-2xl max-h-[88vh] sm:max-h-full flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1319]">
              Presupuesto TENVIK
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {totalUnits} {totalUnits === 1 ? 'repuesto seleccionado' : 'repuestos seleccionados'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                aria-label="Vaciar presupuesto"
                className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-[#0B1319] hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar presupuesto"
              className="min-h-[44px] min-w-[44px] rounded-xl text-slate-600 hover:text-[#0B1319] hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 bg-[#0088D8]/8 border-b border-[#0088D8]/20 flex items-center gap-2 text-xs text-[#0B1319]">
          <Truck className="w-4 h-4 text-[#006FB9] shrink-0" />
          <span>
            <strong>Envío gratis</strong> en Berazategui, Quilmes Centro, Ezpeleta, Hudson y zonas adheridas.
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5">
          {entries.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-[#0B1319]">
                Todavía no agregaste repuestos
              </p>
              <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
                Tocá el botón + en cualquier repuesto para armar tu presupuesto y enviarlo por WhatsApp a nuestros agentes.
              </p>
              <div className="mt-5 grid grid-cols-1 gap-2 max-w-xs mx-auto">
                {WHATSAPP_AGENTS.map((agent) => (
                  <a
                    key={agent.id}
                    href={`https://wa.me/${agent.waNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#006FB9] hover:bg-[#005B99] text-white text-sm font-bold flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>{agent.name}</span>
                    </span>
                    <span className="font-mono tabular-nums text-xs text-sky-100">
                      {agent.displayPhone}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ) : (
            entries.map(({ item, quantity }) => (
              <div key={item.id} className="py-4 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#0B1319] leading-snug">
                    {item.name}
                  </p>
                  <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                    {formatARS(item.price)} c/u
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className="font-mono tabular-nums text-sm font-bold text-[#0B1319]">
                    {formatARS(item.price * quantity)}
                  </span>
                  <div className="inline-flex items-center rounded-xl border border-slate-300 bg-slate-50">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, -1)}
                      aria-label="Quitar uno"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-700 hover:text-[#0B1319] cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center font-mono tabular-nums text-xs font-bold text-[#0B1319]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, 1)}
                      aria-label="Agregar uno"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-700 hover:text-[#0B1319] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {entries.length > 0 && (
          <div className="p-5 bg-slate-50 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-600">Total estimado</span>
              <span className="font-mono tabular-nums text-2xl font-extrabold text-[#0B1319]">
                {formatARS(total)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="w-full min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 hover:border-[#0088D8] text-[#0B1319] text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 shrink-0 text-[#006FB9]" />
                  <span>Presupuesto copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0 text-[#006FB9]" />
                  <span>Copiar lista</span>
                </>
              )}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WHATSAPP_AGENTS.map((agent) => (
                <a
                  key={agent.id}
                  href={`https://wa.me/${agent.waNumber}?text=${encodedMessage}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#006FB9] hover:bg-[#005B99] text-white text-left flex items-center justify-between sm:justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <div className="leading-tight">
                    <span className="block text-xs font-bold whitespace-nowrap">
                      {agent.name}
                    </span>
                    <span className="block font-mono tabular-nums text-[11px] text-sky-100">
                      {agent.displayPhone}
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
