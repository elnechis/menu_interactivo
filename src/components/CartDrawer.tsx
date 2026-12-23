import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CartItem,
  DeliveryZone,
  OrderModality,
  OrderRecord,
  PaymentMethod,
  StoreSettings,
} from '../types/menu.ts';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  formatCOP,
  paymentLabel,
} from '../utils/format.ts';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  deliveryZones: DeliveryZone[];
  settings: StoreSettings;
  onUpdateQty: (key: string, delta: number) => void;
  onUpdateNotes: (key: string, notes: string) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
}

type DrawerStep = 'cart' | 'checkout' | 'confirmed';

export function CartDrawer({
  open,
  onClose,
  items,
  deliveryZones,
  settings,
  onUpdateQty,
  onUpdateNotes,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('cart');
  const [modality, setModality] = useState<OrderModality>('domicilio');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryZoneId, setDeliveryZoneId] = useState<number | ''>(
    deliveryZones[0]?.id ?? ''
  );
  const [address, setAddress] = useState('');
  const [referencePoint, setReferencePoint] = useState('');
  const [pickupTime, setPickupTime] = useState('En 25 minutos');
  const [tableNumber, setTableNumber] = useState('');
  const [partySize, setPartySize] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [cashTendered, setCashTendered] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (deliveryZones.length > 0 && deliveryZoneId === '') {
      setDeliveryZoneId(deliveryZones[0].id);
    }
  }, [deliveryZones, deliveryZoneId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const selectedZone =
    modality === 'domicilio'
      ? deliveryZones.find((z) => z.id === Number(deliveryZoneId)) ?? null
      : null;
  const deliveryFee = selectedZone ? selectedZone.fee : 0;
  const total = subtotal + deliveryFee;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (items.length === 0) {
      setErrorMsg('Agrega al menos un producto al carrito.');
      return;
    }
    if (customerName.trim().length < 2) {
      setErrorMsg('Por favor ingresa tu nombre completo.');
      return;
    }
    if (customerPhone.replace(/[^\d+]/g, '').length < 7) {
      setErrorMsg('Por favor ingresa un número de teléfono o WhatsApp válido.');
      return;
    }
    if (modality === 'domicilio') {
      if (!selectedZone) {
        setErrorMsg('Selecciona tu barrio o zona de domicilio.');
        return;
      }
      if (address.trim().length < 5) {
        setErrorMsg('Ingresa la dirección exacta para el domicilio.');
        return;
      }
    } else if (modality === 'recoger' && pickupTime.trim().length < 2) {
      setErrorMsg('Indica la hora estimada de recogida.');
      return;
    } else if (modality === 'mesa' && tableNumber.trim().length < 1) {
      setErrorMsg('Ingresa el número de mesa.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modality,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          address: address.trim(),
          deliveryZoneId: modality === 'domicilio' && selectedZone ? selectedZone.id : null,
          referencePoint: referencePoint.trim(),
          pickupTime: pickupTime.trim(),
          tableNumber: tableNumber.trim(),
          partySize: partySize ? Number(partySize) : null,
          paymentMethod,
          cashTendered:
            paymentMethod === 'efectivo' && cashTendered ? Number(cashTendered) : null,
          generalNotes: generalNotes.trim(),
          items: items.map((it) => ({
            productId: it.productId,
            variantId: it.variantId,
            secondProductId: it.secondProductId ?? null,
            secondVariantId: it.secondVariantId ?? null,
            quantity: it.quantity,
            notes: it.notes.trim(),
          })),
        }),
      });

      const data = (await res.json()) as { order?: OrderRecord; error?: string };
      if (!res.ok || !data.order) {
        setErrorMsg(data.error || 'Ocurrió un problema al registrar tu pedido.');
        return;
      }

      setConfirmedOrder(data.order);
      onClearCart();
      setStep('confirmed');
    } catch {
      setErrorMsg('No pudimos conectarnos con el servidor. Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappMessage = confirmedOrder
    ? buildWhatsAppMessage(confirmedOrder, settings)
    : '';
  const whatsappUrl = confirmedOrder
    ? buildWhatsAppUrl(settings.whatsappNumber, whatsappMessage)
    : '#';

  const handleCopy = async () => {
    if (!whatsappMessage) return;
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleResetAfterConfirm = () => {
    setConfirmedOrder(null);
    setStep('cart');
    setGeneralNotes('');
    setCashTendered('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-espresso/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Carrito de compras y envío de pedido"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <aside className="relative w-full max-w-lg bg-canvas h-full flex flex-col border-l border-kraft/20 shadow-2xl">
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-surface border-b border-kraft/15 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setStep('cart');
                }}
                className="p-2 -ml-2 text-kraft hover:text-espresso rounded-lg cursor-pointer"
                aria-label="Volver al carrito"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <h2 className="font-display text-xl font-bold text-espresso truncate">
              {step === 'cart' && 'Tu carrito'}
              {step === 'checkout' && 'Datos del pedido'}
              {step === 'confirmed' && 'Pedido listo para WhatsApp'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-kraft hover:text-espresso rounded-lg cursor-pointer"
            aria-label="Cerrar carrito"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-full bg-surface-muted flex items-center justify-center text-kraft">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-base font-semibold text-espresso">
                      Tu carrito está vacío
                    </p>
                    <p className="text-sm text-kraft max-w-xs mx-auto">
                      Explora nuestras pizzas, hamburguesas, asados y bebidas para armar tu pedido.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-tomato rounded-lg hover:bg-tomato-hover transition-colors cursor-pointer"
                  >
                    Ver el menú
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item) => (
                    <div
                      key={item.key}
                      className="bg-surface border border-kraft/15 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-kraft">{item.categoryName}</p>
                          <h3 className="text-sm sm:text-base font-semibold text-espresso">
                            {item.productName}
                            {item.variantName ? ` (${item.variantName})` : ''}
                          </h3>
                          <p className="text-xs text-kraft tabular-nums mt-0.5">
                            {formatCOP(item.unitPrice)} c/u
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-sm sm:text-base font-semibold text-espresso tabular-nums">
                            {formatCOP(item.unitPrice * item.quantity)}
                          </p>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`cart-note-${item.key}`}
                          className="block text-xs font-medium text-kraft mb-1"
                        >
                          Observaciones de este plato
                        </label>
                        <input
                          id={`cart-note-${item.key}`}
                          type="text"
                          value={item.notes}
                          onChange={(e) => onUpdateNotes(item.key, e.target.value)}
                          maxLength={180}
                          placeholder="Ej: Sin cebolla, borde de queso, salsa aparte..."
                          className="w-full px-3 py-2 text-xs sm:text-sm bg-canvas border border-kraft/20 rounded-lg text-espresso placeholder:text-kraft/60 focus:outline-none focus:ring-2 focus:ring-tomato/40"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="inline-flex items-center border border-kraft/20 rounded-lg bg-canvas">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, -1)}
                            className="p-2 text-espresso hover:bg-surface-muted rounded-l-lg cursor-pointer"
                            aria-label={`Disminuir cantidad de ${item.productName}`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-sm font-semibold tabular-nums text-espresso">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, 1)}
                            className="p-2 text-espresso hover:bg-surface-muted rounded-r-lg cursor-pointer"
                            aria-label={`Aumentar cantidad de ${item.productName}`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-kraft hover:text-tomato transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Quitar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-5">
              {/* Modality selector */}
              <div>
                <p className="text-xs font-semibold text-kraft mb-2">
                  ¿Cómo deseas recibir tu pedido?
                </p>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-surface-muted rounded-xl">
                  {(
                    [
                      { id: 'domicilio', label: 'Domicilio' },
                      { id: 'recoger', label: 'Para recoger' },
                      { id: 'mesa', label: 'Para la mesa' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setErrorMsg('');
                        setModality(opt.id);
                      }}
                      className={`py-2.5 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        modality === opt.id
                          ? 'bg-surface text-espresso shadow-xs'
                          : 'text-kraft hover:text-espresso'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Customer Identification (no registration needed) */}
              <div className="space-y-3 bg-surface border border-kraft/15 rounded-xl p-4">
                <p className="text-sm font-semibold text-espresso">
                  Tus datos de contacto (sin registro)
                </p>
                <div>
                  <label htmlFor="cust-name" className="block text-xs font-medium text-kraft mb-1">
                    Nombre completo *
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej: Laura Martínez"
                    className="w-full px-3 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
                  />
                </div>
                <div>
                  <label htmlFor="cust-phone" className="block text-xs font-medium text-kraft mb-1">
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    id="cust-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Ej: 300 123 4567"
                    className="w-full px-3 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
                  />
                </div>
              </div>

              {/* Modality specific fields */}
              {modality === 'domicilio' && (
                <div className="space-y-3 bg-surface border border-kraft/15 rounded-xl p-4">
                  <p className="text-sm font-semibold text-espresso">Datos de entrega a domicilio</p>
                  <div>
                    <label htmlFor="zone-select" className="block text-xs font-medium text-kraft mb-1">
                      Barrio o zona *
                    </label>
                    <select
                      id="zone-select"
                      required
                      value={deliveryZoneId}
                      onChange={(e) => setDeliveryZoneId(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
                    >
                      {deliveryZones.map((zone) => (
                        <option key={zone.id} value={zone.id}>
                          {zone.name} — {formatCOP(zone.fee)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cust-address" className="block text-xs font-medium text-kraft mb-1">
                      Dirección exacta *
                    </label>
                    <input
                      id="cust-address"
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Ej: Calle 45 # 28 - 14 Apto 302"
                      className="w-full px-3 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
                    />
                  </div>
                  <div>
                    <label htmlFor="cust-ref" className="block text-xs font-medium text-kraft mb-1">
                      Punto de referencia o conjunto (opcional)
                    </label>
                    <input
                      id="cust-ref"
                      type="text"
                      value={referencePoint}
                      onChange={(e) => setReferencePoint(e.target.value)}
                      placeholder="Ej: Frente al parque, portería 2"
                      className="w-full px-3 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
                    />
                  </div>
                </div>
              )}

              {modality === 'recoger' && (
                <div className="space-y-3 bg-surface border border-kraft/15 rounded-xl p-4">
                  <p className="text-sm font-semibold text-espresso">Detalles para recoger en el local</p>
                  <div>
                    <label htmlFor="pickup-time" className="block text-xs font-medium text-kraft mb-1">
                      Hora estimada de recogida *
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {['En 20 minutos', 'En 30 minutos', 'En 45 minutos'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setPickupTime(preset)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                            pickupTime === preset
                              ? 'bg-espresso text-white border-espresso'
                              : 'bg-canvas text-kraft border-kraft/25 hover:text-espresso'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <input
                      id="pickup-time"
                      type="text"
                      required
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                      placeholder="Ej: 7:30 p. m. o en 25 min"
                      className="w-full px-3 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
                    />
                  </div>
                </div>
              )}

              {modality === 'mesa' && (
                <div className="space-y-3 bg-surface border border-kraft/15 rounded-xl p-4">
                  <p className="text-sm font-semibold text-espresso">Detalles de tu mesa</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="table-num" className="block text-xs font-medium text-kraft mb-1">
                        Número de mesa *
                      </label>
                      <input
                        id="table-num"
                        type="text"
                        required
                        value={tableNumber}
                        onChange={(e) => setTableNumber(e.target.value)}
                        placeholder="Ej: 4"
                        className="w-full px-3 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
                      />
                    </div>
                    <div>
                      <label htmlFor="party-size" className="block text-xs font-medium text-kraft mb-1">
                        Personas (opcional)
                      </label>
                      <input
                        id="party-size"
                        type="number"
                        min={1}
                        max={30}
                        value={partySize}
                        onChange={(e) => setPartySize(e.target.value)}
                        placeholder="Ej: 3"
                        className="w-full px-3 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso focus:outline-none focus:ring-2 focus:ring-tomato/40"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Payment Method */}
              <div className="space-y-3 bg-surface border border-kraft/15 rounded-xl p-4">
                <p className="text-sm font-semibold text-espresso">Método de pago</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['efectivo', 'nequi', 'daviplata', 'datafono'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`py-2.5 px-3 text-xs sm:text-sm font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                        paymentMethod === method
                          ? 'border-tomato bg-tomato/8 text-espresso font-semibold'
                          : 'border-kraft/20 bg-canvas text-kraft hover:text-espresso'
                      }`}
                    >
                      {paymentLabel(method)}
                    </button>
                  ))}
                </div>

                {paymentMethod === 'efectivo' && (
                  <div>
                    <label htmlFor="cash-tendered" className="block text-xs font-medium text-kraft mb-1">
                      ¿Con cuánto pagas? (opcional, para llevar cambio)
                    </label>
                    <input
                      id="cash-tendered"
                      type="number"
                      min={0}
                      step={1000}
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      placeholder="Ej: 50000"
                      className="w-full px-3 py-2.5 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso tabular-nums focus:outline-none focus:ring-2 focus:ring-tomato/40"
                    />
                    {Number(cashTendered) > total && (
                      <p className="text-xs text-kraft mt-1 tabular-nums">
                        Cambio estimado: <strong className="text-espresso">{formatCOP(Number(cashTendered) - total)}</strong>
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* General Order Observations */}
              <div className="bg-surface border border-kraft/15 rounded-xl p-4">
                <label htmlFor="general-notes" className="block text-sm font-semibold text-espresso mb-1.5">
                  Observaciones generales del pedido
                </label>
                <textarea
                  id="general-notes"
                  rows={2}
                  maxLength={400}
                  value={generalNotes}
                  onChange={(e) => setGeneralNotes(e.target.value)}
                  placeholder="Ej: Cubiertos y servilletas adicionales, el timbre no suena..."
                  className="w-full px-3 py-2 text-sm bg-canvas border border-kraft/25 rounded-lg text-espresso placeholder:text-kraft/60 focus:outline-none focus:ring-2 focus:ring-tomato/40"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="px-4 py-3 text-sm text-tomato bg-tomato/10 border border-tomato/30 rounded-lg"
                >
                  {errorMsg}
                </div>
              )}
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-5">
              <div className="bg-surface border border-emerald-700/25 rounded-xl p-5 space-y-2">
                <div className="flex items-center gap-2.5 text-emerald-800">
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">
                      Pedido registrado
                    </p>
                    <h3 className="text-lg font-bold font-mono text-espresso">
                      #{confirmedOrder.orderCode}
                    </h3>
                  </div>
                </div>
                <p className="text-sm text-kraft">
                  Tu pedido ya quedó guardado. Ahora pulsa el botón verde para abrir WhatsApp y enviarlo directamente a Juancho ({settings.whatsappDisplay}).
                </p>
              </div>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 text-sm sm:text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors"
              >
                <span>Enviar pedido por WhatsApp ({settings.whatsappDisplay})</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>

              <div className="bg-surface border border-kraft/15 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-kraft">Resumen del mensaje</p>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-espresso hover:text-tomato cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
                  </button>
                </div>
                <pre className="text-xs text-espresso whitespace-pre-wrap font-sans leading-relaxed bg-canvas p-3 rounded-lg border border-kraft/10 max-h-64 overflow-y-auto">
                  {whatsappMessage}
                </pre>
              </div>

              <button
                type="button"
                onClick={handleResetAfterConfirm}
                className="w-full py-2.5 text-sm font-semibold text-espresso bg-surface-muted hover:bg-kraft/15 rounded-lg transition-colors cursor-pointer"
              >
                Volver al menú
              </button>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step === 'cart' && items.length > 0 && (
          <div className="px-5 py-4 bg-surface border-t border-kraft/15 space-y-3 shrink-0">
            <div className="flex items-center justify-between text-sm">
              <span className="text-kraft">Subtotal productos</span>
              <span className="text-lg font-bold text-espresso tabular-nums">
                {formatCOP(subtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStep('checkout')}
              className="w-full py-3 px-4 text-sm sm:text-base font-semibold text-white bg-tomato hover:bg-tomato-hover rounded-xl transition-colors cursor-pointer"
            >
              Continuar con el pedido
            </button>
          </div>
        )}

        {step === 'checkout' && (
          <div className="px-5 py-4 bg-surface border-t border-kraft/15 space-y-3 shrink-0">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-kraft">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCOP(subtotal)}</span>
              </div>
              {modality === 'domicilio' && (
                <div className="flex justify-between text-kraft">
                  <span>Domicilio ({selectedZone?.name ?? 'Selecciona zona'})</span>
                  <span className="tabular-nums">{formatCOP(deliveryFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-espresso pt-1 border-t border-kraft/10">
                <span>Total a pagar</span>
                <span className="tabular-nums">{formatCOP(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm sm:text-base font-semibold text-white bg-tomato hover:bg-tomato-hover disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
            >
              {submitting ? 'Registrando pedido...' : 'Confirmar y enviar por WhatsApp'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
