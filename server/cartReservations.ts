import crypto from 'node:crypto';
import type { ProductDTO, ProductVariantDTO } from './storeData.ts';

export const DEFAULT_CART_RESERVATION_TTL_MS = 20 * 60 * 1000; // 20 minutes
export const CART_SESSION_COOKIE_NAME = 'amir_cart_sid';

export interface CartReservationItemInput {
  key?: string;
  productId: string;
  variantId?: string | null;
  sku?: string | null;
  qty: number;
}

export interface StoredReservationItem {
  key: string;
  productId: string;
  variantId: string | null;
  sku: string | null;
  qty: number;
}

interface HolderReservationBucket {
  holderKey: string;
  items: StoredReservationItem[];
  expiresAt: number;
  updatedAt: number;
}

export interface ProductReservationProjection {
  productId: string;
  physicalStock: number;
  reservedByOthers: number;
  reservedByMe: number;
  remainingStock: number;
  holderMaxStock: number;
}

export function signCartSessionId(sessionId: string, secret: string): string {
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`cart-sid:${sessionId}`)
    .digest('base64url');
  return `${sessionId}.${sig}`;
}

export function verifyCartSessionCookie(
  rawCookie: string | undefined,
  secret: string
): string | null {
  if (!rawCookie) return null;
  const dotIdx = rawCookie.indexOf('.');
  if (dotIdx <= 0) return null;
  const sessionId = rawCookie.slice(0, dotIdx).trim();
  const providedSig = rawCookie.slice(dotIdx + 1).trim();
  if (!sessionId || !providedSig || sessionId.length > 96) return null;
  const expected = signCartSessionId(sessionId, secret).slice(sessionId.length + 1);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return sessionId;
}

export class CartReservationStore {
  private readonly ttlMs: number;
  private readonly buckets = new Map<string, HolderReservationBucket>();
  private lockQueue: Promise<void> = Promise.resolve();

  constructor(options?: { ttlMs?: number }) {
    this.ttlMs =
      options?.ttlMs && options.ttlMs > 0 ? options.ttlMs : DEFAULT_CART_RESERVATION_TTL_MS;
  }

