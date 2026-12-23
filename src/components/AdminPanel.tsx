import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardList,
  Database,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Utensils,
} from 'lucide-react';
import type {
  Category,
  DeliveryZone,
  OrderRecord,
  OrderStatus,
  Product,
  StoreSettings,
} from '../types/menu.ts';
import {
  getCategoryFallbackImage,
  resolveProductImage,
  sanitizeClientImageUrl,
} from '../utils/categoryImages.ts';
import { formatCOP, modalityLabel, paymentLabel } from '../utils/format.ts';

interface AdminPanelProps {
  onMenuMutated: () => void;
}

type AdminTab = 'orders' | 'products' | 'categories' | 'zones';

interface AdminOverviewPayload {
  categories: Category[];
  products: Product[];
  deliveryZones: DeliveryZone[];
  settings: StoreSettings;
  orders: OrderRecord[];
  storageMode: 'mysql' | 'local';
}

interface ProductFormState {
  id: number | null;
  categoryId: number;
  name: string;
  description: string;
  price: string;
  hasVariants: boolean;
  variants: Array<{ name: string; price: string }>;
  imageUrl: string;
  showPhoto: boolean;
  available: boolean;
  featured: boolean;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente: 'Pendiente',
  preparando: 'En preparación',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

const STATUS_CLASSES: Record<OrderStatus, string> = {
  pendiente: 'text-amber-800 bg-amber-100/80 border-amber-300',
  preparando: 'text-sky-900 bg-sky-100/80 border-sky-300',
  entregado: 'text-emerald-900 bg-emerald-100/80 border-emerald-300',
  cancelado: 'text-red-900 bg-red-100/80 border-red-300',
};

export function AdminPanel({ onMenuMutated }: AdminPanelProps) {
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [storageMode, setStorageMode] = useState<'mysql' | 'local'>('local');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string>('');

  // Login / Setup form state
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginConfirmPass, setLoginConfirmPass] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard data
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('todos');
  const [productCatFilter, setProductCatFilter] = useState<string>('todas');
  const [productSearch, setProductSearch] = useState('');

  // Product modal / form
  const [productForm, setProductForm] = useState<ProductFormState | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [togglingGlobalPhotos, setTogglingGlobalPhotos] = useState(false);

  // Category form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSort, setCatSort] = useState('11');
  const [editingCatId, setEditingCatId] = useState<number | null>(null);

  // Delivery zone form
  const [zoneName, setZoneName] = useState('');
  const [zoneFee, setZoneFee] = useState('');
  const [editingZoneId, setEditingZoneId] = useState<number | null>(null);

