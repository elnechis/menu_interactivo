import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import type { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import {
  DEFAULT_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_DELIVERY_ZONES,
  buildInitialProducts,
} from './seedData.ts';
import type {
  Category,
  CreateOrderInput,
  DeliveryZone,
  MenuPayload,
  OrderItemRecord,
  OrderModality,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductVariant,
  StoreSettings,
} from '../src/types/menu.ts';
import {
  computeHalfAndHalfPrice,
  findVariantBySizeName,
  formatHalfAndHalfName,
  isHalfAndHalfEligiblePizza,
} from '../src/utils/pizza.ts';

interface AdminUserRow {
  id: number;
  username: string;
  passwordHash: string;
}

interface LocalDbState {
  nextIds: {
    category: number;
    product: number;
    variant: number;
    zone: number;
    order: number;
    orderItem: number;
    admin: number;
  };
  categories: Category[];
  products: Product[];
  deliveryZones: DeliveryZone[];
  orders: OrderRecord[];
  adminUsers: AdminUserRow[];
  settings: StoreSettings;
}

export interface ProductUpsertInput {
  categoryId: number;
  name: string;
  description: string;
  price: number;
  hasVariants: boolean;
  variants: Array<{ name: string; price: number }>;
  imageUrl?: string;
  showPhoto?: boolean;
  available: boolean;
  featured: boolean;
}

export interface CategoryUpsertInput {
  name: string;
  description: string;
  sortOrder: number;
  active: boolean;
}

export interface DeliveryZoneUpsertInput {
  name: string;
  fee: number;
  active: boolean;
}

const LOCAL_DB_DIR = path.resolve(process.cwd(), 'data');
const LOCAL_DB_PATH = path.resolve(LOCAL_DB_DIR, 'local-db.json');

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'categoria';
}

function sanitizeImageUrl(raw: unknown): string {
  const val = String(raw ?? '').trim().slice(0, 500);
  if (!val) return '';
  if (val.startsWith('/uploads/') || val.startsWith('/api/uploads/') || val.startsWith('/src/assets/')) {
    return val;
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject invalid or unsafe schemes
  }
  return '';
}

class MenuRepository {
  private pool: Pool | null = null;
  private mode: 'mysql' | 'local' = 'local';
  private localState: LocalDbState | null = null;

  async init(): Promise<void> {
    const dbHost = process.env.DB_HOST?.trim();
    const dbUser = process.env.DB_USER?.trim();
    const dbPassword = process.env.DB_PASSWORD ?? '';
    const dbName = process.env.DB_NAME?.trim();
    const dbPort = Number(process.env.DB_PORT || 3306);

    if (dbHost && dbUser && dbName) {
      try {
        const pool = mysql.createPool({
          host: dbHost,
          port: Number.isFinite(dbPort) ? dbPort : 3306,
          user: dbUser,
          password: dbPassword,
          database: dbName,
          waitForConnections: true,
          connectionLimit: 10,
          charset: 'utf8mb4',
        });

        await pool.query('SELECT 1');
        this.pool = pool;
        this.mode = 'mysql';
        await this.ensureMysqlSchemaAndSeed();
        console.log(`[DB] Conectado a MySQL (${dbHost}/${dbName})`);
        return;
      } catch (err) {
        console.warn('[DB] No se pudo conectar a MySQL; activando respaldo local automático:', (err as Error).message);
        this.pool = null;
      }
    }

    this.mode = 'local';
    this.loadOrSeedLocal();
    console.log('[DB] Usando persistencia local automática (data/local-db.json)');
  }

  getStorageMode(): 'mysql' | 'local' {
    return this.mode;
  }

  private loadOrSeedLocal(): void {
    if (!fs.existsSync(LOCAL_DB_DIR)) {
      fs.mkdirSync(LOCAL_DB_DIR, { recursive: true });
    }
    if (fs.existsSync(LOCAL_DB_PATH)) {
      try {
        const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
        const parsed = JSON.parse(raw) as LocalDbState;
        parsed.products = (parsed.products ?? []).map((p) => ({
          ...p,
          imageUrl: sanitizeImageUrl(p.imageUrl),
          showPhoto: p.showPhoto !== undefined ? Boolean(p.showPhoto) : true,
        }));
        parsed.settings = {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings ?? {}),
          showPhotos:
            parsed.settings?.showPhotos !== undefined
              ? Boolean(parsed.settings.showPhotos)
              : true,
        };
        this.localState = parsed;
        return;
      } catch {
        // Fall through to re-seed if file was corrupted
      }
    }

    const products = buildInitialProducts();
    const maxVariantId = products.reduce(
      (max, p) => Math.max(max, ...p.variants.map((v) => v.id), 0),
      0
    );

