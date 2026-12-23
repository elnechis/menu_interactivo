import { useEffect, useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import type { Product, ProductVariant } from '../types/menu.ts';
import { formatCOP } from '../utils/format.ts';
import {
  computeHalfAndHalfPrice,
  computeHalfPizzaPrice,
  findVariantBySizeName,
  getPizzaSizeOptions,
} from '../utils/pizza.ts';

interface HalfPizzaModalProps {
  open: boolean;
  pizzas: Product[];
  initialFirstPizza: Product | null;
  initialVariantId: number | null;
  onClose: () => void;
  onAddHalfAndHalf: (
    firstPizza: Product,
    firstVariant: ProductVariant,
    secondPizza: Product,
    secondVariant: ProductVariant,
    notes: string
  ) => void;
}

export function HalfPizzaModal({
  open,
  pizzas,
  initialFirstPizza,
  initialVariantId,
  onClose,
  onAddHalfAndHalf,
}: HalfPizzaModalProps) {
  const sizeOptions = useMemo(() => getPizzaSizeOptions(pizzas), [pizzas]);

  const [selectedSize, setSelectedSize] = useState<string>('');
  const [firstPizzaId, setFirstPizzaId] = useState<number | null>(null);
  const [secondPizzaId, setSecondPizzaId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open || pizzas.length === 0) return;
    const starterFirst =
      initialFirstPizza && pizzas.some((p) => p.id === initialFirstPizza.id)
        ? initialFirstPizza
        : pizzas[0];

    const matchedInitialVar =
      initialVariantId !== null
        ? starterFirst.variants.find((v) => v.id === initialVariantId)
        : null;

    const preferredSize =
      matchedInitialVar?.name ??
      sizeOptions.find((s) => s.toLowerCase() === 'medium') ??
      sizeOptions[0] ??
      '';

    const starterSecond =
      pizzas.find(
        (p) => p.id !== starterFirst.id && findVariantBySizeName(p, preferredSize) !== null
      ) ??
      pizzas.find((p) => p.id !== starterFirst.id) ??
      null;

    setSelectedSize(preferredSize);
    setFirstPizzaId(starterFirst.id);
    setSecondPizzaId(starterSecond ? starterSecond.id : null);
    setSearchQuery('');
    setNotes('');
  }, [open, pizzas, initialFirstPizza, initialVariantId, sizeOptions]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const availablePizzasForSize = useMemo(() => {
    if (!selectedSize) return pizzas;
    return pizzas.filter((p) => findVariantBySizeName(p, selectedSize) !== null);
  }, [pizzas, selectedSize]);

  const filteredPizzas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return availablePizzasForSize;
    return availablePizzasForSize.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
    );
  }, [availablePizzasForSize, searchQuery]);

  if (!open) return null;

  const firstPizza =
    availablePizzasForSize.find((p) => p.id === firstPizzaId) ?? availablePizzasForSize[0] ?? null;
  const secondPizza =
    availablePizzasForSize.find(
      (p) => p.id === secondPizzaId && p.id !== firstPizza?.id
    ) ??
    availablePizzasForSize.find((p) => p.id !== firstPizza?.id) ??
    null;

  const firstVariant = firstPizza ? findVariantBySizeName(firstPizza, selectedSize) : null;
  const secondVariant = secondPizza ? findVariantBySizeName(secondPizza, selectedSize) : null;

  const canConfirm = Boolean(
    firstPizza && secondPizza && firstVariant && secondVariant && firstPizza.id !== secondPizza.id
  );
  const appliedPrice =
    firstVariant && secondVariant
      ? computeHalfAndHalfPrice(firstVariant.price, secondVariant.price)
      : 0;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm || !firstPizza || !secondPizza || !firstVariant || !secondVariant) return;
    onAddHalfAndHalf(firstPizza, firstVariant, secondPizza, secondVariant, notes.trim());
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Armar pizza mitad y mitad"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-espresso/60 backdrop-blur-[2px]"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <form
        onSubmit={handleConfirm}
        className="relative w-full max-w-3xl max-h-[92vh] bg-canvas border border-kraft/25 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-surface border-b border-kraft/15 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-espresso">
              Arma tu Pizza Mitad y Mitad
            </h2>
            <p className="text-xs sm:text-sm text-kraft">
              Combina dos sabores diferentes en cualquier tamaño · Pagas la mitad de cada pizza sumadas
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector mitad y mitad"
            className="p-2 text-kraft hover:text-espresso rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Size selector + Live Split Preview */}
          <div className="bg-surface border border-kraft/15 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-kraft">
                1. Selecciona el tamaño de la pizza
              </span>
              <div
                role="group"
                aria-label="Tamaño de pizza mitad y mitad"
                className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg border border-kraft/15"
              >
                {sizeOptions.map((size) => {
                  const isActive = size.toLowerCase() === selectedSize.toLowerCase();
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-espresso text-white'
                          : 'text-kraft hover:text-espresso'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-kraft/10 flex flex-col sm:flex-row sm:items-center gap-4">
              {/* Split Pizza Graphic */}
              <div className="w-16 h-16 shrink-0 mx-auto sm:mx-0">
                <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
                  <circle cx="32" cy="32" r="29" fill="#D49A45" stroke="#6E5D47" strokeWidth="2" />
                  <path d="M32 6 A26 26 0 0 0 32 58 Z" fill="#C84B31" />
                  <path d="M32 6 A26 26 0 0 1 32 58 Z" fill="#E8B954" />
                  <circle cx="22" cy="22" r="3" fill="#FAF6F0" opacity="0.9" />
                  <circle cx="18" cy="36" r="3.2" fill="#FAF6F0" opacity="0.9" />
                  <circle cx="24" cy="45" r="2.6" fill="#FAF6F0" opacity="0.9" />
                  <circle cx="42" cy="21" r="3" fill="#B83B24" opacity="0.9" />
                  <circle cx="46" cy="35" r="3.2" fill="#5D7440" opacity="0.9" />
                  <circle cx="40" cy="45" r="2.6" fill="#B83B24" opacity="0.9" />
                  <line x1="32" y1="4" x2="32" y2="60" stroke="#FAF6F0" strokeWidth="2.5" />
                </svg>
              </div>

              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="bg-canvas px-3 py-2.5 rounded-lg border border-kraft/15">
                  <p className="text-[11px] font-medium text-kraft">Mitad 1</p>
                  <p className="font-semibold text-espresso truncate">
                    {firstPizza ? firstPizza.name : 'Sin seleccionar'}
                  </p>
                  <p className="tabular-nums text-xs mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                    <span className="font-semibold text-espresso">
                      {firstVariant ? formatCOP(computeHalfPizzaPrice(firstVariant.price)) : '—'}
                    </span>
                    {firstVariant && (
                      <span className="text-[11px] text-kraft">
                        (completa {formatCOP(firstVariant.price)})
                      </span>
                    )}
                  </p>
                </div>

                <div className="bg-canvas px-3 py-2.5 rounded-lg border border-kraft/15">
                  <p className="text-[11px] font-medium text-kraft">Mitad 2</p>
                  <p className="font-semibold text-espresso truncate">
                    {secondPizza ? secondPizza.name : 'Sin seleccionar'}
                  </p>
                  <p className="tabular-nums text-xs mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                    <span className="font-semibold text-espresso">
                      {secondVariant ? formatCOP(computeHalfPizzaPrice(secondVariant.price)) : '—'}
                    </span>
                    {secondVariant && (
                      <span className="text-[11px] text-kraft">
                        (completa {formatCOP(secondVariant.price)})
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="sm:text-right shrink-0">
                <p className="text-[11px] text-kraft">Total ({selectedSize})</p>
                <p className="text-xl font-bold text-tomato tabular-nums">
                  {formatCOP(appliedPrice)}
                </p>
              </div>
            </div>
          </div>

          {/* Search Filter */}
          <div className="relative">
            <Search className="w-4 h-4 text-kraft absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="half-pizza-search" className="sr-only">
              Buscar sabor de pizza
            </label>
            <input
              id="half-pizza-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar sabores (ej: Peperoni, Hawaiana, Formaggi...)"
              className="w-full pl-10 pr-4 py-2 text-sm bg-surface border border-kraft/20 rounded-lg text-espresso placeholder:text-kraft/60 focus:outline-none focus:ring-2 focus:ring-tomato/40"
            />
          </div>

          {/* Two Flavor Pickers */}
          {availablePizzasForSize.length < 2 ? (
            <p className="text-sm text-kraft text-center py-6">
              Se necesitan al menos dos sabores de pizza disponibles para combinar en tamaño {selectedSize}.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Column 1: Mitad 1 */}
              <div className="bg-surface border border-kraft/15 rounded-xl overflow-hidden flex flex-col">
                <div className="px-4 py-2.5 bg-surface-muted/60 border-b border-kraft/15">
                  <h3 className="text-xs sm:text-sm font-bold text-espresso">
                    2. Elige la primera mitad
                  </h3>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-kraft/10">
                  {filteredPizzas.map((pizza) => {
                    const variant = findVariantBySizeName(pizza, selectedSize);
                    const isSelected = firstPizza?.id === pizza.id;
                    const isSameAsSecond = secondPizza?.id === pizza.id;
                    return (
                      <button
                        key={`h1-${pizza.id}`}
                        type="button"
                        disabled={isSameAsSecond}
                        onClick={() => setFirstPizzaId(pizza.id)}
                        className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          isSelected ? 'bg-tomato/10' : 'hover:bg-surface-muted/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-espresso truncate">
                            {pizza.name}
                          </p>
                          <p className="text-[11px] text-kraft truncate">
                            {pizza.categoryName}
                            {isSameAsSecond ? ' · Elegida en Mitad 2' : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-right">
                          <div>
                            <span className="block text-xs font-semibold tabular-nums text-espresso">
                              {variant ? formatCOP(computeHalfPizzaPrice(variant.price)) : '—'}
                            </span>
                            {variant && (
                              <span className="block text-[10px] tabular-nums text-kraft">
                                mitad
                              </span>
                            )}
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-tomato shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Column 2: Mitad 2 */}
              <div className="bg-surface border border-kraft/15 rounded-xl overflow-hidden flex flex-col">
                <div className="px-4 py-2.5 bg-surface-muted/60 border-b border-kraft/15">
                  <h3 className="text-xs sm:text-sm font-bold text-espresso">
                    3. Elige la segunda mitad
                  </h3>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-kraft/10">
                  {filteredPizzas.map((pizza) => {
                    const variant = findVariantBySizeName(pizza, selectedSize);
                    const isSelected = secondPizza?.id === pizza.id;
                    const isSameAsFirst = firstPizza?.id === pizza.id;
                    return (
                      <button
                        key={`h2-${pizza.id}`}
                        type="button"
                        disabled={isSameAsFirst}
                        onClick={() => setSecondPizzaId(pizza.id)}
                        className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          isSelected ? 'bg-tomato/10' : 'hover:bg-surface-muted/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-espresso truncate">
                            {pizza.name}
                          </p>
                          <p className="text-[11px] text-kraft truncate">
                            {pizza.categoryName}
                            {isSameAsFirst ? ' · Elegida en Mitad 1' : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-right">
                          <div>
                            <span className="block text-xs font-semibold tabular-nums text-espresso">
                              {variant ? formatCOP(computeHalfPizzaPrice(variant.price)) : '—'}
                            </span>
                            {variant && (
                              <span className="block text-[10px] tabular-nums text-kraft">
                                mitad
                              </span>
                            )}
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-tomato shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Observation Input */}
          <div>
            <label htmlFor="half-pizza-notes" className="block text-xs font-medium text-kraft mb-1">
              Observaciones de esta pizza (opcional)
            </label>
            <input
              id="half-pizza-notes"
              type="text"
              maxLength={180}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Borde de queso, sin cebolla en la mitad 1..."
              className="w-full px-3.5 py-2 text-xs sm:text-sm bg-surface border border-kraft/25 rounded-lg text-espresso placeholder:text-kraft/60 focus:outline-none focus:ring-2 focus:ring-tomato/40"
            />
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-4 bg-surface border-t border-kraft/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-kraft">
            {canConfirm && firstPizza && secondPizza ? (
              <span>
                <strong className="text-espresso">
                  Mitad {firstPizza.name} / Mitad {secondPizza.name}
                </strong>{' '}
                · {selectedSize}
              </span>
            ) : (
              <span>Elige dos sabores diferentes para continuar</span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs sm:text-sm font-medium text-kraft hover:text-espresso rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canConfirm}
              className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-tomato hover:bg-tomato-hover disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Agregar al carrito · {formatCOP(appliedPrice)}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