  async runExclusive<T>(fn: () => Promise<T> | T): Promise<T> {
    const prev = this.lockQueue;
    let release!: () => void;
    this.lockQueue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  pruneExpired(nowMs = Date.now()): void {
    for (const [holderKey, bucket] of this.buckets.entries()) {
      if (bucket.expiresAt <= nowMs || bucket.items.length === 0) {
        this.buckets.delete(holderKey);
      }
    }
  }

  getHolderItems(holderKey: string, nowMs = Date.now()): StoredReservationItem[] {
    this.pruneExpired(nowMs);
    const bucket = this.buckets.get(holderKey);
    if (!bucket) return [];
    return bucket.items.map((item) => ({ ...item }));
  }

  getReservedQtyForProduct(
    productId: string,
    excludeHolderKey?: string | null,
    nowMs = Date.now()
  ): number {
    this.pruneExpired(nowMs);
    let total = 0;
    for (const [holderKey, bucket] of this.buckets.entries()) {
      if (excludeHolderKey && holderKey === excludeHolderKey) continue;
      for (const item of bucket.items) {
        if (item.productId === productId) {
          total += item.qty;
        }
      }
    }
    return total;
  }

  getReservedQtyForVariant(
    variantId: string,
    excludeHolderKey?: string | null,
    nowMs = Date.now()
  ): number {
    this.pruneExpired(nowMs);
    let total = 0;
    for (const [holderKey, bucket] of this.buckets.entries()) {
      if (excludeHolderKey && holderKey === excludeHolderKey) continue;
      for (const item of bucket.items) {
        if (item.variantId === variantId) {
          total += item.qty;
        }
      }
    }
    return total;
  }

  releaseHolder(holderKey: string): void {
    if (!holderKey) return;
    this.buckets.delete(holderKey);
  }

  transferHolder(fromHolderKey: string, toHolderKey: string, nowMs = Date.now()): void {
    if (!fromHolderKey || !toHolderKey || fromHolderKey === toHolderKey) return;
    this.pruneExpired(nowMs);
    const source = this.buckets.get(fromHolderKey);
    if (!source) return;
    this.buckets.delete(fromHolderKey);
    const existingDest = this.buckets.get(toHolderKey);
    const mergedMap = new Map<string, StoredReservationItem>();
    for (const item of existingDest?.items || []) {
      mergedMap.set(item.key, { ...item });
    }
    for (const item of source.items) {
      const prev = mergedMap.get(item.key);
      if (prev) {
        prev.qty = Math.min(50, prev.qty + item.qty);
      } else {
        mergedMap.set(item.key, { ...item });
      }
    }
    const mergedItems = Array.from(mergedMap.values());
    if (mergedItems.length > 0) {
      this.buckets.set(toHolderKey, {
        holderKey: toHolderKey,
        items: mergedItems,
        expiresAt: nowMs + this.ttlMs,
        updatedAt: nowMs,
      });
    }
  }

  /**
   * Validates and updates cart reservations for `holderKey`.
   * When `strict` is true, rejects with `{ ok: false, statusCode: 409, error }` if any
   * requested item quantity exceeds `physicalStock - reservedByOthers`.
   * When `strict` is false, clamps/prunes items gracefully to remaining available stock.
   */
  syncHolderReservations(params: {
    holderKey: string;
    items: CartReservationItemInput[];
    products: ProductDTO[];
    variantsByProduct?: Map<string, ProductVariantDTO[]>;
    strict?: boolean;
    nowMs?: number;
  }):
    | {
        ok: true;
        items: StoredReservationItem[];
        expiresAt: string | null;
      }
    | {
        ok: false;
        statusCode: number;
        error: string;
        currentItems: StoredReservationItem[];
      } {
    const nowMs = params.nowMs ?? Date.now();
    this.pruneExpired(nowMs);

    const byIdOrSlug = new Map<string, ProductDTO>();
    for (const p of params.products) {
      byIdOrSlug.set(p.id, p);
      byIdOrSlug.set(p.slug, p);
    }

    const strict = params.strict !== false;
    const accepted: StoredReservationItem[] = [];
    const requestedProductQty = new Map<string, number>();
    const requestedVariantQty = new Map<string, number>();

    for (const rawItem of params.items) {
      const product = byIdOrSlug.get(String(rawItem.productId || '').trim());
      if (!product) {
        if (strict) {
          return {
            ok: false,
            statusCode: 404,
            error: 'محصول انتخاب‌شده در فروشگاه یافت نشد.',
            currentItems: this.getHolderItems(params.holderKey, nowMs),
          };
        }
        continue;
      }

      const rawQty = Math.floor(Number(rawItem.qty || 0));
      if (!Number.isFinite(rawQty) || rawQty <= 0) continue;

      const prodVariants =
        params.variantsByProduct?.get(product.id) ?? product.variants ?? [];
      const matchedVariant = rawItem.variantId
        ? prodVariants.find((v) => v.id === rawItem.variantId)
        : rawItem.sku
        ? prodVariants.find((v) => v.sku.toLowerCase() === String(rawItem.sku).toLowerCase())
        : undefined;

      const physicalProdStock = product.inStock ? Math.max(0, product.stockCount) : 0;
      const reservedByOthersProd = this.getReservedQtyForProduct(
        product.id,
        params.holderKey,
        nowMs
      );
      const alreadyRequestedProd = requestedProductQty.get(product.id) || 0;
      const availProdForLine = Math.max(
        0,
        physicalProdStock - reservedByOthersProd - alreadyRequestedProd
      );

      let availForLine = availProdForLine;
      if (matchedVariant && typeof matchedVariant.availableStock === 'number') {
        const physicalVarStock =
          matchedVariant.isPublished !== false ? Math.max(0, matchedVariant.availableStock) : 0;
        const reservedByOthersVar = this.getReservedQtyForVariant(
          matchedVariant.id,
          params.holderKey,
          nowMs
        );
        const alreadyRequestedVar = requestedVariantQty.get(matchedVariant.id) || 0;
        const availVarForLine = Math.max(
          0,
          physicalVarStock - reservedByOthersVar - alreadyRequestedVar
        );
        availForLine = Math.min(availProdForLine, availVarForLine);
      }

      if (rawQty > availForLine) {
        if (strict) {
          const message =
            availForLine <= 0
              ? `موجودی «${product.nameFa}» در حال حاضر در سبد خرید دیگر کاربران رزرو شده یا به اتمام رسیده است.`
              : `تنها ${availForLine} عدد از «${product.nameFa}» برای افزودن به سبد خرید موجود است.`;
          return {
            ok: false,
            statusCode: 409,
            error: message,
            currentItems: this.getHolderItems(params.holderKey, nowMs),
          };
        }
      }

      const finalQty = Math.min(rawQty, availForLine);
      if (finalQty <= 0) continue;

      requestedProductQty.set(product.id, alreadyRequestedProd + finalQty);
      if (matchedVariant) {
        requestedVariantQty.set(
          matchedVariant.id,
          (requestedVariantQty.get(matchedVariant.id) || 0) + finalQty
        );
      }

      const key =
        String(rawItem.key || '').trim() ||
        `${product.id}__${matchedVariant?.id || 'default'}`;

      accepted.push({
        key,
        productId: product.id,
        variantId: matchedVariant?.id ?? (rawItem.variantId || null),
        sku: matchedVariant?.sku ?? (rawItem.sku || null),
        qty: finalQty,
      });
    }

    if (accepted.length === 0) {
      this.buckets.delete(params.holderKey);
      return { ok: true, items: [], expiresAt: null };
    }

    const expiresAt = nowMs + this.ttlMs;
    this.buckets.set(params.holderKey, {
      holderKey: params.holderKey,
      items: accepted,
      expiresAt,
      updatedAt: nowMs,
    });

    return {
      ok: true,
      items: accepted.map((item) => ({ ...item })),
      expiresAt: new Date(expiresAt).toISOString(),
    };
  }

  getProductProjection(
    product: ProductDTO,
    holderKey?: string | null,
    nowMs = Date.now()
  ): ProductReservationProjection {
    this.pruneExpired(nowMs);
    const physicalStock = product.inStock ? Math.max(0, product.stockCount) : 0;
    const totalReserved = this.getReservedQtyForProduct(product.id, null, nowMs);
    const reservedByOthers = holderKey
      ? this.getReservedQtyForProduct(product.id, holderKey, nowMs)
      : totalReserved;
    const reservedByMe = Math.max(0, totalReserved - reservedByOthers);
    const remainingStock = Math.max(0, physicalStock - totalReserved);
    const holderMaxStock = Math.max(0, physicalStock - reservedByOthers);
    return {
      productId: product.id,
      physicalStock,
      reservedByOthers,
      reservedByMe,
      remainingStock,
      holderMaxStock,
    };
  }

  projectProductsForStorefront(
    products: ProductDTO[],
    holderKey?: string | null,
    nowMs = Date.now()
  ): ProductDTO[] {
    this.pruneExpired(nowMs);
    return products.map((product) => {
      const proj = this.getProductProjection(product, holderKey, nowMs);
      const projectedVariants = product.variants
        ? product.variants.map((v) => {
            if (typeof v.availableStock !== 'number') return v;
            const totalVarReserved = this.getReservedQtyForVariant(v.id, null, nowMs);
            const rawVarStock = Math.max(0, v.availableStock);
            const remainingVar = Math.min(
              proj.remainingStock,
              Math.max(0, rawVarStock - totalVarReserved)
            );
            return {
              ...v,
              availableStock: remainingVar,
            };
          })
        : undefined;

      return {
        ...product,
        stockCount: proj.remainingStock,
        inStock: product.inStock && proj.remainingStock > 0,
        ...(proj.reservedByMe > 0 ? { reservedInCartCount: proj.reservedByMe } : {}),
        ...(projectedVariants ? { variants: projectedVariants } : {}),
      };
    });
  }

  /**
   * Produces a product view scoped for validating an order or holder's own cart:
   * only deducts reservations held by OTHER sessions/users so the holder can purchase
   * what they themselves reserved.
   */
  projectProductsForOrderValidation(
    products: ProductDTO[],
    holderKey?: string | null,
    nowMs = Date.now()
  ): ProductDTO[] {
    this.pruneExpired(nowMs);
    return products.map((product) => {
      const physicalStock = product.inStock ? Math.max(0, product.stockCount) : 0;
      const reservedByOthers = this.getReservedQtyForProduct(product.id, holderKey, nowMs);
      const availableForHolder = Math.max(0, physicalStock - reservedByOthers);
      const projectedVariants = product.variants
        ? product.variants.map((v) => {
            if (typeof v.availableStock !== 'number') return v;
            const varReservedByOthers = this.getReservedQtyForVariant(v.id, holderKey, nowMs);
            const rawVar = Math.max(0, v.availableStock);
            return {
              ...v,
              availableStock: Math.min(
                availableForHolder,
                Math.max(0, rawVar - varReservedByOthers)
              ),
            };
          })
        : undefined;

      return {
        ...product,
        stockCount: availableForHolder,
        inStock: product.inStock && availableForHolder > 0,
        ...(projectedVariants ? { variants: projectedVariants } : {}),
      };
    });
  }
}