  // Settings form
  const [settingsForm, setSettingsForm] = useState<StoreSettings | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2800);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((data: { needsSetup?: boolean; storageMode?: 'mysql' | 'local' }) => {
        if (!active) return;
        setNeedsSetup(Boolean(data.needsSetup));
        if (data.storageMode) setStorageMode(data.storageMode);
      })
      .catch(() => {
        if (active) setAuthError('No se pudo verificar el estado de administración.');
      })
      .finally(() => {
        if (active) setAuthStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchOverview = useCallback(async (token: string) => {
    setLoadingData(true);
    setDataError('');
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAuthToken(null);
        setAuthError('Tu sesión expiró. Inicia sesión nuevamente.');
        return;
      }
      const data = (await res.json()) as AdminOverviewPayload & { error?: string };
      if (!res.ok) {
        setDataError(data.error || 'Error cargando datos del panel.');
        return;
      }
      setCategories(data.categories);
      setProducts(data.products);
      setDeliveryZones(data.deliveryZones);
      setOrders(data.orders);
      setSettings(data.settings);
      setSettingsForm(data.settings);
      setStorageMode(data.storageMode);
    } catch {
      setDataError('Error de conexión cargando el panel.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      void fetchOverview(authToken);
    }
  }, [authToken, fetchOverview]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (loginPass !== loginConfirmPass) {
      setAuthError('Las contraseñas no coinciden.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUser.trim(), password: loginPass }),
      });
      const data = (await res.json()) as { token?: string; username?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'No se pudo configurar el administrador.');
        return;
      }
      setNeedsSetup(false);
      setAdminUsername(data.username ?? loginUser.trim());
      setAuthToken(data.token);
      setLoginPass('');
      setLoginConfirmPass('');
    } catch {
      setAuthError('Error de red al crear la cuenta.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUser.trim(), password: loginPass }),
      });
      const data = (await res.json()) as { token?: string; username?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Credenciales incorrectas.');
        return;
      }
      setAdminUsername(data.username ?? loginUser.trim());
      setAuthToken(data.token);
      setLoginPass('');
    } catch {
      setAuthError('Error de red al iniciar sesión.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'todos') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (productCatFilter !== 'todas' && String(p.categoryId) !== productCatFilter) {
        return false;
      }
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.categoryName.toLowerCase().includes(q);
    });
  }, [products, productCatFilter, productSearch]);

  const handleOrderStatusChange = async (orderId: number, status: OrderStatus) => {
    if (!authToken) return;
    const res = await fetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      showToast(`Estado actualizado a ${STATUS_LABELS[status]}`);
    }
  };

  const handleToggleProductAvailability = async (product: Product) => {
    if (!authToken) return;
    const nextAvail = !product.available;
    const res = await fetch(`/api/admin/products/${product.id}/availability`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ available: nextAvail }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, available: nextAvail } : p))
      );
      onMenuMutated();
      showToast(nextAvail ? `${product.name} marcado disponible` : `${product.name} marcado agotado`);
    }
  };

  const handleToggleProductPhoto = async (product: Product) => {
    if (!authToken) return;
    const nextShowPhoto = !product.showPhoto;
    const res = await fetch(`/api/admin/products/${product.id}/photo`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ showPhoto: nextShowPhoto }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, showPhoto: nextShowPhoto } : p))
      );
      onMenuMutated();
      showToast(
        nextShowPhoto
          ? `Fotografía habilitada para ${product.name}`
          : `Fotografía ocultada para ${product.name}`
      );
    }
  };

  const handleToggleGlobalPhotos = async () => {
    if (!authToken || !settings || togglingGlobalPhotos) return;
    const nextShowPhotos = !settings.showPhotos;
    setTogglingGlobalPhotos(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ showPhotos: nextShowPhotos }),
      });
      if (res.ok) {
        const data = (await res.json()) as { settings: StoreSettings };
        setSettings(data.settings);
        setSettingsForm(data.settings);
        onMenuMutated();
        showToast(
          nextShowPhotos
            ? 'Fotografías habilitadas en todo el menú'
            : 'Fotografías ocultadas en todo el menú'
        );
      }
    } finally {
      setTogglingGlobalPhotos(false);
    }
  };

  const handleUploadDishImage = async (file: File) => {
    if (!authToken || !productForm) return;
    setUploadError('');
    const allowedTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.type.toLowerCase())) {
      setUploadError('Formato no soportado. Usa JPG, PNG o WebP.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setUploadError('La imagen debe pesar máximo 4 MB.');
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          mimeType: file.type,
          dataBase64: dataUrl,
        }),
      });
      const data = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !data.imageUrl) {
        setUploadError(data.error || 'No se pudo subir la imagen.');
        return;
      }
      setProductForm((prev) => (prev ? { ...prev, imageUrl: data.imageUrl ?? '' } : prev));
      showToast('Fotografía subida correctamente');
    } catch {
      setUploadError('Error de conexión al subir la fotografía.');
    } finally {
      setUploadingImage(false);
    }
  };

  const openNewProductForm = () => {
    setUploadError('');
    setProductForm({
      id: null,
      categoryId: categories[0]?.id ?? 1,
      name: '',
      description: '',
      price: '20000',
      hasVariants: false,
      variants: [
        { name: 'Small', price: '25000' },
        { name: 'Medium', price: '35000' },
        { name: 'Large', price: '45000' },
      ],
      imageUrl: '',
      showPhoto: true,
      available: true,
      featured: false,
    });
  };

  const openEditProductForm = (product: Product) => {
    setUploadError('');
    setProductForm({
      id: product.id,
      categoryId: product.categoryId,
      name: product.name,
      description: product.description,
      price: String(product.price),
      hasVariants: product.hasVariants,
      variants:
        product.variants.length > 0
          ? product.variants.map((v) => ({ name: v.name, price: String(v.price) }))
          : [
              { name: 'Small', price: '25000' },
              { name: 'Medium', price: '35000' },
              { name: 'Large', price: '45000' },
            ],
      imageUrl: product.imageUrl ?? '',
      showPhoto: product.showPhoto !== false,
      available: product.available,
      featured: product.featured,
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !productForm) return;
    setSavingProduct(true);
    try {
      const payload = {
        categoryId: productForm.categoryId,
        name: productForm.name.trim(),
        description: productForm.description.trim(),
        price: Number(productForm.price) || 0,
        hasVariants: productForm.hasVariants,
        variants: productForm.hasVariants
          ? productForm.variants.map((v) => ({
              name: v.name.trim(),
              price: Number(v.price) || 0,
            }))
          : [],
        imageUrl: productForm.imageUrl.trim(),
        showPhoto: productForm.showPhoto,
        available: productForm.available,
        featured: productForm.featured,
      };
      const isEdit = productForm.id !== null;
      const url = isEdit ? `/api/admin/products/${productForm.id}` : '/api/admin/products';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setProductForm(null);
        await fetchOverview(authToken);
        onMenuMutated();
        showToast(isEdit ? 'Producto actualizado' : 'Producto creado');
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!authToken) return;
    const res = await fetch(`/api/admin/products/${product.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      onMenuMutated();
      showToast(`${product.name} eliminado`);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !catName.trim()) return;
    const isEdit = editingCatId !== null;
    const res = await fetch(
      isEdit ? `/api/admin/categories/${editingCatId}` : '/api/admin/categories',
      {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: catName.trim(),
          description: catDesc.trim(),
          sortOrder: Number(catSort) || 1,
          active: true,
        }),
      }
    );
    if (res.ok) {
      setCatName('');
      setCatDesc('');
      setCatSort('11');
      setEditingCatId(null);
      await fetchOverview(authToken);
      onMenuMutated();
      showToast(isEdit ? 'Categoría actualizada' : 'Categoría creada');
    }
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !zoneName.trim()) return;
    const isEdit = editingZoneId !== null;
    const res = await fetch(
      isEdit ? `/api/admin/delivery-zones/${editingZoneId}` : '/api/admin/delivery-zones',
      {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: zoneName.trim(),
          fee: Number(zoneFee) || 0,
          active: true,
        }),
      }
    );
    if (res.ok) {
      setZoneName('');
      setZoneFee('');
      setEditingZoneId(null);
      await fetchOverview(authToken);
      onMenuMutated();
      showToast(isEdit ? 'Zona actualizada' : 'Zona agregada');
    }
  };

  const handleDeleteZone = async (zoneId: number) => {
    if (!authToken) return;
    const res = await fetch(`/api/admin/delivery-zones/${zoneId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      setDeliveryZones((prev) => prev.filter((z) => z.id !== zoneId));
      onMenuMutated();
      showToast('Zona eliminada');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !settingsForm) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(settingsForm),
    });
    if (res.ok) {
      const data = (await res.json()) as { settings: StoreSettings };
      setSettings(data.settings);
      setSettingsForm(data.settings);
      onMenuMutated();
      showToast('Ajustes de tienda guardados');
    }
  };

  if (authStatusLoading) {
    return (
      <div className="max-w-md mx-auto my-16 px-4 text-center text-sm text-kraft">
        Verificando acceso administrativo...
      </div>
    );
  }

  // First-run Setup or Login Screen
  if (!authToken) {
    return (
      <main className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="bg-surface border border-kraft/15 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-kraft">
              <ShieldCheck className="w-4 h-4 text-tomato" />
              <span>Administración Juancho Pizza & Tradición</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-espresso">
              {needsSetup ? 'Crear cuenta administradora' : 'Iniciar sesión'}
            </h1>
            <p className="text-sm text-kraft">
              {needsSetup
                ? 'Es la primera vez que ingresas. Define el usuario y contraseña para proteger el catálogo, precios y pedidos.'
                : 'Ingresa tus credenciales para gestionar la carta, tarifas de domicilio y pedidos.'}
            </p>
          </div>

          <form
            onSubmit={needsSetup ? handleSetupSubmit : handleLoginSubmit}
            className="space-y-4"
          >
            <div>
              <label htmlFor="adm-user" className="block text-xs font-medium text-kraft mb-1">
                Usuario
              </label>
              <input
                id="adm-user"
                type="text"
                required
                minLength={3}
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="Ej: juancho_admin"
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
              />
            </div>

            <div>
              <label htmlFor="adm-pass" className="block text-xs font-medium text-kraft mb-1">
                Contraseña
              </label>
              <input
                id="adm-pass"
                type="password"
                required
                minLength={needsSetup ? 6 : 1}
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
              />
            </div>

            {needsSetup && (
              <div>
                <label htmlFor="adm-pass2" className="block text-xs font-medium text-kraft mb-1">
                  Confirmar contraseña
                </label>
                <input
                  id="adm-pass2"
                  type="password"
                  required
                  minLength={6}
                  value={loginConfirmPass}
                  onChange={(e) => setLoginConfirmPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
                />
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-xs sm:text-sm text-tomato bg-tomato/10 border border-tomato/30 rounded-lg"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-tomato hover:bg-tomato-hover disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {authSubmitting
                ? 'Procesando...'
                : needsSetup
                  ? 'Guardar y entrar al panel'
                  : 'Ingresar al panel'}
            </button>
          </form>

          <p className="text-xs text-kraft pt-2 border-t border-kraft/10">
            Motor activo:{' '}
            <strong className="text-espresso">
              {storageMode === 'mysql' ? 'MySQL (Hostinger)' : 'Respaldo local automático'}
            </strong>
          </p>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row bg-canvas">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-surface border-b lg:border-b-0 lg:border-r border-kraft/15 p-4 lg:p-5 flex flex-col justify-between gap-6">
        <div className="space-y-4">
          <div className="px-2">
            <p className="text-xs text-kraft">Panel administrativo</p>
            <p className="text-sm font-semibold text-espresso truncate">{adminUsername}</p>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(
              [
                { id: 'orders', label: 'Pedidos', icon: ClipboardList },
                { id: 'products', label: 'Menú y Precios', icon: Utensils },
                { id: 'categories', label: 'Categorías', icon: Layers },
                { id: 'zones', label: 'Domicilio y Ajustes', icon: MapPin },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-espresso text-white'
                      : 'text-kraft hover:text-espresso hover:bg-surface-muted'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block space-y-3 pt-4 border-t border-kraft/15">
          <div className="flex items-center gap-2 text-xs text-kraft px-2">
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span>
              {storageMode === 'mysql' ? 'MySQL Conectado' : 'Base local de pruebas'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAuthToken(null)}
            className="w-full inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-kraft hover:text-tomato hover:bg-surface-muted rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-kraft/15 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-espresso">
              {activeTab === 'orders' && 'Gestión de Pedidos'}
              {activeTab === 'products' && 'Menú y Precios'}
              {activeTab === 'categories' && 'Categorías de la Carta'}
              {activeTab === 'zones' && 'Zonas de Domicilio y Tienda'}
            </h1>
            <p className="text-sm text-kraft">
              {activeTab === 'orders' && `${orders.length} pedidos registrados`}
              {activeTab === 'products' && `${products.length} productos en catálogo`}
              {activeTab === 'categories' && `${categories.length} categorías configuradas`}
              {activeTab === 'zones' && 'Configura tarifas por barrio y línea WhatsApp'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {toastMsg && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 px-3 py-1.5 bg-emerald-100 rounded-lg">
                <Check className="w-3.5 h-3.5" />
                {toastMsg}
              </span>
            )}
            <button
              type="button"
              onClick={() => authToken && fetchOverview(authToken)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-espresso bg-surface border border-kraft/20 hover:border-kraft/40 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
            {activeTab === 'products' && (
              <button
                type="button"
                onClick={openNewProductForm}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-tomato hover:bg-tomato-hover rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo producto</span>
              </button>
            )}
          </div>
        </div>

        {dataError && (
          <div className="p-4 text-sm text-tomato bg-tomato/10 border border-tomato/30 rounded-xl">
            {dataError}
          </div>
        )}

        {/* TAB: ORDERS */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="inline-flex flex-wrap gap-1 p-1 bg-surface-muted rounded-lg">
              {(['todos', 'pendiente', 'preparando', 'entregado', 'cancelado'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      orderStatusFilter === st
                        ? 'bg-surface text-espresso font-semibold shadow-xs'
                        : 'text-kraft hover:text-espresso'
                    }`}
                  >
                    {st === 'todos' ? 'Todos' : STATUS_LABELS[st]}
                  </button>
                )
              )}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-surface border border-kraft/15 rounded-xl p-10 text-center space-y-2">
                <p className="text-base font-semibold text-espresso">No hay pedidos registrados aún</p>
                <p className="text-sm text-kraft">
                  Cuando los clientes confirmen pedidos desde la carta web, aparecerán aquí con su detalle completo.
                </p>
              </div>
            ) : (
              <div className="bg-surface border border-kraft/15 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-kraft/15 bg-surface-muted/50 text-xs text-kraft">
                        <th className="py-3 px-4 font-semibold">Código</th>
                        <th className="py-3 px-4 font-semibold">Cliente & Modalidad</th>
                        <th className="py-3 px-4 font-semibold">Detalle y Observaciones</th>
                        <th className="py-3 px-4 font-semibold text-right">Total</th>
                        <th className="py-3 px-4 font-semibold">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-kraft/10">
                      {filteredOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-surface-muted/30 align-top">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-mono font-semibold text-espresso">
                              #{order.orderCode}
                            </p>
                            <p className="text-xs text-kraft tabular-nums mt-0.5">
                              {new Date(order.createdAt).toLocaleString('es-CO', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 space-y-1 min-w-[200px]">
                            <p className="font-semibold text-espresso">{order.customerName}</p>
                            <p className="text-xs text-kraft tabular-nums">{order.customerPhone}</p>
                            <p className="text-xs font-medium text-tomato">
                              {modalityLabel(order.modality)} · {paymentLabel(order.paymentMethod)}
                            </p>
                            {order.modality === 'domicilio' && (
                              <p className="text-xs text-kraft">
                                {order.deliveryZoneName}: {order.address}
                                {order.referencePoint ? ` (${order.referencePoint})` : ''}
                              </p>
                            )}
                            {order.modality === 'recoger' && (
                              <p className="text-xs text-kraft">Recoge: {order.pickupTime}</p>
                            )}
                            {order.modality === 'mesa' && (
                              <p className="text-xs text-kraft">
                                Mesa {order.tableNumber}
                                {order.partySize ? ` · ${order.partySize} personas` : ''}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 space-y-1.5 min-w-[240px]">
                            <ul className="space-y-1 text-xs text-espresso">
                              {order.items.map((it) => (
                                <li key={it.id}>
                                  <span className="font-semibold tabular-nums">{it.quantity}x</span>{' '}
                                  {it.productName}
                                  {it.variantName ? ` (${it.variantName})` : ''}
                                  {it.notes && (
                                    <span className="block text-kraft italic pl-4">
                                      Obs: {it.notes}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                            {order.generalNotes && (
                              <p className="text-xs text-espresso bg-surface-muted px-2.5 py-1.5 rounded">
                                Nota general: {order.generalNotes}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <p className="font-semibold tabular-nums text-espresso">
                              {formatCOP(order.total)}
                            </p>
                            {order.deliveryFee > 0 && (
                              <p className="text-xs text-kraft tabular-nums">
                                Envío: {formatCOP(order.deliveryFee)}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <select
                              aria-label={`Estado pedido ${order.orderCode}`}
                              value={order.status}
                              onChange={(e) =>
                                handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                              }
                              className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border cursor-pointer ${STATUS_CLASSES[order.status]}`}
                            >
                              {(['pendiente', 'preparando', 'entregado', 'cancelado'] as OrderStatus[]).map(
                                (st) => (
                                  <option key={st} value={st}>
                                    {STATUS_LABELS[st]}
                                  </option>
                                )
                              )}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: PRODUCTS */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Filtrar por categoría"
                  value={productCatFilter}
                  onChange={(e) => setProductCatFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-surface border border-kraft/20 rounded-lg text-espresso"
                >
                  <option value="todas">Todas las categorías</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <input
                  type="search"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Buscar producto..."
                  className="px-3.5 py-2 text-sm bg-surface border border-kraft/20 rounded-lg text-espresso w-64"
                />
              </div>

              {settings && (
                <button
                  type="button"
                  disabled={togglingGlobalPhotos}
                  onClick={handleToggleGlobalPhotos}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                    settings.showPhotos
                      ? 'bg-emerald-100/80 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                      : 'bg-surface text-kraft border-kraft/25 hover:text-espresso'
                  }`}
                >
                  {settings.showPhotos ? (
                    <Eye className="w-4 h-4 shrink-0" />
                  ) : (
                    <EyeOff className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    Fotografías del menú: {settings.showPhotos ? 'Habilitadas' : 'Deshabilitadas'}
                  </span>
                </button>
              )}
            </div>

            {productForm && (
              <form
                onSubmit={handleSaveProduct}
                className="bg-surface border border-kraft/25 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-espresso">
                    {productForm.id ? 'Editar producto' : 'Nuevo producto'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setProductForm(null)}
                    className="text-xs font-medium text-kraft hover:text-espresso cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-kraft mb-1">Nombre *</label>
                    <input
                      type="text"
                      required
                      value={productForm.name}
                      onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-kraft mb-1">Categoría *</label>
                    <select
                      value={productForm.categoryId}
                      onChange={(e) =>
                        setProductForm({ ...productForm, categoryId: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-kraft mb-1">Descripción</label>
                  <textarea
                    rows={2}
                    value={productForm.description}
                    onChange={(e) =>
                      setProductForm({ ...productForm, description: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-6">
                  <label className="inline-flex items-center gap-2 text-sm text-espresso cursor-pointer">
                    <input
                      type="checkbox"
                      checked={productForm.hasVariants}
                      onChange={(e) =>
                        setProductForm({ ...productForm, hasVariants: e.target.checked })
                      }
                    />
                    <span>Tiene tamaños (Small / Medium / Large)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-espresso cursor-pointer">
                    <input
                      type="checkbox"
                      checked={productForm.available}
                      onChange={(e) =>
                        setProductForm({ ...productForm, available: e.target.checked })
                      }
                    />
                    <span>Disponible</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-espresso cursor-pointer">
                    <input
                      type="checkbox"
                      checked={productForm.featured}
                      onChange={(e) =>
                        setProductForm({ ...productForm, featured: e.target.checked })
                      }
                    />
                    <span>Favorito de la casa</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-espresso cursor-pointer">
                    <input
                      type="checkbox"
                      checked={productForm.showPhoto}
                      onChange={(e) =>
                        setProductForm({ ...productForm, showPhoto: e.target.checked })
                      }
                    />
                    <span>Mostrar fotografía en el menú</span>
                  </label>
                </div>

                {/* Fotografía del plato */}
                {(() => {
                  const selectedCat = categories.find((c) => c.id === productForm.categoryId);
                  const fallbackSrc = getCategoryFallbackImage(
                    selectedCat?.slug ?? '',
                    selectedCat?.name ?? ''
                  );
                  const previewSrc =
                    sanitizeClientImageUrl(productForm.imageUrl) || fallbackSrc;
                  return (
                    <div className="border border-kraft/15 bg-canvas/60 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-espresso">
                          <ImageIcon className="w-4 h-4 text-tomato" />
                          <span>Fotografía del plato</span>
                        </div>
                        <span className="text-xs text-kraft">
                          {productForm.imageUrl.trim()
                            ? 'Foto personalizada'
                            : 'Respaldo automático por categoría'}
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="w-20 h-20 rounded-lg overflow-hidden border border-kraft/20 bg-surface-muted shrink-0">
                          <img
                            src={previewSrc}
                            alt={productForm.name || 'Vista previa del plato'}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.src = fallbackSrc;
                            }}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-espresso bg-surface border border-kraft/25 hover:border-kraft/50 rounded-lg cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{uploadingImage ? 'Subiendo...' : 'Subir foto desde dispositivo'}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                disabled={uploadingImage}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleUploadDishImage(f);
                                  e.target.value = '';
                                }}
                                className="sr-only"
                              />
                            </label>

                            {productForm.imageUrl.trim() && (
                              <button
                                type="button"
                                onClick={() => setProductForm({ ...productForm, imageUrl: '' })}
                                className="px-3 py-1.5 text-xs font-medium text-kraft hover:text-tomato border border-kraft/20 rounded-lg cursor-pointer"
                              >
                                Usar foto por categoría
                              </button>
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-kraft mb-1">
                              O pegar URL externa (https://...)
                            </label>
                            <input
                              type="text"
                              value={productForm.imageUrl}
                              onChange={(e) =>
                                setProductForm({ ...productForm, imageUrl: e.target.value })
                              }
                              placeholder="https://... o deja vacío para usar respaldo de categoría"
                              className="w-full px-3 py-1.5 text-xs bg-surface border border-kraft/25 rounded-lg"
                            />
                          </div>

                          {uploadError && (
                            <p role="alert" className="text-xs text-tomato">
                              {uploadError}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {!productForm.hasVariants ? (
                  <div className="max-w-xs">
                    <label className="block text-xs font-medium text-kraft mb-1">
                      Precio único (COP) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      required
                      value={productForm.price}
                      onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg tabular-nums"
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-kraft">Precios por tamaño (COP)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {productForm.variants.map((v, idx) => (
                        <div key={idx} className="flex gap-2">
                          <input
                            type="text"
                            required
                            value={v.name}
                            onChange={(e) => {
                              const next = [...productForm.variants];
                              next[idx] = { ...next[idx], name: e.target.value };
                              setProductForm({ ...productForm, variants: next });
                            }}
                            placeholder="Tamaño"
                            className="w-24 px-2.5 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                          />
                          <input
                            type="number"
                            min={0}
                            step={500}
                            required
                            value={v.price}
                            onChange={(e) => {
                              const next = [...productForm.variants];
                              next[idx] = { ...next[idx], price: e.target.value };
                              setProductForm({ ...productForm, variants: next });
                            }}
                            placeholder="Precio"
                            className="flex-1 px-2.5 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-tomato hover:bg-tomato-hover rounded-lg cursor-pointer"
                  >
                    {savingProduct ? 'Guardando...' : 'Guardar producto'}
                  </button>
                </div>
              </form>
            )}

            <div className="bg-surface border border-kraft/15 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-kraft/15 bg-surface-muted/50 text-xs text-kraft">
                      <th className="py-3 px-4 font-semibold">Producto</th>
                      <th className="py-3 px-4 font-semibold">Categoría</th>
                      <th className="py-3 px-4 font-semibold">Precios</th>
                      <th className="py-3 px-4 font-semibold">Foto</th>
                      <th className="py-3 px-4 font-semibold">Disponibilidad</th>
                      <th className="py-3 px-4 font-semibold text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kraft/10">
                    {filteredProducts.map((product) => {
                      const thumbSrc = resolveProductImage(product);
                      const fallbackSrc = getCategoryFallbackImage(
                        product.categorySlug,
                        product.categoryName
                      );
                      return (
                        <tr key={product.id} className="hover:bg-surface-muted/30">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-md overflow-hidden border border-kraft/15 bg-surface-muted shrink-0">
                                <img
                                  src={thumbSrc}
                                  alt={product.name}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    e.currentTarget.src = fallbackSrc;
                                  }}
                                  className={`w-full h-full object-cover ${
                                    product.showPhoto ? '' : 'opacity-40 grayscale'
                                  }`}
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-espresso">{product.name}</p>
                                {product.description && (
                                  <p className="text-xs text-kraft line-clamp-1 max-w-md">
                                    {product.description}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-kraft whitespace-nowrap">
                            {product.categoryName}
                          </td>
                          <td className="py-3 px-4 text-xs tabular-nums text-espresso whitespace-nowrap">
                            {product.hasVariants
                              ? product.variants
                                  .map((v) => `${v.name}: ${formatCOP(v.price)}`)
                                  .join(' · ')
                              : formatCOP(product.price)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleProductPhoto(product)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                                product.showPhoto
                                  ? 'bg-emerald-100/80 text-emerald-900 border-emerald-300'
                                  : 'bg-surface-muted text-kraft border-kraft/25'
                              }`}
                            >
                              {product.showPhoto ? (
                                <Eye className="w-3.5 h-3.5" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5" />
                              )}
                              <span>{product.showPhoto ? 'Visible' : 'Oculta'}</span>
                            </button>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleProductAvailability(product)}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                                product.available
                                  ? 'bg-emerald-100/80 text-emerald-900 border-emerald-300'
                                  : 'bg-surface-muted text-kraft border-kraft/25'
                              }`}
                            >
                              {product.available ? 'Disponible' : 'Agotado'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditProductForm(product)}
                                className="p-1.5 text-kraft hover:text-espresso cursor-pointer"
                                aria-label={`Editar ${product.name}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(product)}
                                className="p-1.5 text-kraft hover:text-tomato cursor-pointer"
                                aria-label={`Eliminar ${product.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: CATEGORIES */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <form
              onSubmit={handleSaveCategory}
              className="bg-surface border border-kraft/15 rounded-xl p-5 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-espresso">
                {editingCatId ? 'Editar categoría' : 'Agregar categoría'}
              </h2>
              <div>
                <label className="block text-xs font-medium text-kraft mb-1">Nombre *</label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-kraft mb-1">Descripción</label>
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-kraft mb-1">Orden</label>
                <input
                  type="number"
                  value={catSort}
                  onChange={(e) => setCatSort(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg tabular-nums"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-tomato hover:bg-tomato-hover rounded-lg cursor-pointer"
                >
                  {editingCatId ? 'Actualizar' : 'Crear categoría'}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatName('');
                      setCatDesc('');
                    }}
                    className="px-3 py-2 text-sm text-kraft hover:text-espresso cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-2 bg-surface border border-kraft/15 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-kraft/15 bg-surface-muted/50 text-xs text-kraft">
                    <th className="py-3 px-4 font-semibold">Orden</th>
                    <th className="py-3 px-4 font-semibold">Categoría</th>
                    <th className="py-3 px-4 font-semibold text-right">Editar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kraft/10">
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-kraft">
                        {cat.sortOrder}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-espresso">{cat.name}</p>
                        {cat.description && (
                          <p className="text-xs text-kraft">{cat.description}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setCatName(cat.name);
                            setCatDesc(cat.description);
                            setCatSort(String(cat.sortOrder));
                          }}
                          className="p-1.5 text-kraft hover:text-espresso cursor-pointer"
                          aria-label={`Editar categoría ${cat.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: DELIVERY ZONES & SETTINGS */}
        {activeTab === 'zones' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="space-y-4">
              <form
                onSubmit={handleSaveZone}
                className="bg-surface border border-kraft/15 rounded-xl p-5 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-espresso">
                  {editingZoneId ? 'Editar zona de domicilio' : 'Agregar zona de domicilio'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-kraft mb-1">
                      Barrio o zona *
                    </label>
                    <input
                      type="text"
                      required
                      value={zoneName}
                      onChange={(e) => setZoneName(e.target.value)}
                      placeholder="Ej: Cabecera"
                      className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-kraft mb-1">
                      Tarifa (COP) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      required
                      value={zoneFee}
                      onChange={(e) => setZoneFee(e.target.value)}
                      placeholder="5000"
                      className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg tabular-nums"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold text-white bg-tomato hover:bg-tomato-hover rounded-lg cursor-pointer"
                  >
                    {editingZoneId ? 'Actualizar zona' : 'Agregar zona'}
                  </button>
                  {editingZoneId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingZoneId(null);
                        setZoneName('');
                        setZoneFee('');
                      }}
                      className="px-3 py-2 text-sm text-kraft hover:text-espresso cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </form>

              <div className="bg-surface border border-kraft/15 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-kraft/15 bg-surface-muted/50 text-xs text-kraft">
                      <th className="py-3 px-4 font-semibold">Zona</th>
                      <th className="py-3 px-4 font-semibold text-right">Tarifa</th>
                      <th className="py-3 px-4 font-semibold text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kraft/10">
                    {deliveryZones.map((zone) => (
                      <tr key={zone.id}>
                        <td className="py-3 px-4 font-medium text-espresso">{zone.name}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-espresso">
                          {formatCOP(zone.fee)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingZoneId(zone.id);
                                setZoneName(zone.name);
                                setZoneFee(String(zone.fee));
                              }}
                              className="p-1.5 text-kraft hover:text-espresso cursor-pointer"
                              aria-label={`Editar ${zone.name}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteZone(zone.id)}
                              className="p-1.5 text-kraft hover:text-tomato cursor-pointer"
                              aria-label={`Eliminar ${zone.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {settingsForm && settings && (
              <form
                onSubmit={handleSaveSettings}
                className="bg-surface border border-kraft/15 rounded-xl p-5 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-espresso">
                  Configuración del Restaurante y WhatsApp
                </h2>
                <div>
                  <label className="block text-xs font-medium text-kraft mb-1">
                    Nombre comercial
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.storeName}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, storeName: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-kraft mb-1">
                      Número WhatsApp (con indicativo, ej: 573045910252)
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.whatsappNumber}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-kraft mb-1">
                      Número visible (ej: 304 5910252)
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.whatsappDisplay}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, whatsappDisplay: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-kraft mb-1">
                    Frase principal
                  </label>
                  <input
                    type="text"
                    value={settingsForm.storeTagline}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, storeTagline: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-kraft mb-1">
                    Horario de atención
                  </label>
                  <input
                    type="text"
                    value={settingsForm.scheduleText}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, scheduleText: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-kraft mb-1">
                    Ubicación / Modalidad
                  </label>
                  <input
                    type="text"
                    value={settingsForm.addressText}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, addressText: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-sm text-espresso cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.showPhotos}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, showPhotos: e.target.checked })
                    }
                  />
                  <span>Mostrar fotografías de platos en la carta pública</span>
                </label>
                <div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-tomato hover:bg-tomato-hover rounded-lg cursor-pointer"
                  >
                    Guardar configuración
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
