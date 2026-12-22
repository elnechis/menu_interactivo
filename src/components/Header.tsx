import { ShoppingBag } from 'lucide-react';
import { formatCOP } from '../utils/format.ts';

interface HeaderProps {
  route: 'store' | 'admin';
  onNavigate: (target: 'store' | 'admin', sectionId?: string) => void;
  cartCount: number;
  cartSubtotal: number;
  onOpenCart: () => void;
}

export function Header({
  route,
  onNavigate,
  cartCount,
  cartSubtotal,
  onOpenCart,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-canvas/95 backdrop-blur-sm border-b border-kraft/15">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('store');
          }}
          className="font-display text-xl sm:text-2xl font-bold tracking-tight text-espresso whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tomato rounded"
        >
          Juancho
        </a>

        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-kraft"
        >
          <button
            type="button"
            onClick={() => onNavigate('store', 'catalogo')}
            className="hover:text-espresso hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Menú
          </button>
          <button
            type="button"
            onClick={() => onNavigate('store', 'pizzas-especiales')}
            className="hover:text-espresso hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Especiales
          </button>
          <button
            type="button"
            onClick={() => onNavigate('store', 'modalidades')}
            className="hover:text-espresso hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Modalidades
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={`hover:text-espresso hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              route === 'admin' ? 'text-espresso font-semibold underline' : ''
            }`}
          >
            Admin
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {route === 'admin' ? (
            <button
              type="button"
              onClick={() => onNavigate('store')}
              className="px-4 py-2 text-sm font-semibold text-white bg-espresso rounded-lg hover:bg-kraft transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver tienda
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="Abrir carrito de compras"
              className="inline-flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-white bg-tomato rounded-lg hover:bg-tomato-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-espresso"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>Carrito</span>
              <span className="tabular-nums font-mono text-xs bg-black/20 px-1.5 py-0.5 rounded">
                {cartCount}
              </span>
              {cartCount > 0 && (
                <span className="hidden sm:inline tabular-nums font-mono text-xs border-l border-white/25 pl-2">
                  {formatCOP(cartSubtotal)}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
