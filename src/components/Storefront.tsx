import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  MapPin,
  Phone,
  PieChart,
  Search,
  ShoppingBag,
  Store,
  Truck,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { Category, Product, ProductVariant, StoreSettings } from '../types/menu.ts';
import { formatCOP } from '../utils/format.ts';
import { isHalfAndHalfEligiblePizza, isPizzaCategory } from '../utils/pizza.ts';
import { HalfPizzaModal } from './HalfPizzaModal.tsx';
import { JuanchoEmblem } from './JuanchoEmblem.tsx';
import { ProductCard } from './ProductCard.tsx';

interface StorefrontProps {
  categories: Category[];
  products: Product[];
  settings: StoreSettings;
  loading: boolean;
  error: string;
  cartCount: number;
  cartSubtotal: number;
  focusedCategorySlug?: string | null;
  onClearFocusedCategory?: () => void;
  onAddToCart: (product: Product, variantId: number | null, notes: string) => void;
  onAddHalfAndHalf: (
    firstPizza: Product,
    firstVariant: ProductVariant,
    secondPizza: Product,
    secondVariant: ProductVariant,
    notes: string
  ) => void;
  onOpenCart: () => void;
  onNavigateAdmin: () => void;
}

interface PhotoPreviewState {
  product: Product;
  imageUrl: string;
}

const STICKY_HEADER_OFFSET_PX = 76;
const ACCORDION_SETTLE_DELAY_MS = 250;