    this.localState = {
      nextIds: {
        category: INITIAL_CATEGORIES.length + 1,
        product: products.length + 1,
        variant: maxVariantId + 1,
        zone: INITIAL_DELIVERY_ZONES.length + 1,
        order: 1,
        orderItem: 1,
        admin: 1,
      },
      categories: INITIAL_CATEGORIES.map((c) => ({ ...c })),
      products,
      deliveryZones: INITIAL_DELIVERY_ZONES.map((z) => ({ ...z })),
      orders: [],
      adminUsers: [],
      settings: { ...DEFAULT_SETTINGS },
    };
    this.persistLocal();
  }

  private persistLocal(): void {
    if (!this.localState) return;
    if (!fs.existsSync(LOCAL_DB_DIR)) {
      fs.mkdirSync(LOCAL_DB_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(this.localState, null, 2), 'utf8');
  }

  private async ensureMysqlSchemaAndSeed(): Promise<void> {
    if (!this.pool) return;

    const ddlStatements = [
      `CREATE TABLE IF NOT EXISTS categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(80) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL,
        description VARCHAR(255) NOT NULL DEFAULT '',
        sort_order INT NOT NULL DEFAULT 0,
        active TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        category_id INT NOT NULL,
        name VARCHAR(150) NOT NULL,
        description TEXT NOT NULL,
        price INT NOT NULL DEFAULT 0,
        has_variants TINYINT(1) NOT NULL DEFAULT 0,
        image_url VARCHAR(500) NOT NULL DEFAULT '',
        show_photo TINYINT(1) NOT NULL DEFAULT 1,
        available TINYINT(1) NOT NULL DEFAULT 1,
        featured TINYINT(1) NOT NULL DEFAULT 0,
        sort_order INT NOT NULL DEFAULT 0,
        CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS product_variants (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        name VARCHAR(80) NOT NULL,
        price INT NOT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        CONSTRAINT fk_variants_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS delivery_zones (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        fee INT NOT NULL DEFAULT 0,
        active TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_code VARCHAR(32) NOT NULL UNIQUE,
        modality ENUM('domicilio', 'recoger', 'mesa') NOT NULL,
        customer_name VARCHAR(150) NOT NULL,
        customer_phone VARCHAR(40) NOT NULL,
        address VARCHAR(255) NOT NULL DEFAULT '',
        delivery_zone_name VARCHAR(120) NOT NULL DEFAULT '',
        reference_point VARCHAR(255) NOT NULL DEFAULT '',
        pickup_time VARCHAR(60) NOT NULL DEFAULT '',
        table_number VARCHAR(40) NOT NULL DEFAULT '',
        party_size INT NULL,
        payment_method ENUM('efectivo', 'nequi', 'daviplata', 'datafono') NOT NULL,
        cash_tendered INT NULL,
        general_notes TEXT NOT NULL,
        subtotal INT NOT NULL,
        delivery_fee INT NOT NULL DEFAULT 0,
        total INT NOT NULL,
        status ENUM('pendiente', 'preparando', 'entregado', 'cancelado') NOT NULL DEFAULT 'pendiente',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS order_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT NOT NULL,
        product_id INT NOT NULL,
        product_name VARCHAR(150) NOT NULL,
        variant_name VARCHAR(80) NULL,
        quantity INT NOT NULL,
        unit_price INT NOT NULL,
        line_total INT NOT NULL,
        notes TEXT NOT NULL,
        CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS admin_users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(80) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS store_settings (
        setting_key VARCHAR(80) PRIMARY KEY,
        setting_value VARCHAR(255) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
      `CREATE TABLE IF NOT EXISTS uploaded_images (
        id VARCHAR(80) PRIMARY KEY,
        mime_type VARCHAR(60) NOT NULL,
        data LONGBLOB NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    ];

    for (const stmt of ddlStatements) {
      await this.pool.query(stmt);
    }

    // Safe column migration for existing MySQL tables
    const [colRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products'`
    );
    const existingCols = new Set(colRows.map((c) => String(c.COLUMN_NAME)));
    if (!existingCols.has('image_url')) {
      await this.pool.query(
        "ALTER TABLE products ADD COLUMN image_url VARCHAR(500) NOT NULL DEFAULT '' AFTER has_variants"
      );
    }
    if (!existingCols.has('show_photo')) {
      await this.pool.query(
        'ALTER TABLE products ADD COLUMN show_photo TINYINT(1) NOT NULL DEFAULT 1 AFTER image_url'
      );
    }

    await this.pool.query(
      "INSERT IGNORE INTO store_settings (setting_key, setting_value) VALUES ('showPhotos', 'true')"
    );

    const [catRows] = await this.pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM categories');
    const count = Number(catRows[0]?.cnt ?? 0);

    if (count === 0) {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        const catIdMap = new Map<number, number>();
        for (const cat of INITIAL_CATEGORIES) {
          const [res] = await conn.query<ResultSetHeader>(
            'INSERT INTO categories (slug, name, description, sort_order, active) VALUES (?, ?, ?, ?, ?)',
            [cat.slug, cat.name, cat.description, cat.sortOrder, cat.active ? 1 : 0]
          );
          catIdMap.set(cat.id, res.insertId);
        }

        const initialProducts = buildInitialProducts();
        for (const p of initialProducts) {
          const realCatId = catIdMap.get(p.categoryId) ?? p.categoryId;
          const [pRes] = await conn.query<ResultSetHeader>(
            'INSERT INTO products (category_id, name, description, price, has_variants, image_url, show_photo, available, featured, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              realCatId,
              p.name,
              p.description,
              p.price,
              p.hasVariants ? 1 : 0,
              p.imageUrl,
              p.showPhoto ? 1 : 0,
              p.available ? 1 : 0,
              p.featured ? 1 : 0,
              p.sortOrder,
            ]
          );
          for (const v of p.variants) {
            await conn.query(
              'INSERT INTO product_variants (product_id, name, price, sort_order) VALUES (?, ?, ?, ?)',
              [pRes.insertId, v.name, v.price, v.sortOrder]
            );
          }
        }

        for (const z of INITIAL_DELIVERY_ZONES) {
          await conn.query(
            'INSERT INTO delivery_zones (name, fee, active) VALUES (?, ?, ?)',
            [z.name, z.fee, z.active ? 1 : 0]
          );
        }

        const settingEntries = Object.entries(DEFAULT_SETTINGS);
        for (const [key, value] of settingEntries) {
          await conn.query(
            'INSERT INTO store_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
            [key, String(value)]
          );
        }

        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }
  }

  async getMenu(includeAll = false): Promise<MenuPayload> {
    if (this.mode === 'mysql' && this.pool) {
      const [catRows] = await this.pool.query<RowDataPacket[]>(
        includeAll
          ? 'SELECT id, slug, name, description, sort_order, active FROM categories ORDER BY sort_order ASC, id ASC'
          : 'SELECT id, slug, name, description, sort_order, active FROM categories WHERE active = 1 ORDER BY sort_order ASC, id ASC'
      );

      const categories: Category[] = catRows.map((r) => ({
        id: Number(r.id),
        slug: String(r.slug),
        name: String(r.name),
        description: String(r.description ?? ''),
        sortOrder: Number(r.sort_order),
        active: Boolean(r.active),
      }));

      const [prodRows] = await this.pool.query<RowDataPacket[]>(
        includeAll
          ? `SELECT p.*, c.slug AS category_slug, c.name AS category_name
             FROM products p
             JOIN categories c ON c.id = p.category_id
             ORDER BY c.sort_order ASC, p.sort_order ASC, p.id ASC`
          : `SELECT p.*, c.slug AS category_slug, c.name AS category_name
             FROM products p
             JOIN categories c ON c.id = p.category_id
             WHERE p.available = 1 AND c.active = 1
             ORDER BY c.sort_order ASC, p.sort_order ASC, p.id ASC`
      );

      const [varRows] = await this.pool.query<RowDataPacket[]>(
        'SELECT id, product_id, name, price, sort_order FROM product_variants ORDER BY sort_order ASC, id ASC'
      );

      const variantsByProduct = new Map<number, ProductVariant[]>();
      for (const vr of varRows) {
        const pid = Number(vr.product_id);
        const list = variantsByProduct.get(pid) ?? [];
        list.push({
          id: Number(vr.id),
          productId: pid,
          name: String(vr.name),
          price: Number(vr.price),
          sortOrder: Number(vr.sort_order),
        });
        variantsByProduct.set(pid, list);
      }

      const products: Product[] = prodRows.map((pr) => {
        const pid = Number(pr.id);
        return {
          id: pid,
          categoryId: Number(pr.category_id),
          categorySlug: String(pr.category_slug),
          categoryName: String(pr.category_name),
          name: String(pr.name),
          description: String(pr.description ?? ''),
          price: Number(pr.price),
          hasVariants: Boolean(pr.has_variants),
          variants: variantsByProduct.get(pid) ?? [],
          imageUrl: sanitizeImageUrl(pr.image_url),
          showPhoto: pr.show_photo !== undefined ? Boolean(pr.show_photo) : true,
          available: Boolean(pr.available),
          featured: Boolean(pr.featured),
          sortOrder: Number(pr.sort_order),
        };
      });

      const [zoneRows] = await this.pool.query<RowDataPacket[]>(
        includeAll
          ? 'SELECT id, name, fee, active FROM delivery_zones ORDER BY fee ASC, id ASC'
          : 'SELECT id, name, fee, active FROM delivery_zones WHERE active = 1 ORDER BY fee ASC, id ASC'
      );
      const deliveryZones: DeliveryZone[] = zoneRows.map((zr) => ({
        id: Number(zr.id),
        name: String(zr.name),
        fee: Number(zr.fee),
        active: Boolean(zr.active),
      }));

      const settings = await this.getSettings();
      return { categories, products, deliveryZones, settings, storageMode: 'mysql' };
    }

    const state = this.localState!;
    const categories = state.categories
      .filter((c) => includeAll || c.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    const activeCategoryIds = new Set(categories.map((c) => c.id));
    const catLookup = new Map(state.categories.map((c) => [c.id, c]));

    const products = state.products
      .filter((p) => (includeAll || (p.available && activeCategoryIds.has(p.categoryId))))
      .map((p) => {
        const cat = catLookup.get(p.categoryId);
        return {
          ...p,
          categoryName: cat?.name ?? p.categoryName,
          categorySlug: cat?.slug ?? p.categorySlug,
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);

    const deliveryZones = state.deliveryZones
      .filter((z) => includeAll || z.active)
      .sort((a, b) => a.fee - b.fee || a.id - b.id);

    return {
      categories,
      products,
      deliveryZones,
      settings: { ...state.settings },
      storageMode: 'local',
    };
  }

  async getSettings(): Promise<StoreSettings> {
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        'SELECT setting_key, setting_value FROM store_settings'
      );
      const merged: StoreSettings = { ...DEFAULT_SETTINGS };
      for (const row of rows) {
        const key = String(row.setting_key);
        const val = String(row.setting_value);
        if (key === 'showPhotos') {
          merged.showPhotos = val !== 'false' && val !== '0';
        } else if (key === 'storeName') {
          merged.storeName = val;
        } else if (key === 'storeTagline') {
          merged.storeTagline = val;
        } else if (key === 'whatsappNumber') {
          merged.whatsappNumber = val;
        } else if (key === 'whatsappDisplay') {
          merged.whatsappDisplay = val;
        } else if (key === 'scheduleText') {
          merged.scheduleText = val;
        } else if (key === 'addressText') {
          merged.addressText = val;
        }
      }
      return merged;
    }
    return { ...this.localState!.settings };
  }

  async updateSettings(next: Partial<StoreSettings>): Promise<StoreSettings> {
    const clean: StoreSettings = {
      ...(await this.getSettings()),
      ...(next.storeName !== undefined ? { storeName: String(next.storeName).trim().slice(0, 120) } : {}),
      ...(next.storeTagline !== undefined ? { storeTagline: String(next.storeTagline).trim().slice(0, 200) } : {}),
      ...(next.whatsappNumber !== undefined ? { whatsappNumber: String(next.whatsappNumber).replace(/[^\d]/g, '').slice(0, 20) } : {}),
      ...(next.whatsappDisplay !== undefined ? { whatsappDisplay: String(next.whatsappDisplay).trim().slice(0, 40) } : {}),
      ...(next.scheduleText !== undefined ? { scheduleText: String(next.scheduleText).trim().slice(0, 150) } : {}),
      ...(next.addressText !== undefined ? { addressText: String(next.addressText).trim().slice(0, 180) } : {}),
      ...(next.showPhotos !== undefined ? { showPhotos: Boolean(next.showPhotos) } : {}),
    };

    if (this.mode === 'mysql' && this.pool) {
      for (const [k, v] of Object.entries(clean)) {
        await this.pool.query(
          'INSERT INTO store_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
          [k, String(v)]
        );
      }
      return clean;
    }

    this.localState!.settings = clean;
    this.persistLocal();
    return clean;
  }

  async getAdminCount(): Promise<number> {
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM admin_users');
      return Number(rows[0]?.cnt ?? 0);
    }
    return this.localState!.adminUsers.length;
  }

  async findAdminByUsername(username: string): Promise<AdminUserRow | null> {
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        'SELECT id, username, password_hash FROM admin_users WHERE username = ? LIMIT 1',
        [username]
      );
      if (rows.length === 0) return null;
      return {
        id: Number(rows[0].id),
        username: String(rows[0].username),
        passwordHash: String(rows[0].password_hash),
      };
    }
    const found = this.localState!.adminUsers.find(
      (u) => u.username.toLowerCase() === username.toLowerCase()
    );
    return found ?? null;
  }

  async createFirstAdmin(username: string, passwordHash: string): Promise<boolean> {
    if (this.mode === 'mysql' && this.pool) {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        const [rows] = await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM admin_users FOR UPDATE');
        if (Number(rows[0]?.cnt ?? 0) > 0) {
          await conn.rollback();
          return false;
        }
        await conn.query(
          'INSERT INTO admin_users (username, password_hash) VALUES (?, ?)',
          [username, passwordHash]
        );
        await conn.commit();
        return true;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    if (this.localState!.adminUsers.length > 0) {
      return false;
    }
    this.localState!.adminUsers.push({
      id: this.localState!.nextIds.admin++,
      username,
      passwordHash,
    });
    this.persistLocal();
    return true;
  }

  async createOrder(input: CreateOrderInput): Promise<OrderRecord> {
    const menu = await this.getMenu(false);
    const productMap = new Map(menu.products.map((p) => [p.id, p]));
    const zoneMap = new Map(menu.deliveryZones.map((z) => [z.id, z]));

    const resolvedItems: Array<{
      productId: number;
      productName: string;
      variantName: string | null;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
      notes: string;
    }> = [];

    let subtotal = 0;

    for (const item of input.items) {
      const product = productMap.get(item.productId);
      if (!product || !product.available) {
        throw new Error(`El producto solicitado no está disponible en este momento.`);
      }
      const qty = Math.max(1, Math.min(99, Math.floor(Number(item.quantity))));
      let productName = product.name;
      let unitPrice = product.price;
      let variantName: string | null = null;

      if (item.secondProductId) {
        const secondProduct = productMap.get(item.secondProductId);
        if (!secondProduct || !secondProduct.available) {
          throw new Error('La segunda mitad de pizza solicitada no está disponible.');
        }
        if (!isHalfAndHalfEligiblePizza(product) || !isHalfAndHalfEligiblePizza(secondProduct)) {
          throw new Error('Solo puedes combinar dos sabores de pizzas disponibles.');
        }
        if (product.id === secondProduct.id) {
          throw new Error('Selecciona dos sabores diferentes para armar tu pizza mitad y mitad.');
        }
        const firstVariant = product.variants.find((v) => v.id === item.variantId);
        if (!firstVariant) {
          throw new Error(`Debes seleccionar un tamaño válido para ${product.name}.`);
        }
        const secondVariant =
          item.secondVariantId !== null && item.secondVariantId !== undefined
            ? secondProduct.variants.find((v) => v.id === item.secondVariantId) ?? null
            : findVariantBySizeName(secondProduct, firstVariant.name);
        if (
          !secondVariant ||
          secondVariant.name.trim().toLowerCase() !== firstVariant.name.trim().toLowerCase()
        ) {
          throw new Error('Ambas mitades de la pizza deben corresponder al mismo tamaño.');
        }
        productName = formatHalfAndHalfName(product.name, secondProduct.name).slice(0, 150);
        variantName = firstVariant.name;
        unitPrice = computeHalfAndHalfPrice(firstVariant.price, secondVariant.price);
      } else if (product.hasVariants) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (!variant) {
          throw new Error(`Debes seleccionar un tamaño válido para ${product.name}.`);
        }
        unitPrice = variant.price;
        variantName = variant.name;
      }

      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      resolvedItems.push({
        productId: product.id,
        productName,
        variantName,
        quantity: qty,
        unitPrice,
        lineTotal,
        notes: String(item.notes ?? '').trim().slice(0, 250),
      });
    }

    if (resolvedItems.length === 0) {
      throw new Error('El carrito no puede estar vacío.');
    }

    let deliveryFee = 0;
    let deliveryZoneName = '';

    if (input.modality === 'domicilio') {
      const zone = input.deliveryZoneId ? zoneMap.get(input.deliveryZoneId) : undefined;
      if (!zone) {
        throw new Error('Selecciona un barrio o zona de domicilio válida.');
      }
      deliveryFee = zone.fee;
      deliveryZoneName = zone.name;
    }

    const total = subtotal + deliveryFee;

    if (this.mode === 'mysql' && this.pool) {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        const [countRows] = await conn.query<RowDataPacket[]>('SELECT COALESCE(MAX(id), 0) AS maxId FROM orders');
        const nextNum = Number(countRows[0]?.maxId ?? 0) + 1001;
        const orderCode = `JCH-${nextNum}`;

        const [orderRes] = await conn.query<ResultSetHeader>(
          `INSERT INTO orders (
            order_code, modality, customer_name, customer_phone,
            address, delivery_zone_name, reference_point, pickup_time,
            table_number, party_size, payment_method, cash_tendered,
            general_notes, subtotal, delivery_fee, total, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente')`,
          [
            orderCode,
            input.modality,
            input.customerName,
            input.customerPhone,
            input.address,
            deliveryZoneName,
            input.referencePoint,
            input.pickupTime,
            input.tableNumber,
            input.partySize,
            input.paymentMethod,
            input.cashTendered,
            input.generalNotes,
            subtotal,
            deliveryFee,
            total,
          ]
        );

        const orderId = orderRes.insertId;
        const itemRecords: OrderItemRecord[] = [];

        for (const it of resolvedItems) {
          const [itRes] = await conn.query<ResultSetHeader>(
            `INSERT INTO order_items (
              order_id, product_id, product_name, variant_name, quantity, unit_price, line_total, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [orderId, it.productId, it.productName, it.variantName, it.quantity, it.unitPrice, it.lineTotal, it.notes]
          );
          itemRecords.push({
            id: itRes.insertId,
            orderId,
            ...it,
          });
        }

        await conn.commit();

        return {
          id: orderId,
          orderCode,
          modality: input.modality,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          address: input.address,
          deliveryZoneName,
          referencePoint: input.referencePoint,
          pickupTime: input.pickupTime,
          tableNumber: input.tableNumber,
          partySize: input.partySize,
          paymentMethod: input.paymentMethod,
          cashTendered: input.cashTendered,
          generalNotes: input.generalNotes,
          subtotal,
          deliveryFee,
          total,
          status: 'pendiente',
          createdAt: new Date().toISOString(),
          items: itemRecords,
        };
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    const orderId = this.localState!.nextIds.order++;
    const orderCode = `JCH-${1000 + orderId}`;
    const itemRecords: OrderItemRecord[] = resolvedItems.map((it) => ({
      id: this.localState!.nextIds.orderItem++,
      orderId,
      ...it,
    }));

    const record: OrderRecord = {
      id: orderId,
      orderCode,
      modality: input.modality,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      address: input.address,
      deliveryZoneName,
      referencePoint: input.referencePoint,
      pickupTime: input.pickupTime,
      tableNumber: input.tableNumber,
      partySize: input.partySize,
      paymentMethod: input.paymentMethod,
      cashTendered: input.cashTendered,
      generalNotes: input.generalNotes,
      subtotal,
      deliveryFee,
      total,
      status: 'pendiente',
      createdAt: new Date().toISOString(),
      items: itemRecords,
    };

    this.localState!.orders.unshift(record);
    this.persistLocal();
    return record;
  }

  async listOrders(): Promise<OrderRecord[]> {
    if (this.mode === 'mysql' && this.pool) {
      const [orderRows] = await this.pool.query<RowDataPacket[]>(
        'SELECT * FROM orders ORDER BY id DESC LIMIT 200'
      );
      if (orderRows.length === 0) return [];

      const orderIds = orderRows.map((o) => Number(o.id));
      const placeholders = orderIds.map(() => '?').join(',');
      const [itemRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`,
        orderIds
      );

      const itemsByOrder = new Map<number, OrderItemRecord[]>();
      for (const ir of itemRows) {
        const oid = Number(ir.order_id);
        const list = itemsByOrder.get(oid) ?? [];
        list.push({
          id: Number(ir.id),
          orderId: oid,
          productId: Number(ir.product_id),
          productName: String(ir.product_name),
          variantName: ir.variant_name ? String(ir.variant_name) : null,
          quantity: Number(ir.quantity),
          unitPrice: Number(ir.unit_price),
          lineTotal: Number(ir.line_total),
          notes: String(ir.notes ?? ''),
        });
        itemsByOrder.set(oid, list);
      }

      return orderRows.map((or) => {
        const id = Number(or.id);
        return {
          id,
          orderCode: String(or.order_code),
          modality: String(or.modality) as OrderModality,
          customerName: String(or.customer_name),
          customerPhone: String(or.customer_phone),
          address: String(or.address ?? ''),
          deliveryZoneName: String(or.delivery_zone_name ?? ''),
          referencePoint: String(or.reference_point ?? ''),
          pickupTime: String(or.pickup_time ?? ''),
          tableNumber: String(or.table_number ?? ''),
          partySize: or.party_size !== null ? Number(or.party_size) : null,
          paymentMethod: String(or.payment_method) as PaymentMethod,
          cashTendered: or.cash_tendered !== null ? Number(or.cash_tendered) : null,
          generalNotes: String(or.general_notes ?? ''),
          subtotal: Number(or.subtotal),
          deliveryFee: Number(or.delivery_fee),
          total: Number(or.total),
          status: String(or.status) as OrderStatus,
          createdAt: new Date(or.created_at).toISOString(),
          items: itemsByOrder.get(id) ?? [],
        };
      });
    }

    return [...this.localState!.orders];
  }

  async updateOrderStatus(orderId: number, status: OrderStatus): Promise<boolean> {
    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.query<ResultSetHeader>(
        'UPDATE orders SET status = ? WHERE id = ?',
        [status, orderId]
      );
      return res.affectedRows > 0;
    }
    const target = this.localState!.orders.find((o) => o.id === orderId);
    if (!target) return false;
    target.status = status;
    this.persistLocal();
    return true;
  }

  async createProduct(input: ProductUpsertInput): Promise<Product> {
    const cleanVariants = input.hasVariants
      ? input.variants.filter((v) => v.name.trim() && v.price >= 0)
      : [];
    const basePrice = input.hasVariants && cleanVariants.length > 0 ? cleanVariants[0].price : input.price;
    const cleanImageUrl = sanitizeImageUrl(input.imageUrl);
    const showPhoto = input.showPhoto !== false;

    if (this.mode === 'mysql' && this.pool) {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        const [sortRows] = await conn.query<RowDataPacket[]>(
          'SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextSort FROM products WHERE category_id = ?',
          [input.categoryId]
        );
        const sortOrder = Number(sortRows[0]?.nextSort ?? 1);
        const [res] = await conn.query<ResultSetHeader>(
          'INSERT INTO products (category_id, name, description, price, has_variants, image_url, show_photo, available, featured, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            input.categoryId,
            input.name,
            input.description,
            basePrice,
            input.hasVariants && cleanVariants.length > 0 ? 1 : 0,
            cleanImageUrl,
            showPhoto ? 1 : 0,
            input.available ? 1 : 0,
            input.featured ? 1 : 0,
            sortOrder,
          ]
        );
        const productId = res.insertId;
        for (let i = 0; i < cleanVariants.length; i++) {
          await conn.query(
            'INSERT INTO product_variants (product_id, name, price, sort_order) VALUES (?, ?, ?, ?)',
            [productId, cleanVariants[i].name.trim(), Math.round(cleanVariants[i].price), i + 1]
          );
        }
        await conn.commit();
        const menu = await this.getMenu(true);
        return menu.products.find((p) => p.id === productId)!;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    const cat = this.localState!.categories.find((c) => c.id === input.categoryId);
    if (!cat) {
      throw new Error('Categoría no encontrada.');
    }
    const productId = this.localState!.nextIds.product++;
    const variants: ProductVariant[] = cleanVariants.map((v, idx) => ({
      id: this.localState!.nextIds.variant++,
      productId,
      name: v.name.trim(),
      price: Math.round(v.price),
      sortOrder: idx + 1,
    }));
    const product: Product = {
      id: productId,
      categoryId: cat.id,
      categorySlug: cat.slug,
      categoryName: cat.name,
      name: input.name,
      description: input.description,
      price: Math.round(basePrice),
      hasVariants: variants.length > 0,
      variants,
      imageUrl: cleanImageUrl,
      showPhoto,
      available: input.available,
      featured: input.featured,
      sortOrder: this.localState!.products.length + 1,
    };
    this.localState!.products.push(product);
    this.persistLocal();
    return product;
  }

  async updateProduct(id: number, input: ProductUpsertInput): Promise<Product | null> {
    const cleanVariants = input.hasVariants
      ? input.variants.filter((v) => v.name.trim() && v.price >= 0)
      : [];
    const basePrice = input.hasVariants && cleanVariants.length > 0 ? cleanVariants[0].price : input.price;
    const cleanImageUrl = sanitizeImageUrl(input.imageUrl);
    const showPhoto = input.showPhoto !== false;

    if (this.mode === 'mysql' && this.pool) {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();
        const [res] = await conn.query<ResultSetHeader>(
          'UPDATE products SET category_id = ?, name = ?, description = ?, price = ?, has_variants = ?, image_url = ?, show_photo = ?, available = ?, featured = ? WHERE id = ?',
          [
            input.categoryId,
            input.name,
            input.description,
            Math.round(basePrice),
            cleanVariants.length > 0 ? 1 : 0,
            cleanImageUrl,
            showPhoto ? 1 : 0,
            input.available ? 1 : 0,
            input.featured ? 1 : 0,
            id,
          ]
        );
        if (res.affectedRows === 0) {
          await conn.rollback();
          return null;
        }
        await conn.query('DELETE FROM product_variants WHERE product_id = ?', [id]);
        for (let i = 0; i < cleanVariants.length; i++) {
          await conn.query(
            'INSERT INTO product_variants (product_id, name, price, sort_order) VALUES (?, ?, ?, ?)',
            [id, cleanVariants[i].name.trim(), Math.round(cleanVariants[i].price), i + 1]
          );
        }
        await conn.commit();
        const menu = await this.getMenu(true);
        return menu.products.find((p) => p.id === id) ?? null;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    const idx = this.localState!.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const cat = this.localState!.categories.find((c) => c.id === input.categoryId);
    if (!cat) throw new Error('Categoría no encontrada.');

    const variants: ProductVariant[] = cleanVariants.map((v, vIdx) => ({
      id: this.localState!.nextIds.variant++,
      productId: id,
      name: v.name.trim(),
      price: Math.round(v.price),
      sortOrder: vIdx + 1,
    }));

    const existing = this.localState!.products[idx];
    const updated: Product = {
      ...existing,
      categoryId: cat.id,
      categorySlug: cat.slug,
      categoryName: cat.name,
      name: input.name,
      description: input.description,
      price: Math.round(basePrice),
      hasVariants: variants.length > 0,
      variants,
      imageUrl: cleanImageUrl,
      showPhoto,
      available: input.available,
      featured: input.featured,
    };
    this.localState!.products[idx] = updated;
    this.persistLocal();
    return updated;
  }

  async setProductAvailability(id: number, available: boolean): Promise<boolean> {
    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.query<ResultSetHeader>(
        'UPDATE products SET available = ? WHERE id = ?',
        [available ? 1 : 0, id]
      );
      return res.affectedRows > 0;
    }
    const target = this.localState!.products.find((p) => p.id === id);
    if (!target) return false;
    target.available = available;
    this.persistLocal();
    return true;
  }

  async setProductShowPhoto(id: number, showPhoto: boolean): Promise<boolean> {
    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.query<ResultSetHeader>(
        'UPDATE products SET show_photo = ? WHERE id = ?',
        [showPhoto ? 1 : 0, id]
      );
      return res.affectedRows > 0;
    }
    const target = this.localState!.products.find((p) => p.id === id);
    if (!target) return false;
    target.showPhoto = showPhoto;
    this.persistLocal();
    return true;
  }

  async deleteProduct(id: number): Promise<boolean> {
    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.query<ResultSetHeader>('DELETE FROM products WHERE id = ?', [id]);
      return res.affectedRows > 0;
    }
    const before = this.localState!.products.length;
    this.localState!.products = this.localState!.products.filter((p) => p.id !== id);
    const changed = this.localState!.products.length < before;
    if (changed) this.persistLocal();
    return changed;
  }

  async createCategory(input: CategoryUpsertInput): Promise<Category> {
    const baseSlug = slugify(input.name);
    if (this.mode === 'mysql' && this.pool) {
      const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
      const [res] = await this.pool.query<ResultSetHeader>(
        'INSERT INTO categories (slug, name, description, sort_order, active) VALUES (?, ?, ?, ?, ?)',
        [uniqueSlug, input.name, input.description, input.sortOrder, input.active ? 1 : 0]
      );
      return {
        id: res.insertId,
        slug: uniqueSlug,
        name: input.name,
        description: input.description,
        sortOrder: input.sortOrder,
        active: input.active,
      };
    }

    const id = this.localState!.nextIds.category++;
    const cat: Category = {
      id,
      slug: `${baseSlug}-${id}`,
      name: input.name,
      description: input.description,
      sortOrder: input.sortOrder,
      active: input.active,
    };
    this.localState!.categories.push(cat);
    this.persistLocal();
    return cat;
  }

  async updateCategory(id: number, input: CategoryUpsertInput): Promise<Category | null> {
    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.query<ResultSetHeader>(
        'UPDATE categories SET name = ?, description = ?, sort_order = ?, active = ? WHERE id = ?',
        [input.name, input.description, input.sortOrder, input.active ? 1 : 0, id]
      );
      if (res.affectedRows === 0) return null;
      const [rows] = await this.pool.query<RowDataPacket[]>('SELECT * FROM categories WHERE id = ?', [id]);
      if (rows.length === 0) return null;
      return {
        id: Number(rows[0].id),
        slug: String(rows[0].slug),
        name: String(rows[0].name),
        description: String(rows[0].description ?? ''),
        sortOrder: Number(rows[0].sort_order),
        active: Boolean(rows[0].active),
      };
    }

    const cat = this.localState!.categories.find((c) => c.id === id);
    if (!cat) return null;
    cat.name = input.name;
    cat.description = input.description;
    cat.sortOrder = input.sortOrder;
    cat.active = input.active;
    this.persistLocal();
    return { ...cat };
  }

  async createDeliveryZone(input: DeliveryZoneUpsertInput): Promise<DeliveryZone> {
    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.query<ResultSetHeader>(
        'INSERT INTO delivery_zones (name, fee, active) VALUES (?, ?, ?)',
        [input.name, Math.round(input.fee), input.active ? 1 : 0]
      );
      return { id: res.insertId, name: input.name, fee: Math.round(input.fee), active: input.active };
    }
    const zone: DeliveryZone = {
      id: this.localState!.nextIds.zone++,
      name: input.name,
      fee: Math.round(input.fee),
      active: input.active,
    };
    this.localState!.deliveryZones.push(zone);
    this.persistLocal();
    return zone;
  }

  async updateDeliveryZone(id: number, input: DeliveryZoneUpsertInput): Promise<DeliveryZone | null> {
    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.query<ResultSetHeader>(
        'UPDATE delivery_zones SET name = ?, fee = ?, active = ? WHERE id = ?',
        [input.name, Math.round(input.fee), input.active ? 1 : 0, id]
      );
      if (res.affectedRows === 0) return null;
      return { id, name: input.name, fee: Math.round(input.fee), active: input.active };
    }
    const zone = this.localState!.deliveryZones.find((z) => z.id === id);
    if (!zone) return null;
    zone.name = input.name;
    zone.fee = Math.round(input.fee);
    zone.active = input.active;
    this.persistLocal();
    return { ...zone };
  }

  async deleteDeliveryZone(id: number): Promise<boolean> {
    if (this.mode === 'mysql' && this.pool) {
      const [res] = await this.pool.query<ResultSetHeader>('DELETE FROM delivery_zones WHERE id = ?', [id]);
      return res.affectedRows > 0;
    }
    const before = this.localState!.deliveryZones.length;
    this.localState!.deliveryZones = this.localState!.deliveryZones.filter((z) => z.id !== id);
    const changed = this.localState!.deliveryZones.length < before;
    if (changed) this.persistLocal();
    return changed;
  }

  async saveUploadedImage(fileName: string, mimeType: string, buffer: Buffer): Promise<string> {
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(fileName)) {
      throw new Error('Nombre de archivo inválido.');
    }
    if (this.mode === 'mysql' && this.pool) {
      await this.pool.query(
        'INSERT INTO uploaded_images (id, mime_type, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE mime_type = VALUES(mime_type), data = VALUES(data)',
        [fileName, mimeType, buffer]
      );
      return `/api/uploads/${fileName}`;
    }

    const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const resolvedPath = path.resolve(uploadsDir, fileName);
    if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
      throw new Error('Ruta de destino inválida.');
    }
    fs.writeFileSync(resolvedPath, buffer);
    return `/uploads/${fileName}`;
  }

  async getUploadedImage(fileName: string): Promise<{ mimeType: string; data: Buffer } | null> {
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(fileName)) {
      return null;
    }
    if (this.mode === 'mysql' && this.pool) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        'SELECT mime_type, data FROM uploaded_images WHERE id = ? LIMIT 1',
        [fileName]
      );
      if (rows.length === 0 || !rows[0].data) {
        return null;
      }
      return {
        mimeType: String(rows[0].mime_type || 'image/jpeg'),
        data: Buffer.isBuffer(rows[0].data) ? rows[0].data : Buffer.from(rows[0].data),
      };
    }

    const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
    const resolvedPath = path.resolve(uploadsDir, fileName);
    if (!resolvedPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolvedPath)) {
      return null;
    }
    const ext = path.extname(fileName).toLowerCase();
    const mimeType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return {
      mimeType,
      data: fs.readFileSync(resolvedPath),
    };
  }
}

export const repo = new MenuRepository();

