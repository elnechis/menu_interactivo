import { useCallback, useEffect, useState } from 'react';
import { AdminPanel } from './components/AdminPanel.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { Header } from './components/Header.tsx';
import { Storefront } from './components/Storefront.tsx';
import type {
  CartItem,
  Category,
  DeliveryZone,
  MenuPayload,
  Product,
  ProductVariant,
  StoreSettings,
} from './types/menu.ts';
import { computeHalfAndHalfPrice, formatHalfAndHalfName } from './utils/pizza.ts';

const CART_STORAGE_KEY = 'juancho_cart_v1';

const FALLBACK_SETTINGS: StoreSettings = {
  storeName: 'Juancho Pizza & Tradición',
  storeTagline: 'Pizza artesanal, parrilla y tradición en cada bocado',
  whatsappNumber: '573045910252',
  whatsappDisplay: '304 5910252',
  scheduleText: 'Martes a Domingo · 4:00 p. m. – 11:30 p. m.',
  addressText: 'Atención en mesa, para recoger y domicilio',
  showPhotos: true,
};

function readInitialRoute(): 'store' | 'admin' {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return 'admin';
  }
  return 'store';
}

function readInitialCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState<'store' | 'admin'>(readInitialRoute);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(FALLBACK_SETTINGS);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [menuError, setMenuError] = useState('');

  const [cartItems, setCartItems] = useState<CartItem[]>(readInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [focusedCategorySlug, setFocusedCategorySlug] = useState<string | null>(null);

  const loadMenu = useCallback(async () => {
    try {
      const res = await fetch('/api/menu');
      const data = (await res.json()) as MenuPayload & { error?: string };
      if (!res.ok) {
        setMenuError(data.error || 'No se pudo cargar la carta.');
        return;
      }
      setCategories(data.categories);
      setProducts(data.products);
      setDeliveryZones(data.deliveryZones);
      setSettings(data.settings);
      setMenuError('');
    } catch {
      setMenuError('Error de conexión al cargar el menú.');
    } finally {
      setLoadingMenu(false);
    }
  }, []);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(readInitialRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigate = (target: 'store' | 'admin', sectionId?: string) => {
    const targetPath = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(target);

    if (target === 'store' && sectionId) {
      if (sectionId === 'pizzas-especiales') {
        setFocusedCategorySlug('pizzas-especiales');
        return;
      }
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAddToCart = (product: Product, variantId: number | null, notes: string) => {
    const variant =
      product.hasVariants && variantId !== null
        ? product.variants.find((v) => v.id === variantId) ?? product.variants[0]
        : null;

    const unitPrice = variant ? variant.price : product.price;
    const cleanNotes = notes.trim();
    const key = `${product.id}::${variant ? variant.id : 'base'}::${cleanNotes.toLowerCase()}`;

    setCartItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.key === key);
      if (existingIdx !== -1) {
        return prev.map((item, idx) =>
          idx === existingIdx ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          productName: product.name,
          categoryName: product.categoryName,
          variantId: variant ? variant.id : null,
          variantName: variant ? variant.name : null,
          unitPrice,
          quantity: 1,
          notes: cleanNotes,
        },
      ];
    });
  };

  const handleAddHalfAndHalfToCart = (
    firstPizza: Product,
    firstVariant: ProductVariant,
    secondPizza: Product,
    secondVariant: ProductVariant,
    notes: string
  ) => {
    const unitPrice = computeHalfAndHalfPrice(firstVariant.price, secondVariant.price);
    const cleanNotes = notes.trim();
    const sortedPair =
      firstPizza.id <= secondPizza.id
        ? `${firstPizza.id}:${firstVariant.id}-${secondPizza.id}:${secondVariant.id}`
        : `${secondPizza.id}:${secondVariant.id}-${firstPizza.id}:${firstVariant.id}`;
    const key = `half::${sortedPair}::${cleanNotes.toLowerCase()}`;
    const combinedName = formatHalfAndHalfName(firstPizza.name, secondPizza.name);

    setCartItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.key === key);
      if (existingIdx !== -1) {
        return prev.map((item, idx) =>
          idx === existingIdx ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          key,
          productId: firstPizza.id,
          productName: combinedName,
          categoryName: 'Pizza Mitad y Mitad',
          variantId: firstVariant.id,
          variantName: firstVariant.name,
          secondProductId: secondPizza.id,
          secondProductName: secondPizza.name,
          secondVariantId: secondVariant.id,
          unitPrice,
          quantity: 1,
          notes: cleanNotes,
        },
      ];
    });
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleUpdateNotes = (key: string, notes: string) => {
    setCartItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, notes } : item))
    );
  };

  const handleRemoveItem = (key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cartItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  return (
    <div className="min-h-screen bg-canvas text-espresso">
      <Header
        route={route}
        onNavigate={handleNavigate}
        cartCount={cartCount}
        cartSubtotal={cartSubtotal}
        onOpenCart={() => setCartOpen(true)}
      />

      {route === 'admin' ? (
        <AdminPanel onMenuMutated={loadMenu} />
      ) : (
        <Storefront
          categories={categories}
          products={products}
          settings={settings}
          loading={loadingMenu}
          error={menuError}
          cartCount={cartCount}
          cartSubtotal={cartSubtotal}
          focusedCategorySlug={focusedCategorySlug}
          onClearFocusedCategory={() => setFocusedCategorySlug(null)}
          onAddToCart={handleAddToCart}
          onAddHalfAndHalf={handleAddHalfAndHalfToCart}
          onOpenCart={() => setCartOpen(true)}
          onNavigateAdmin={() => handleNavigate('admin')}
        />
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        deliveryZones={deliveryZones}
        settings={settings}
        onUpdateQty={handleUpdateQty}
        onUpdateNotes={handleUpdateNotes}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
      />
    </div>
  );
}
