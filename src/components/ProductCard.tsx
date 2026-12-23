import { useState } from 'react';
import { Check, MessageSquarePlus, PieChart, Plus, Utensils, ZoomIn } from 'lucide-react';
import type { Product } from '../types/menu.ts';
import { resolveProductImage } from '../utils/categoryImages.ts';
import { formatCOP } from '../utils/format.ts';
import { isHalfAndHalfEligiblePizza } from '../utils/pizza.ts';

interface ProductCardProps {
  product: Product;
  showGlobalPhotos: boolean;
  onAddToCart: (product: Product, variantId: number | null, notes: string) => void;
  onPreviewImage: (product: Product, imageUrl: string) => void;
  onOpenHalfAndHalf?: (product: Product, variantId: number | null) => void;
}

export function ProductCard({
  product,
  showGlobalPhotos,
  onAddToCart,
  onPreviewImage,
  onOpenHalfAndHalf,
}: ProductCardProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(
    product.hasVariants && product.variants.length > 0 ? product.variants[0].id : null
  );
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [justAdded, setJustAdded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const activeVariant = product.hasVariants
    ? product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0]
    : null;

  const displayPrice = activeVariant ? activeVariant.price : product.price;
  const shouldShowPhoto = showGlobalPhotos && product.showPhoto;
  const resolvedImageUrl = resolveProductImage(product);
  const canHalfAndHalf = isHalfAndHalfEligiblePizza(product) && Boolean(onOpenHalfAndHalf);

  const handleAdd = () => {
    onAddToCart(product, activeVariant ? activeVariant.id : null, noteText.trim());
    setNoteText('');
    setShowNoteInput(false);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1100);
  };

  return (
    <div className="px-4 sm:px-5 py-3.5 hover:bg-surface-muted/35 transition-colors">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Dish info + optional compact square thumbnail */}
        <div className="min-w-0 flex-1 flex items-start sm:items-center gap-3.5">
          {shouldShowPhoto && (
            <button
              type="button"
              onClick={() => onPreviewImage(product, resolvedImageUrl)}
              aria-label={`Ampliar fotografía de ${product.name}`}
              className="group relative w-16 h-16 aspect-square rounded-lg overflow-hidden border border-kraft/20 bg-surface-muted shrink-0 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tomato"
            >
              {!imgFailed ? (
                <img
                  src={resolvedImageUrl}
                  alt={product.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-surface-muted text-kraft">
                  <Utensils className="w-5 h-5" />
                </div>
              )}
              <span className="absolute inset-0 bg-espresso/0 group-hover:bg-espresso/25 transition-colors flex items-center justify-center">
                <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
            </button>
          )}

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h4 className="text-sm sm:text-base font-semibold text-espresso leading-snug">
                {product.name}
              </h4>
              {product.featured && (
                <span className="text-xs font-medium text-tomato">
                  · Favorito
                </span>
              )}
            </div>
            {product.description && (
              <p className="text-xs sm:text-sm text-kraft leading-snug max-w-2xl">
                {product.description}
              </p>
            )}
          </div>
        </div>

        {/* Size selector + Price + Quick actions */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-2.5 sm:gap-3 shrink-0">
          {product.hasVariants && product.variants.length > 0 && (
            <div
              role="group"
              aria-label={`Tamaños para ${product.name}`}
              className="inline-flex items-center gap-0.5 p-0.5 bg-surface-muted rounded-lg border border-kraft/15"
            >
              {product.variants.map((variant) => {
                const isSelected = activeVariant?.id === variant.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-surface text-espresso font-semibold shadow-xs'
                        : 'text-kraft hover:text-espresso'
                    }`}
                  >
                    {variant.name}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2 sm:gap-2.5 ml-auto sm:ml-0">
            <span className="tabular-nums font-semibold text-sm sm:text-base text-espresso min-w-[4.75rem] text-right">
              {formatCOP(displayPrice)}
            </span>

            {canHalfAndHalf && onOpenHalfAndHalf && (
              <button
                type="button"
                onClick={() => onOpenHalfAndHalf(product, activeVariant ? activeVariant.id : null)}
                title="Combinar mitad de este sabor con otro sabor diferente"
                className="inline-flex items-center justify-center gap-1 px-2.5 min-h-10 text-xs font-medium rounded-lg border border-kraft/25 text-espresso hover:border-tomato hover:text-tomato transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PieChart className="w-3.5 h-3.5 shrink-0" />
                <span>Mitad y mitad</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowNoteInput((prev) => !prev)}
              aria-expanded={showNoteInput}
              aria-label={`Agregar observación a ${product.name}`}
              title="Agregar observación"
              className={`inline-flex items-center justify-center gap-1 px-2.5 min-h-10 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                showNoteInput || noteText.trim()
                  ? 'border-cheese bg-cheese/10 text-espresso'
                  : 'border-kraft/25 text-kraft hover:text-espresso hover:border-kraft/40'
              }`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Nota</span>
            </button>

            <button
              type="button"
              onClick={handleAdd}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-10 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                justAdded
                  ? 'bg-emerald-700 text-white'
                  : 'bg-tomato text-white hover:bg-tomato-hover'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Agregado</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Agregar</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {showNoteInput && (
        <div className="mt-2.5 pt-2.5 border-t border-kraft/10 flex flex-col sm:flex-row gap-2">
          <label className="sr-only" htmlFor={`note-${product.id}`}>
            Observación para {product.name}
          </label>
          <input
            id={`note-${product.id}`}
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            maxLength={180}
            placeholder="Ej: Sin cebolla, salsa aparte, con patacones..."
            className="flex-1 px-3 py-2 text-xs sm:text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso placeholder:text-kraft/60 focus:outline-none focus:ring-2 focus:ring-tomato/40"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-espresso hover:bg-kraft rounded-lg whitespace-nowrap cursor-pointer"
          >
            Agregar con nota
          </button>
        </div>
      )}
    </div>
  );
}