export function Storefront({
  categories,
  products,
  settings,
  loading,
  error,
  cartCount,
  cartSubtotal,
  focusedCategorySlug,
  onClearFocusedCategory,
  onAddToCart,
  onAddHalfAndHalf,
  onOpenCart,
  onNavigateAdmin,
}: StorefrontProps) {
  const [expandedCategoryId, setExpandedCategoryId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<PhotoPreviewState | null>(null);
  const [previewImgFailed, setPreviewImgFailed] = useState(false);
  const [halfModal, setHalfModal] = useState<{
    open: boolean;
    initialFirstPizza: Product | null;
    initialVariantId: number | null;
  }>({ open: false, initialFirstPizza: null, initialVariantId: null });

  const scrollTimerRef = useRef<number | null>(null);
  const initializedRef = useRef(false);

  const scheduleScrollToCategory = (catId: number) => {
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      scrollTimerRef.current = null;
      const el = document.getElementById(`cat-section-${catId}`);
      if (!el) return;
      const targetTop = Math.max(
        0,
        el.getBoundingClientRect().top + window.scrollY - STICKY_HEADER_OFFSET_PX
      );
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
    }, ACCORDION_SETTLE_DELAY_MS);
  };

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!previewPhoto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewPhoto(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewPhoto]);

  useEffect(() => {
    if (!initializedRef.current && categories.length > 0 && !focusedCategorySlug) {
      initializedRef.current = true;
      setExpandedCategoryId(categories[0].id);
    }
  }, [categories, focusedCategorySlug]);

  useEffect(() => {
    if (!focusedCategorySlug || categories.length === 0) return;
    const match = categories.find((c) => c.slug === focusedCategorySlug);
    if (match) {
      initializedRef.current = true;
      setSearchQuery('');
      setExpandedCategoryId(match.id);
      scheduleScrollToCategory(match.id);
    }
    onClearFocusedCategory?.();
  }, [focusedCategorySlug, categories, onClearFocusedCategory]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  const groupedCategories = useMemo(() => {
    return categories
      .map((cat) => {
        const items = products.filter((p) => {
          if (p.categoryId !== cat.id) return false;
          if (!trimmedQuery) return true;
          return (
            p.name.toLowerCase().includes(trimmedQuery) ||
            p.description.toLowerCase().includes(trimmedQuery) ||
            p.categoryName.toLowerCase().includes(trimmedQuery)
          );
        });
        return { category: cat, items };
      })
      .filter((group) => (isSearching ? group.items.length > 0 : true));
  }, [categories, products, trimmedQuery, isSearching]);

  const toggleCategory = (catId: number) => {
    if (expandedCategoryId === catId) {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
      setExpandedCategoryId(null);
      return;
    }
    setExpandedCategoryId(catId);
    scheduleScrollToCategory(catId);
  };

  const handleOpenPreview = (product: Product, imageUrl: string) => {
    setPreviewImgFailed(false);
    setPreviewPhoto({ product, imageUrl });
  };

  const eligiblePizzas = useMemo(
    () => products.filter(isHalfAndHalfEligiblePizza),
    [products]
  );

  const firstPizzaCatId = useMemo(
    () =>
      groupedCategories.find((g) =>
        isPizzaCategory(g.category.slug, g.category.name)
      )?.category.id ?? null,
    [groupedCategories]
  );

  const handleOpenHalfModal = (product: Product | null, variantId: number | null) => {
    setHalfModal({
      open: true,
      initialFirstPizza: product,
      initialVariantId: variantId,
    });
  };

  return (
    <main className="pb-24 md:pb-16">
      {/* Compact Artisanal Hero */}
      <section className="border-b border-kraft/15 bg-surface-muted/60">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-9 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs sm:text-sm font-medium text-kraft">
              {settings.storeName} · {settings.scheduleText}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-espresso leading-tight">
              {settings.storeTagline}
            </h1>
            <p className="text-sm sm:text-base text-kraft leading-relaxed">
              Toca una categoría para desplegar sus platos, personaliza con observaciones y envía tu pedido al WhatsApp {settings.whatsappDisplay}.
            </p>
          </div>

          <div className="bg-kraft text-canvas rounded-xl px-5 py-4 flex items-center gap-4 shrink-0">
            <div className="w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center shrink-0 text-white">
              <JuanchoEmblem className="w-10 h-10" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-white">
                WhatsApp {settings.whatsappDisplay}
              </p>
              <p className="text-xs text-canvas/85">
                Domicilio · Para recoger · En mesa
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Accordion Menu Catalog */}
      <section id="catalogo" className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-espresso">
              Menú por categorías
            </h2>
            <p className="text-xs sm:text-sm text-kraft mt-0.5">
              {isSearching
                ? 'Mostrando categorías con resultados coincidentes'
                : 'Selecciona una categoría para recorrer sus platos desde arriba hacia abajo'}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-kraft absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="menu-search" className="sr-only">
              Buscar plato o bebida
            </label>
            <input
              id="menu-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar pizza, burger, mojito..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-surface border border-kraft/20 rounded-lg text-espresso placeholder:text-kraft/60 focus:outline-none focus:ring-2 focus:ring-tomato/40"
            />
          </div>
        </div>

        {loading && (
          <div className="space-y-2.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-16 bg-surface border border-kraft/15 rounded-xl animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="bg-surface border border-tomato/30 rounded-xl p-6 text-center space-y-2">
            <p className="text-base font-semibold text-tomato">{error}</p>
            <p className="text-sm text-kraft">Recarga la página para intentar nuevamente.</p>
          </div>
        )}

        {!loading && !error && groupedCategories.length === 0 && (
          <div className="bg-surface border border-kraft/15 rounded-xl p-8 text-center space-y-3">
            <p className="text-base font-semibold text-espresso">
              No encontramos platos que coincidan con "{searchQuery}"
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-4 py-2 text-sm font-semibold text-white bg-tomato rounded-lg hover:bg-tomato-hover cursor-pointer"
            >
              Limpiar búsqueda
            </button>
          </div>
        )}

        {!loading && !error && groupedCategories.length > 0 && (
          <div className="space-y-2.5">
            {groupedCategories.map(({ category, items }) => {
              const isOpen = isSearching || expandedCategoryId === category.id;
              const showHalfBannerHere =
                eligiblePizzas.length >= 2 && category.id === firstPizzaCatId;

              return (
                <div key={category.id} className="space-y-2.5">
                  {showHalfBannerHere && (
                    <div className="bg-surface-muted/80 border border-kraft/20 rounded-xl px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="font-display text-base sm:text-lg font-bold text-espresso">
                          ¿Antojo de dos sabores? Arma tu pizza mitad y mitad
                        </p>
                        <p className="text-xs sm:text-sm text-kraft">
                          Disponible en Small, Medium y Large · Combinas cualquier par de sabores y se cobra la mitad más costosa
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenHalfModal(null, null)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-espresso hover:bg-tomato rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <PieChart className="w-4 h-4 shrink-0" />
                        <span>Armar mitad y mitad</span>
                      </button>
                    </div>
                  )}

                  <div
                    id={`cat-section-${category.id}`}
                    className="bg-surface border border-kraft/18 rounded-xl overflow-hidden scroll-mt-20"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`cat-panel-${category.id}`}
                      onClick={() => toggleCategory(category.id)}
                      className={`w-full px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-4 text-left transition-colors duration-200 cursor-pointer ${
                        isOpen ? 'bg-surface-muted/70' : 'hover:bg-surface-muted/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <h3 className="font-display text-lg sm:text-xl font-bold text-espresso">
                            {category.name}
                          </h3>
                          <span className="text-xs text-kraft tabular-nums">
                            {items.length} {items.length === 1 ? 'opción' : 'opciones'}
                          </span>
                        </div>
                        {category.description && (
                          <p className="text-xs sm:text-sm text-kraft truncate mt-0.5">
                            {category.description}
                          </p>
                        )}
                      </div>

                      <ChevronDown
                        className={`w-5 h-5 text-kraft shrink-0 transition-transform duration-[240ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          isOpen ? 'rotate-180 text-tomato' : ''
                        }`}
                      />
                    </button>

                    <div
                      id={`cat-panel-${category.id}`}
                      aria-hidden={!isOpen}
                      className={`grid transition-[grid-template-rows,opacity,visibility] duration-[240ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        isOpen
                          ? 'grid-rows-[1fr] opacity-100 visible'
                          : 'grid-rows-[0fr] opacity-0 invisible'
                      }`}
                    >
                      <div className="overflow-hidden min-h-0">
                        <div className="border-t border-kraft/15 divide-y divide-kraft/12">
                          {items.length === 0 ? (
                            <p className="px-5 py-4 text-sm text-kraft">
                              No hay productos disponibles en esta categoría por el momento.
                            </p>
                          ) : (
                            items.map((product) => (
                              <ProductCard
                                key={product.id}
                                product={product}
                                showGlobalPhotos={settings.showPhotos}
                                onAddToCart={onAddToCart}
                                onPreviewImage={handleOpenPreview}
                                onOpenHalfAndHalf={handleOpenHalfModal}
                              />
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modalities & Service Info */}
      <section id="modalidades" className="border-t border-kraft/15 bg-surface-muted/50 py-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-espresso">
              Tres formas de disfrutar Juancho
            </h2>
            <p className="text-sm text-kraft mt-1">
              Sin registros para pedir. Completa tus datos al confirmar y envía el pedido al WhatsApp {settings.whatsappDisplay}.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-surface border border-kraft/15 rounded-xl p-5 space-y-1.5">
              <Truck className="w-5 h-5 text-tomato" />
              <h3 className="text-sm font-semibold text-espresso">Domicilio</h3>
              <p className="text-xs sm:text-sm text-kraft leading-relaxed">
                Elige tu zona para calcular el envío y selecciona tu método de pago.
              </p>
            </div>
            <div className="bg-surface border border-kraft/15 rounded-xl p-5 space-y-1.5">
              <Store className="w-5 h-5 text-tomato" />
              <h3 className="text-sm font-semibold text-espresso">Para recoger</h3>
              <p className="text-xs sm:text-sm text-kraft leading-relaxed">
                Indica la hora estimada de llegada para tener tu orden lista.
              </p>
            </div>
            <div className="bg-surface border border-kraft/15 rounded-xl p-5 space-y-1.5">
              <UtensilsCrossed className="w-5 h-5 text-tomato" />
              <h3 className="text-sm font-semibold text-espresso">Para la mesa</h3>
              <p className="text-xs sm:text-sm text-kraft leading-relaxed">
                Ingresa número de mesa y personas para agilizar tu servicio en el local.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-kraft/15 bg-canvas py-7">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-kraft">
          <div className="space-y-1">
            <p className="font-semibold text-espresso">{settings.storeName}</p>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                WhatsApp {settings.whatsappDisplay}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {settings.addressText}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateAdmin}
            className="text-xs font-medium text-kraft hover:text-espresso underline underline-offset-4 cursor-pointer"
          >
            Panel de administración
          </button>
        </div>
      </footer>

      {/* Mobile Compact Sticky Cart Bar */}
      {cartCount > 0 && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-20 p-3 bg-canvas/95 backdrop-blur-sm border-t border-kraft/15">
          <button
            type="button"
            onClick={onOpenCart}
            className="w-full h-12 px-4 bg-tomato hover:bg-tomato-hover text-white rounded-xl flex items-center justify-between font-semibold text-sm shadow-lg cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              <span>Ver carrito ({cartCount})</span>
            </span>
            <span className="tabular-nums font-mono">{formatCOP(cartSubtotal)}</span>
          </button>
        </div>
      )}

      {/* Dish Photo Lightbox Modal */}
      {previewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Fotografía de ${previewPhoto.product.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/65 backdrop-blur-[2px]"
        >
          <div
            className="absolute inset-0"
            onClick={() => setPreviewPhoto(null)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-lg bg-surface border border-kraft/20 rounded-2xl overflow-hidden shadow-2xl">
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              aria-label="Cerrar vista ampliada"
              className="absolute top-3 right-3 z-10 p-2 rounded-full bg-espresso/80 text-white hover:bg-espresso transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="aspect-[4/3] w-full bg-surface-muted">
              {!previewImgFailed ? (
                <img
                  src={previewPhoto.imageUrl}
                  alt={previewPhoto.product.name}
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-kraft">
                  <Utensils className="w-8 h-8" />
                  <span className="text-xs">Imagen no disponible</span>
                </div>
              )}
            </div>

            <div className="p-5 space-y-1.5">
              <p className="text-xs text-kraft">{previewPhoto.product.categoryName}</p>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-xl font-bold text-espresso">
                  {previewPhoto.product.name}
                </h3>
                <span className="tabular-nums font-semibold text-base text-espresso">
                  {previewPhoto.product.hasVariants
                    ? `Desde ${formatCOP(previewPhoto.product.price)}`
                    : formatCOP(previewPhoto.product.price)}
                </span>
              </div>
              {previewPhoto.product.description && (
                <p className="text-sm text-kraft leading-relaxed pt-1">
                  {previewPhoto.product.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Half-and-Half Pizza Builder Modal */}
      <HalfPizzaModal
        open={halfModal.open}
        pizzas={eligiblePizzas}
        initialFirstPizza={halfModal.initialFirstPizza}
        initialVariantId={halfModal.initialVariantId}
        onClose={() =>
          setHalfModal((prev) => ({ ...prev, open: false }))
        }
        onAddHalfAndHalf={onAddHalfAndHalf}
      />
    </main>
  );
}
