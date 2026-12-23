import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  createSessionToken,
  hashPassword,
  requireAdmin,
  timingSafeStringEqual,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { repo } from './server/repository.ts';
import type { CreateOrderInput, OrderModality, OrderStatus, PaymentMethod } from './src/types/menu.ts';

const VALID_MODALITIES = new Set<OrderModality>(['domicilio', 'recoger', 'mesa']);
const VALID_PAYMENTS = new Set<PaymentMethod>(['efectivo', 'nequi', 'daviplata', 'datafono']);
const VALID_STATUSES = new Set<OrderStatus>(['pendiente', 'preparando', 'entregado', 'cancelado']);

function getEnvAdminCreds(): { username: string; password: string } | null {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD?.trim();
  if (username && password) {
    return { username, password };
  }
  return null;
}

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 15;
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return true;
  }
  if (entry.count >= AUTH_MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function startServer(): Promise<void> {
  await repo.init();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  app.post(
    '/api/admin/upload-image',
    requireAdmin,
    express.json({ limit: '6mb' }),
    async (req, res) => {
      try {
        const mimeType = String(req.body?.mimeType ?? '').toLowerCase().trim();
        const rawB64 = String(req.body?.dataBase64 ?? '').trim();
        const extMap: Record<string, { ext: string; canonicalMime: string }> = {
          'image/jpeg': { ext: '.jpg', canonicalMime: 'image/jpeg' },
          'image/jpg': { ext: '.jpg', canonicalMime: 'image/jpeg' },
          'image/png': { ext: '.png', canonicalMime: 'image/png' },
          'image/webp': { ext: '.webp', canonicalMime: 'image/webp' },
        };
        const meta = extMap[mimeType];
        if (!meta || !rawB64) {
          res.status(400).json({ error: 'Formato inválido. Usa JPG, PNG o WebP.' });
          return;
        }
        const cleanedB64 = rawB64.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '');
        const buffer = Buffer.from(cleanedB64, 'base64');
        if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
          res.status(400).json({ error: 'La imagen debe pesar máximo 4 MB.' });
          return;
        }

        const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
        const isPng =
          buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
        const isWebp =
          buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
          buffer.subarray(8, 12).toString('ascii') === 'WEBP';

        if (
          (meta.ext === '.jpg' && !isJpeg) ||
          (meta.ext === '.png' && !isPng) ||
          (meta.ext === '.webp' && !isWebp)
        ) {
          res.status(400).json({ error: 'El archivo no corresponde a una imagen válida.' });
          return;
        }

        const safeFileName = `${crypto.randomUUID()}${meta.ext}`;
        const imageUrl = await repo.saveUploadedImage(safeFileName, meta.canonicalMime, buffer);
        res.status(201).json({ imageUrl });
      } catch {
        res.status(400).json({ error: 'No se pudo procesar la imagen.' });
      }
    }
  );

  app.get('/api/uploads/:fileName', async (req, res) => {
    try {
      const file = await repo.getUploadedImage(String(req.params.fileName ?? ''));
      if (!file) {
        res.status(404).send('Imagen no encontrada');
        return;
      }
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(file.data);
    } catch {
      res.status(500).send('Error cargando imagen');
    }
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, storageMode: repo.getStorageMode() });
  });

  app.get('/api/menu', async (_req, res) => {
    try {
      const payload = await repo.getMenu(false);
      res.json(payload);
    } catch (err) {
      console.error('Error cargando menú:', err);
      res.status(500).json({ error: 'No se pudo cargar el menú.' });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const body = req.body as Partial<CreateOrderInput>;
      if (!body || !VALID_MODALITIES.has(body.modality as OrderModality)) {
        res.status(400).json({ error: 'Selecciona una modalidad válida (Domicilio, Para recoger o Para la mesa).' });
        return;
      }
      if (!VALID_PAYMENTS.has(body.paymentMethod as PaymentMethod)) {
        res.status(400).json({ error: 'Selecciona un método de pago válido.' });
        return;
      }

      const customerName = String(body.customerName ?? '').trim();
      const customerPhone = String(body.customerPhone ?? '').trim();
      if (customerName.length < 2) {
        res.status(400).json({ error: 'Ingresa tu nombre completo.' });
        return;
      }
      if (customerPhone.replace(/[^\d+]/g, '').length < 7) {
        res.status(400).json({ error: 'Ingresa un número de teléfono o WhatsApp válido.' });
        return;
      }

      const modality = body.modality as OrderModality;
      const address = String(body.address ?? '').trim().slice(0, 240);
      const deliveryZoneId = body.deliveryZoneId ? Number(body.deliveryZoneId) : null;
      const referencePoint = String(body.referencePoint ?? '').trim().slice(0, 240);
      const pickupTime = String(body.pickupTime ?? '').trim().slice(0, 60);
      const tableNumber = String(body.tableNumber ?? '').trim().slice(0, 30);
      const partySize =
        body.partySize !== null && body.partySize !== undefined && String(body.partySize).trim() !== ''
          ? Math.max(1, Math.min(50, Math.floor(Number(body.partySize))))
          : null;

      if (modality === 'domicilio') {
        if (address.length < 5) {
          res.status(400).json({ error: 'Ingresa la dirección de entrega para el domicilio.' });
          return;
        }
        if (!deliveryZoneId || !Number.isFinite(deliveryZoneId)) {
          res.status(400).json({ error: 'Selecciona el barrio o zona de domicilio.' });
          return;
        }
      } else if (modality === 'recoger') {
        if (pickupTime.length < 2) {
          res.status(400).json({ error: 'Indica la hora estimada para recoger tu pedido.' });
          return;
        }
      } else if (modality === 'mesa') {
        if (tableNumber.length < 1) {
          res.status(400).json({ error: 'Indica el número de mesa.' });
          return;
        }
      }

      if (!Array.isArray(body.items) || body.items.length === 0) {
        res.status(400).json({ error: 'Agrega al menos un producto al carrito.' });
        return;
      }

      const cashTendered =
        body.paymentMethod === 'efectivo' &&
        body.cashTendered !== null &&
        body.cashTendered !== undefined &&
        Number(body.cashTendered) > 0
          ? Math.round(Number(body.cashTendered))
          : null;

      const order = await repo.createOrder({
        modality,
        customerName: customerName.slice(0, 140),
        customerPhone: customerPhone.slice(0, 35),
        address,
        deliveryZoneId,
        referencePoint,
        pickupTime,
        tableNumber,
        partySize,
        paymentMethod: body.paymentMethod as PaymentMethod,
        cashTendered,
        generalNotes: String(body.generalNotes ?? '').trim().slice(0, 500),
        items: body.items.map((it) => ({
          productId: Number(it.productId),
          variantId: it.variantId !== null && it.variantId !== undefined ? Number(it.variantId) : null,
          secondProductId:
            it.secondProductId !== null && it.secondProductId !== undefined
              ? Number(it.secondProductId)
              : null,
          secondVariantId:
            it.secondVariantId !== null && it.secondVariantId !== undefined
              ? Number(it.secondVariantId)
              : null,
          quantity: Number(it.quantity),
          notes: String(it.notes ?? '').trim().slice(0, 250),
        })),
      });

      res.status(201).json({ order });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'No se pudo procesar el pedido.' });
    }
  });

  // Admin Auth
  app.get('/api/admin/auth/status', async (_req, res) => {
    try {
      const envCreds = getEnvAdminCreds();
      const adminCount = await repo.getAdminCount();
      res.json({
        envConfigured: Boolean(envCreds),
        needsSetup: !envCreds && adminCount === 0,
        storageMode: repo.getStorageMode(),
      });
    } catch (err) {
      console.error('Error auth status:', err);
      res.status(500).json({ error: 'Error consultando estado administrativo.' });
    }
  });

  app.post('/api/admin/auth/setup', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkAuthRateLimit(clientIp)) {
        res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos antes de reintentar.' });
        return;
      }
      if (getEnvAdminCreds()) {
        res.status(403).json({ error: 'Las credenciales de administrador están definidas por entorno.' });
        return;
      }
      const username = String(req.body?.username ?? '').trim();
      const password = String(req.body?.password ?? '');
      if (username.length < 3 || username.length > 50) {
        res.status(400).json({ error: 'El usuario debe tener entre 3 y 50 caracteres.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
        return;
      }
      const passwordHash = hashPassword(password);
      const created = await repo.createFirstAdmin(username, passwordHash);
      if (!created) {
        res.status(409).json({ error: 'Ya existe una cuenta administradora configurada.' });
        return;
      }
      const token = createSessionToken(username);
      res.status(201).json({ token, username });
    } catch (err) {
      console.error('Error setup admin:', err);
      res.status(500).json({ error: 'No se pudo crear el administrador inicial.' });
    }
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkAuthRateLimit(clientIp)) {
        res.status(429).json({ error: 'Demasiados intentos fallidos. Intenta nuevamente en 15 minutos.' });
        return;
      }
      const username = String(req.body?.username ?? '').trim();
      const password = String(req.body?.password ?? '');
      if (!username || !password) {
        res.status(400).json({ error: 'Ingresa usuario y contraseña.' });
        return;
      }

      const envCreds = getEnvAdminCreds();
      if (envCreds) {
        if (
          timingSafeStringEqual(username, envCreds.username) &&
          timingSafeStringEqual(password, envCreds.password)
        ) {
          const token = createSessionToken(envCreds.username);
          res.json({ token, username: envCreds.username });
          return;
        }
        res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
        return;
      }

      const admin = await repo.findAdminByUsername(username);
      if (!admin || !verifyPassword(password, admin.passwordHash)) {
        res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
        return;
      }
      const token = createSessionToken(admin.username);
      res.json({ token, username: admin.username });
    } catch (err) {
      console.error('Error login:', err);
      res.status(500).json({ error: 'Error al validar credenciales.' });
    }
  });

  app.get('/api/admin/auth/me', requireAdmin, (req: AuthenticatedRequest, res) => {
    res.json({ username: req.adminUser });
  });

  // Protected Admin Data Routes
  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    try {
      const [menu, orders] = await Promise.all([repo.getMenu(true), repo.listOrders()]);
      res.json({ ...menu, orders });
    } catch (err) {
      console.error('Error admin overview:', err);
      res.status(500).json({ error: 'No se pudo cargar el panel administrativo.' });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    try {
      const b = req.body;
      const name = String(b?.name ?? '').trim();
      const categoryId = Number(b?.categoryId);
      if (!name || !Number.isFinite(categoryId)) {
        res.status(400).json({ error: 'Nombre y categoría son obligatorios.' });
        return;
      }
      const product = await repo.createProduct({
        categoryId,
        name: name.slice(0, 140),
        description: String(b?.description ?? '').trim().slice(0, 400),
        price: Math.max(0, Math.round(Number(b?.price ?? 0))),
        hasVariants: Boolean(b?.hasVariants),
        variants: Array.isArray(b?.variants)
          ? b.variants.map((v: { name?: string; price?: number }) => ({
              name: String(v?.name ?? '').trim().slice(0, 60),
              price: Math.max(0, Math.round(Number(v?.price ?? 0))),
            }))
          : [],
        imageUrl: String(b?.imageUrl ?? ''),
        showPhoto: b?.showPhoto !== false,
        available: b?.available !== false,
        featured: Boolean(b?.featured),
      });
      res.status(201).json({ product });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Error creando producto.' });
    }
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const b = req.body;
      const name = String(b?.name ?? '').trim();
      const categoryId = Number(b?.categoryId);
      if (!Number.isFinite(id) || !name || !Number.isFinite(categoryId)) {
        res.status(400).json({ error: 'Datos de producto inválidos.' });
        return;
      }
      const product = await repo.updateProduct(id, {
        categoryId,
        name: name.slice(0, 140),
        description: String(b?.description ?? '').trim().slice(0, 400),
        price: Math.max(0, Math.round(Number(b?.price ?? 0))),
        hasVariants: Boolean(b?.hasVariants),
        variants: Array.isArray(b?.variants)
          ? b.variants.map((v: { name?: string; price?: number }) => ({
              name: String(v?.name ?? '').trim().slice(0, 60),
              price: Math.max(0, Math.round(Number(v?.price ?? 0))),
            }))
          : [],
        imageUrl: String(b?.imageUrl ?? ''),
        showPhoto: b?.showPhoto !== false,
        available: b?.available !== false,
        featured: Boolean(b?.featured),
      });
      if (!product) {
        res.status(404).json({ error: 'Producto no encontrado.' });
        return;
      }
      res.json({ product });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Error actualizando producto.' });
    }
  });

  app.patch('/api/admin/products/:id/availability', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }
    const ok = await repo.setProductAvailability(id, Boolean(req.body?.available));
    if (!ok) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/products/:id/photo', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }
    const ok = await repo.setProductShowPhoto(id, Boolean(req.body?.showPhoto));
    if (!ok) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }
    const ok = await repo.deleteProduct(id);
    if (!ok) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/categories', requireAdmin, async (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    if (!name) {
      res.status(400).json({ error: 'El nombre de la categoría es obligatorio.' });
      return;
    }
    const category = await repo.createCategory({
      name: name.slice(0, 100),
      description: String(req.body?.description ?? '').trim().slice(0, 240),
      sortOrder: Math.round(Number(req.body?.sortOrder ?? 99)),
      active: req.body?.active !== false,
    });
    res.status(201).json({ category });
  });

  app.put('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const name = String(req.body?.name ?? '').trim();
    if (!Number.isFinite(id) || !name) {
      res.status(400).json({ error: 'Datos de categoría inválidos.' });
      return;
    }
    const category = await repo.updateCategory(id, {
      name: name.slice(0, 100),
      description: String(req.body?.description ?? '').trim().slice(0, 240),
      sortOrder: Math.round(Number(req.body?.sortOrder ?? 1)),
      active: req.body?.active !== false,
    });
    if (!category) {
      res.status(404).json({ error: 'Categoría no encontrada.' });
      return;
    }
    res.json({ category });
  });

  app.post('/api/admin/delivery-zones', requireAdmin, async (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    if (!name) {
      res.status(400).json({ error: 'El nombre de la zona es obligatorio.' });
      return;
    }
    const zone = await repo.createDeliveryZone({
      name: name.slice(0, 110),
      fee: Math.max(0, Math.round(Number(req.body?.fee ?? 0))),
      active: req.body?.active !== false,
    });
    res.status(201).json({ zone });
  });

  app.put('/api/admin/delivery-zones/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const name = String(req.body?.name ?? '').trim();
    if (!Number.isFinite(id) || !name) {
      res.status(400).json({ error: 'Datos de zona inválidos.' });
      return;
    }
    const zone = await repo.updateDeliveryZone(id, {
      name: name.slice(0, 110),
      fee: Math.max(0, Math.round(Number(req.body?.fee ?? 0))),
      active: req.body?.active !== false,
    });
    if (!zone) {
      res.status(404).json({ error: 'Zona no encontrada.' });
      return;
    }
    res.json({ zone });
  });

  app.delete('/api/admin/delivery-zones/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }
    const ok = await repo.deleteDeliveryZone(id);
    if (!ok) {
      res.status(404).json({ error: 'Zona no encontrada.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status ?? '') as OrderStatus;
    if (!Number.isFinite(id) || !VALID_STATUSES.has(status)) {
      res.status(400).json({ error: 'Estado de pedido inválido.' });
      return;
    }
    const ok = await repo.updateOrderStatus(id, status);
    if (!ok) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }
    res.json({ ok: true });
  });

  app.put('/api/admin/settings', requireAdmin, async (req, res) => {
    try {
      const settings = await repo.updateSettings(req.body ?? {});
      res.json({ settings });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Error guardando ajustes.' });
    }
  });

  // Frontend serving (built dist/ in production, or Vite dev middleware in development)
  const distPath = path.resolve(process.cwd(), 'dist');
  const serveStaticDist = () => {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  };

  const forceProd =
    process.env.NODE_ENV === 'production' ||
    (fs.existsSync(distPath) && process.env.FORCE_VITE_DEV !== 'true' && process.argv.includes('--prod'));

  if (forceProd && fs.existsSync(distPath)) {
    serveStaticDist();
  } else {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch {
      if (fs.existsSync(distPath)) {
        serveStaticDist();
      } else {
        throw new Error('No se encontró ni Vite en modo desarrollo ni la carpeta compilada dist/.');
      }
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Juancho Pizza & Tradición activo en http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Error fatal al iniciar el servidor:', err);
  process.exit(1);
});
