import type { OrderModality, OrderRecord, PaymentMethod, StoreSettings } from '../types/menu.ts';

export function formatCOP(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return '$' + safe.toLocaleString('es-CO');
}

export function modalityLabel(modality: OrderModality): string {
  switch (modality) {
    case 'domicilio':
      return 'Domicilio';
    case 'recoger':
      return 'Para recoger';
    case 'mesa':
      return 'Para la mesa';
  }
}

export function paymentLabel(method: PaymentMethod): string {
  switch (method) {
    case 'efectivo':
      return 'Efectivo';
    case 'nequi':
      return 'Nequi';
    case 'daviplata':
      return 'Daviplata';
    case 'datafono':
      return 'Datáfono';
  }
}

export function buildWhatsAppMessage(order: OrderRecord, settings: StoreSettings): string {
  const lines: string[] = [];
  lines.push(`*NUEVO PEDIDO - ${settings.storeName.toUpperCase()}*`);
  lines.push(`Código: *#${order.orderCode}*`);
  lines.push(`Modalidad: *${modalityLabel(order.modality)}*`);
  lines.push('');
  lines.push('*DATOS DEL CLIENTE*');
  lines.push(`Nombre: ${order.customerName}`);
  lines.push(`Teléfono: ${order.customerPhone}`);

  if (order.modality === 'domicilio') {
    lines.push(`Zona: ${order.deliveryZoneName}`);
    lines.push(`Dirección: ${order.address}`);
    if (order.referencePoint) {
      lines.push(`Referencia: ${order.referencePoint}`);
    }
  } else if (order.modality === 'recoger') {
    lines.push(`Hora estimada de recogida: ${order.pickupTime}`);
  } else if (order.modality === 'mesa') {
    lines.push(`Mesa: ${order.tableNumber}`);
    if (order.partySize) {
      lines.push(`Personas: ${order.partySize}`);
    }
  }

  lines.push('');
  lines.push('*DETALLE DEL PEDIDO*');
  for (const item of order.items) {
    const variantStr = item.variantName ? ` (${item.variantName})` : '';
    lines.push(`• ${item.quantity}x ${item.productName}${variantStr} — ${formatCOP(item.lineTotal)}`);
    if (item.notes) {
      lines.push(`   _Obs: ${item.notes}_`);
    }
  }

  if (order.generalNotes) {
    lines.push('');
    lines.push(`*Observaciones generales:* ${order.generalNotes}`);
  }

  lines.push('');
  lines.push('*PAGO Y TOTALES*');
  lines.push(`Método de pago: ${paymentLabel(order.paymentMethod)}`);
  if (order.paymentMethod === 'efectivo' && order.cashTendered && order.cashTendered > order.total) {
    const change = order.cashTendered - order.total;
    lines.push(`Paga con: ${formatCOP(order.cashTendered)} (Cambio: ${formatCOP(change)})`);
  }
  lines.push(`Subtotal: ${formatCOP(order.subtotal)}`);
  if (order.modality === 'domicilio') {
    lines.push(`Domicilio (${order.deliveryZoneName}): ${formatCOP(order.deliveryFee)}`);
  }
  lines.push(`*TOTAL A PAGAR: ${formatCOP(order.total)}*`);

  return lines.join('\n');
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const cleaned = phoneDigits.replace(/[^\d]/g, '');
  const safeDigits = cleaned.length >= 10 ? cleaned : '573045910252';
  return `https://wa.me/${safeDigits}?text=${encodeURIComponent(message)}`;
}
