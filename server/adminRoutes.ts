import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import {
  StockMovementError,
  toPublicUser,
  type AuthStorageAdapter,
  type BackupSnapshotDTO,
  type StoredUserRecord,
} from './authStore.ts';
import { resolveSessionSecret, validateSafeMediaUrlServer } from './config.ts';
import type { NotificationDispatcher } from './notificationService.ts';
import { getResendProviderStatus } from './resendService.ts';
import { generateSeoContentWithGemini, SeoAiConfigError } from './seoAiService.ts';
import { getSmsProviderStatus } from './smsService.ts';
import {
  DEFAULT_DEV_HOME_SLIDES,
  normalizeHomeSlideInput,
  normalizeOrderStatus,
  normalizeStoreBannerItemServer,
  sanitizeAuditDetails,
  VALID_STOCK_MOVEMENT_TYPES,
  type AttributeDataType,
  type AttributeDefinitionDTO,
  type BrandDTO,
  type CategoryDTO,
  type CoreWebVitalsMetricNameDTO,
  type CustomSpecItemDTO,
  type HomeHeroSlideDTO,
  type NotificationChannel,
  type ProductCategory,
  type ProductDTO,
  type ProductVariantDTO,
  type StockMovementType,
  type StoreBannerDTO,
  type SupportTicketDTO,
  type WarehouseDTO,
  type WarrantyDTO,
} from './storeData.ts';

export interface AdminAuthenticatedRequest extends Request {
  authUser?: StoredUserRecord;
  authSessionId?: string;
}

function slugifyProductInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export interface AdminRouterOptions {
  onStockRestocked?: (info: {
    productId: string;
    variantId?: string | null;
    stockCount: number;
  }) => Promise<void> | void;
  notifier?: NotificationDispatcher;
}

export function createAdminRouter(storage: AuthStorageAdapter, options?: AdminRouterOptions) {
  const router = express.Router();

  router.get('/me', (req: AdminAuthenticatedRequest, res: Response) => {
    res.json({ user: toPublicUser(req.authUser!) });
  });

  router.get('/stats', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json({ stats });
    } catch (err) {
      next(err);
    }
  });

  router.get('/products', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const products = await storage.listProducts({
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        brand: typeof req.query.brand === 'string' ? req.query.brand : undefined,
        inStock: req.query.inStock === 'true',
        sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      });
      res.json({ products, total: products.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/products/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const product = await storage.findProductByIdOrSlug(String(req.params.id || ''));
      if (!product) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }
      const [variants, attributeValues] = await Promise.all([
        storage.listProductVariants(product.id, true).catch(() => []),
        storage.listProductAttributes(product.id).catch(() => []),
      ]);
      res.json({ product: { ...product, variants, attributeValues } });
    } catch (err) {
      next(err);
    }
  });

  router.post('/products', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const body = req.body || {};
      const nameFa = String(body.nameFa || body.name_fa || '').trim();
      const nameEn = String(body.nameEn || body.name_en || nameFa).trim();
      const brand = String(body.brand || '').trim();
      const categoryRaw = String(body.category || '').trim().toLowerCase() as ProductCategory;
      const price = Number(body.price);
      const stockCount = Math.floor(Number(body.stockCount ?? body.stock_count ?? 0));

      if (nameFa.length < 2 || !brand || categoryRaw.length < 2) {
        res.status(400).json({ error: 'نام محصول، برند و دسته‌بندی معتبر الزامی است.' });
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        res.status(400).json({ error: 'قیمت محصول باید عدد مثبت باشد.' });
        return;
      }
      if (!Number.isFinite(stockCount) || stockCount < 0) {
        res.status(400).json({ error: 'موجودی کالا نمی‌تواند منفی باشد.' });
        return;
      }

      const rawSlug = String(body.slug || body.id || slugifyProductInput(nameEn) || `prod-${Date.now()}`).trim();
      const slug = slugifyProductInput(rawSlug) || `prod-${Date.now()}`;
      const id = String(body.id || slug).trim();

      const duplicate =
        (await storage.findProductByIdOrSlug(id)) || (await storage.findProductByIdOrSlug(slug));
      if (duplicate) {
        res.status(409).json({ error: 'محصولی با این شناسه یا اسلاگ قبلاً ثبت شده است.' });
        return;
      }

      const originalPriceRaw = body.originalPrice ?? body.original_price;
      const originalPrice =
        originalPriceRaw !== undefined && originalPriceRaw !== null && Number(originalPriceRaw) > price
          ? Math.round(Number(originalPriceRaw))
          : undefined;
      const discountPercent =
        typeof body.discountPercent === 'number'
          ? body.discountPercent
          : originalPrice
          ? Math.round(((originalPrice - price) / originalPrice) * 100)
          : 0;

      const inStock =
        typeof body.inStock === 'boolean'
          ? body.inStock && stockCount > 0
          : stockCount > 0;

      const primaryImageRaw = String(body.image || body.imageUrl || body.image_url || '').trim();
      const primaryImageCheck = validateSafeMediaUrlServer(primaryImageRaw, {
        allowDataUri: true,
        allowAssetToken: true,
      });
      if (!primaryImageCheck.ok) {
        res.status(400).json({ error: primaryImageCheck.error });
        return;
      }
      const primaryImage = primaryImageCheck.value;
      const rawImages = Array.isArray(body.images)
        ? body.images.map((u: unknown) => String(u || '').trim()).filter(Boolean)
        : [];
      const validatedImages: string[] = [];
      for (const imgUrl of rawImages) {
        const imgCheck = validateSafeMediaUrlServer(imgUrl, {
          allowDataUri: true,
          allowAssetToken: true,
        });
        if (!imgCheck.ok) {
          res.status(400).json({ error: imgCheck.error });
          return;
        }
        if (imgCheck.value) validatedImages.push(imgCheck.value);
      }
      const imagesList = Array.from(new Set([primaryImage, ...validatedImages].filter(Boolean)));
      const customSpecs: CustomSpecItemDTO[] = Array.isArray(body.customSpecs)
        ? body.customSpecs
            .map((item: { label?: unknown; value?: unknown }) => ({
              label: String(item?.label || '').trim(),
              value: String(item?.value || '').trim(),
            }))
            .filter((item: CustomSpecItemDTO) => item.label && item.value)
        : [];
      const nowIso = new Date().toISOString();

      const productPayload: ProductDTO = {
        id,
        slug,
        nameFa,
        nameEn,
        brand,
        category: categoryRaw,
        price: Math.round(price),
        originalPrice,
        discountPercent,
        inStock,
        stockCount,
        expressDelivery: body.expressDelivery !== false,
        warranty: String(body.warranty || '۱۸ ماهه مدیا پردازش + کد رجیستری همتا').trim(),
        badgeText: body.badgeText ? String(body.badgeText).trim() : undefined,
        rating: Number.isFinite(Number(body.rating)) ? Number(body.rating) : 4.8,
        reviewCount: Math.max(0, Math.floor(Number(body.reviewCount ?? 0))),
        recommendPercent: Number.isFinite(Number(body.recommendPercent))
          ? Number(body.recommendPercent)
          : 95,
        image: primaryImage || imagesList[0] || '',
        images: imagesList.length > 0 ? imagesList : undefined,
        colorLabel: String(body.colorLabel || 'مشکی').trim(),
        colors: Array.isArray(body.colors) && body.colors.length > 0
          ? body.colors
          : [{ id: 'midnight', name: String(body.colorLabel || 'مشکی'), hex: '#1e293b' }],
        storageOptions:
          Array.isArray(body.storageOptions) && body.storageOptions.length > 0
            ? body.storageOptions
            : [{ label: '۲۵۶ گیگابایت', subtitle: 'نسخه استاندارد', priceDelta: 0 }],
        specs: {
          display: String(body.specs?.display || 'OLED 120Hz'),
          displayDetails: String(body.specs?.displayDetails || 'کیفیت پرچمدار'),
          chipset: String(body.specs?.chipset || 'پردازنده پرچمدار'),
          chipsetDetails: String(body.specs?.chipsetDetails || 'نسل جدید'),
          camera: String(body.specs?.camera || 'دوربین حرفه‌ای'),
          cameraDetails: String(body.specs?.cameraDetails || 'لرزشگیر اپتیکال'),
          battery: String(body.specs?.battery || '۵۰۰۰ میلی‌آمپر'),
          batteryDetails: String(body.specs?.batteryDetails || 'فست شارژ'),
          storageDefault: String(body.specs?.storageDefault || '۲۵۶ گیگابایت'),
          ram: String(body.specs?.ram || '۸ گیگ'),
          os: String(body.specs?.os || 'نسخه رسمی گلوبال'),
        },
        customSpecs: customSpecs.length > 0 ? customSpecs : undefined,
        editorialReview:
          typeof (body.editorialReview ?? body.editorial_review) === 'string' &&
          String(body.editorialReview ?? body.editorial_review).trim()
            ? String(body.editorialReview ?? body.editorial_review).trim()
            : undefined,
        priceUpdatedAt: String(body.priceUpdatedAt || nowIso),
        descriptionFa:
          typeof (body.descriptionFa ?? body.description_fa) === 'string' &&
          String(body.descriptionFa ?? body.description_fa).trim()
            ? String(body.descriptionFa ?? body.description_fa).trim()
            : undefined,
        isFeaturedDeal: Boolean(body.isFeaturedDeal),
        isPopular: Boolean(body.isPopular),
        seoTitle:
          typeof (body.seoTitle ?? body.seo_title) === 'string' &&
          String(body.seoTitle ?? body.seo_title).trim()
            ? String(body.seoTitle ?? body.seo_title).trim()
            : undefined,
        seoDescription:
          typeof (body.seoDescription ?? body.seo_description) === 'string' &&
          String(body.seoDescription ?? body.seo_description).trim()
            ? String(body.seoDescription ?? body.seo_description).trim()
            : undefined,
        imageAlt:
          typeof (body.imageAlt ?? body.image_alt) === 'string' &&
          String(body.imageAlt ?? body.image_alt).trim()
            ? String(body.imageAlt ?? body.image_alt).trim()
            : undefined,
        noindex: Boolean(body.noindex),
        salesRank: Math.max(1, Math.floor(Number(body.salesRank ?? 100))),
        releaseOrder: Math.max(1, Math.floor(Number(body.releaseOrder ?? 100))),
      };

      const created = await storage.createProduct(productPayload);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'product.create',
        entityType: 'product',
        entityId: created.id,
        details: sanitizeAuditDetails({
          slug: created.slug,
          nameFa: created.nameFa,
          price: created.price,
          stockCount: created.stockCount,
        }),
      });

      res.status(201).json({ product: created });
    } catch (err) {
      next(err);
    }
  });

  const handleUpdateProduct = async (req: AdminAuthenticatedRequest, res: Response, next: express.NextFunction) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const existing = await storage.findProductByIdOrSlug(targetId);
      if (!existing) {
        res.status(404).json({ error: 'محصول مورد نظر یافت نشد.' });
        return;
      }

      const body = req.body || {};
      const patch: Partial<ProductDTO> = {};

      if (body.nameFa !== undefined || body.name_fa !== undefined) {
        patch.nameFa = String(body.nameFa ?? body.name_fa).trim();
      }
      if (body.nameEn !== undefined || body.name_en !== undefined) {
        patch.nameEn = String(body.nameEn ?? body.name_en).trim();
      }
      if (body.brand !== undefined) patch.brand = String(body.brand).trim();
      if (body.category !== undefined) {
        const cat = String(body.category).trim().toLowerCase() as ProductCategory;
        if (cat.length < 2) {
          res.status(400).json({ error: 'دسته‌بندی محصول نامعتبر است.' });
          return;
        }
        patch.category = cat;
      }
      if (body.price !== undefined) {
        const price = Number(body.price);
        if (!Number.isFinite(price) || price <= 0) {
          res.status(400).json({ error: 'قیمت باید عدد مثبت باشد.' });
          return;
        }
        patch.price = Math.round(price);
      }
      if (body.originalPrice !== undefined || body.original_price !== undefined) {
        const orig = Number(body.originalPrice ?? body.original_price);
        patch.originalPrice = Number.isFinite(orig) && orig > 0 ? Math.round(orig) : undefined;
      }
      if (body.discountPercent !== undefined || body.discount_percent !== undefined) {
        patch.discountPercent = Math.max(0, Math.min(99, Number(body.discountPercent ?? body.discount_percent)));
      }
      if (body.stockCount !== undefined || body.stock_count !== undefined) {
        const sc = Math.floor(Number(body.stockCount ?? body.stock_count));
        if (!Number.isFinite(sc) || sc < 0) {
          res.status(400).json({ error: 'موجودی کالا نمی‌تواند منفی باشد.' });
          return;
        }
        patch.stockCount = sc;
      }
      if (typeof body.inStock === 'boolean' || typeof body.in_stock === 'boolean') {
        patch.inStock = Boolean(body.inStock ?? body.in_stock);
      }
      if (typeof body.expressDelivery === 'boolean') patch.expressDelivery = body.expressDelivery;
      if (body.warranty !== undefined) patch.warranty = String(body.warranty).trim();
      if (body.badgeText !== undefined) patch.badgeText = body.badgeText ? String(body.badgeText).trim() : undefined;
      if (body.image !== undefined || body.imageUrl !== undefined || body.image_url !== undefined) {
        const imgCheck = validateSafeMediaUrlServer(
          body.image ?? body.imageUrl ?? body.image_url ?? '',
          { allowDataUri: true, allowAssetToken: true }
        );
        if (!imgCheck.ok) {
          res.status(400).json({ error: imgCheck.error });
          return;
        }
        patch.image = imgCheck.value;
      }
      if (Array.isArray(body.images)) {
        const validatedImages: string[] = [];
        for (const u of body.images) {
          const rawUrl = String(u || '').trim();
          if (!rawUrl) continue;
          const imgCheck = validateSafeMediaUrlServer(rawUrl, {
            allowDataUri: true,
            allowAssetToken: true,
          });
          if (!imgCheck.ok) {
            res.status(400).json({ error: imgCheck.error });
            return;
          }
          if (imgCheck.value) validatedImages.push(imgCheck.value);
        }
        patch.images = validatedImages;
      }
      if (body.colorLabel !== undefined) patch.colorLabel = String(body.colorLabel).trim();
      if (Array.isArray(body.colors)) patch.colors = body.colors;
      if (Array.isArray(body.storageOptions)) patch.storageOptions = body.storageOptions;
      if (body.specs && typeof body.specs === 'object') patch.specs = body.specs;
      if (Array.isArray(body.customSpecs)) {
        patch.customSpecs = body.customSpecs
          .map((item: { label?: unknown; value?: unknown }) => ({
            label: String(item?.label || '').trim(),
            value: String(item?.value || '').trim(),
          }))
          .filter((item: CustomSpecItemDTO) => item.label && item.value);
      }
      if (body.slug !== undefined) {
        const cleanSlug = slugifyProductInput(String(body.slug || ''));
        if (cleanSlug.length >= 2) patch.slug = cleanSlug;
      }
      if (body.descriptionFa !== undefined || body.description_fa !== undefined) {
        const rawDesc = body.descriptionFa ?? body.description_fa;
        patch.descriptionFa = rawDesc ? String(rawDesc).trim() : undefined;
      }
      if (body.editorialReview !== undefined || body.editorial_review !== undefined) {
        const rawEditorial = body.editorialReview ?? body.editorial_review;
        patch.editorialReview = rawEditorial ? String(rawEditorial).trim() : undefined;
      }
      if (body.seoTitle !== undefined || body.seo_title !== undefined) {
        const rawSeoTitle = body.seoTitle ?? body.seo_title;
        patch.seoTitle = rawSeoTitle ? String(rawSeoTitle).trim() : undefined;
      }
      if (body.seoDescription !== undefined || body.seo_description !== undefined) {
        const rawSeoDesc = body.seoDescription ?? body.seo_description;
        patch.seoDescription = rawSeoDesc ? String(rawSeoDesc).trim() : undefined;
      }
      if (body.imageAlt !== undefined || body.image_alt !== undefined) {
        const rawAlt = body.imageAlt ?? body.image_alt;
        patch.imageAlt = rawAlt ? String(rawAlt).trim() : undefined;
      }
      if (typeof body.noindex === 'boolean') patch.noindex = body.noindex;
      if (typeof body.isFeaturedDeal === 'boolean') patch.isFeaturedDeal = body.isFeaturedDeal;
      if (typeof body.isPopular === 'boolean') patch.isPopular = body.isPopular;
      if (body.salesRank !== undefined) patch.salesRank = Number(body.salesRank);
      if (body.releaseOrder !== undefined) patch.releaseOrder = Number(body.releaseOrder);

      const updated = await storage.updateProduct(existing.id, patch);
      if (!updated) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'product.update',
        entityType: 'product',
        entityId: updated.id,
        details: sanitizeAuditDetails({
          changedFields: Object.keys(patch),
          price: updated.price,
          stockCount: updated.stockCount,
          inStock: updated.inStock,
        }),
      });

      if ((existing.stockCount <= 0 || !existing.inStock) && updated.inStock && updated.stockCount > 0) {
        void Promise.resolve(
          options?.onStockRestocked?.({
            productId: updated.id,
            stockCount: updated.stockCount,
          })
        ).catch(() => undefined);
      }

      if (updated.price < existing.price) {
        void options?.notifier
          ?.notifyPriceDrop({
            product: updated,
            previousPrice: existing.price,
            newPrice: updated.price,
          })
          .catch(() => undefined);
      }

      if (body.notifyDiscount === true) {
        const discountPct = Number(updated.discountPercent ?? 0);
        const pctLabel =
          discountPct > 0
            ? `${new Intl.NumberFormat('fa-IR').format(discountPct)}٪ تخفیف ویژه`
            : 'پیشنهاد ویژه';
        void options?.notifier
          ?.notifySpecialDiscount({
            title: `${pctLabel} برای «${updated.nameFa}»`,
            message: `محصول «${updated.nameFa}» با قیمت جدید ${new Intl.NumberFormat('fa-IR').format(updated.price)} تومان در طرح تخفیف ویژه قرار گرفت.`,
            discountLabel: pctLabel,
            product: updated,
          })
          .catch(() => undefined);
      }

      res.json({ product: updated });
    } catch (err) {
      next(err);
    }
  };

  router.patch('/products/:id', handleUpdateProduct);
  router.put('/products/:id', handleUpdateProduct);

  router.patch('/products/:id/inventory', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const existing = await storage.findProductByIdOrSlug(targetId);
      if (!existing) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }

      const stockCount = Math.floor(Number(req.body?.stockCount ?? req.body?.stock_count));
      if (!Number.isFinite(stockCount) || stockCount < 0) {
        res.status(400).json({ error: 'تعداد موجودی باید عدد صحیح غیرمنفی باشد.' });
        return;
      }
      const inStock =
        typeof req.body?.inStock === 'boolean'
          ? req.body.inStock && stockCount > 0
          : stockCount > 0;

      const updated = await storage.updateProductInventory(existing.id, stockCount, inStock);
      if (!updated) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'product.inventory_update',
        entityType: 'product',
        entityId: updated.id,
        details: sanitizeAuditDetails({
          previousStock: existing.stockCount,
          newStock: updated.stockCount,
          inStock: updated.inStock,
        }),
      });

      if ((existing.stockCount <= 0 || !existing.inStock) && updated.inStock && updated.stockCount > 0) {
        void Promise.resolve(
          options?.onStockRestocked?.({
            productId: updated.id,
            stockCount: updated.stockCount,
          })
        ).catch(() => undefined);
      }

      res.json({ product: updated });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/products/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const existing = await storage.findProductByIdOrSlug(targetId);
      if (!existing) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }

      const deleted = await storage.deleteProduct(existing.id);
      if (!deleted) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'product.delete',
        entityType: 'product',
        entityId: existing.id,
        details: sanitizeAuditDetails({
          slug: existing.slug,
          nameFa: existing.nameFa,
        }),
      });

      res.json({ ok: true, id: existing.id });
    } catch (err) {
      next(err);
    }
  });

  router.get('/orders', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const page = Math.max(1, Math.floor(Number(req.query.page || 1)));
      const limit = Math.min(200, Math.max(1, Math.floor(Number(req.query.limit || 50))));
      const offset = (page - 1) * limit;
      const result = await storage.listAllOrders({
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        limit,
        offset,
      });
      res.json({
        orders: result.orders,
        total: result.total,
        page,
        limit,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/orders/:code', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const order = await storage.findOrderByCode(String(req.params.code || ''));
      if (!order) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }
      res.json({ order });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/orders/:code/status', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const code = String(req.params.code || '').trim();
      const rawStatus = String(req.body?.status || '').trim().toLowerCase();
      if (!['pending_payment', 'paid', 'preparing', 'shipped', 'delivered', 'cancelled'].includes(rawStatus)) {
        res.status(400).json({ error: 'وضعیت سفارش معتبر نیست.' });
        return;
      }

      const existing = await storage.findOrderByCode(code);
      if (!existing) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }

      const nextStatus = normalizeOrderStatus(rawStatus);
      if (existing.status === 'expired' && nextStatus !== 'expired') {
        res.status(409).json({
          error: 'این سفارش منقضی شده و موجودی آن به انبار بازگردانده شده است؛ تغییر وضعیت ممکن نیست.',
        });
        return;
      }
      const adminNote =
        req.body?.adminNote !== undefined ? String(req.body.adminNote).trim() : undefined;
      const updated = await storage.updateOrderStatus(existing.orderCode, nextStatus, adminNote);
      if (!updated) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'order.status_update',
        entityType: 'order',
        entityId: updated.orderCode,
        details: sanitizeAuditDetails({
          previousStatus: existing.status,
          newStatus: updated.status,
          adminNote: updated.adminNote,
        }),
      });

      if (existing.status !== updated.status) {
        void options?.notifier
          ?.notifyOrderStatusChanged({
            order: updated,
            previousStatus: existing.status,
            adminNote,
          })
          .catch(() => undefined);
      }

      res.json({ order: updated });
    } catch (err) {
      next(err);
    }
  });

  router.get('/customers', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const page = Math.max(1, Math.floor(Number(req.query.page || 1)));
      const limit = Math.min(200, Math.max(1, Math.floor(Number(req.query.limit || 50))));
      const offset = (page - 1) * limit;
      const result = await storage.listCustomers({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        limit,
        offset,
      });
      res.json({
        customers: result.customers,
        total: result.total,
        page,
        limit,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/customers/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const result = await storage.getCustomerByIdWithOrders(String(req.params.id || ''));
      if (!result) {
        res.status(404).json({ error: 'کاربر یافت نشد.' });
        return;
      }
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/audit-logs', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const limit = Math.min(200, Math.max(1, Math.floor(Number(req.query.limit || 50))));
      const offset = Math.max(0, Math.floor(Number(req.query.offset || 0)));
      const result = await storage.listAuditLogs({
        action: typeof req.query.action === 'string' ? req.query.action : undefined,
        entityType: typeof req.query.entityType === 'string' ? req.query.entityType : undefined,
        limit,
        offset,
      });
      res.json({
        logs: result.logs,
        total: result.total,
        limit,
        offset,
      });
    } catch (err) {
      next(err);
    }
  });

  // Unlimited Nested Category Management
  router.get('/categories', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const categories = await storage.listCategories(true);
      res.json({ categories });
    } catch (err) {
      next(err);
    }
  });

  const handleSaveCategory = async (
    req: AdminAuthenticatedRequest,
    res: Response,
    next: express.NextFunction
  ) => {
    try {
      const body = req.body || {};
      const label = String(body.label || '').trim();
      if (label.length < 2) {
        res.status(400).json({ error: 'عنوان دسته‌بندی باید حداقل ۲ کاراکتر باشد.' });
        return;
      }
      const paramId = req.params.id ? String(req.params.id).trim() : '';
      const rawSlug = String(body.slug || paramId || slugifyProductInput(label) || `cat-${Date.now()}`).trim();
      const slug = slugifyProductInput(rawSlug) || `cat-${Date.now()}`;
      const id = paramId || String(body.id || slug).trim();
      const parentIdRaw = body.parentId !== undefined && body.parentId !== null ? String(body.parentId).trim() : '';
      const parentId = parentIdRaw && parentIdRaw !== id ? parentIdRaw : null;

      const catImageCheck = validateSafeMediaUrlServer(body.image || '', {
        allowDataUri: true,
        allowAssetToken: true,
      });
      if (!catImageCheck.ok) {
        res.status(400).json({ error: catImageCheck.error });
        return;
      }

      const categoryPayload: CategoryDTO = {
        id,
        slug,
        label,
        titleEn: body.titleEn ? String(body.titleEn).trim() : undefined,
        subtitle: String(body.subtitle || '').trim(),
        descriptionFa: body.descriptionFa ? String(body.descriptionFa).trim() : undefined,
        iconName: body.iconName ? String(body.iconName).trim() : undefined,
        parentId,
        isActive: body.isActive !== false,
        image: catImageCheck.value,
        seoTitle: String(body.seoTitle || '').trim(),
        seoDescription: String(body.seoDescription || '').trim(),
        noindex: Boolean(body.noindex),
        sortOrder: Number.isFinite(Number(body.sortOrder)) ? Math.floor(Number(body.sortOrder)) : 100,
      };

      const saved = await storage.upsertCategory(categoryPayload);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: paramId ? 'category.update' : 'category.create',
        entityType: 'category',
        entityId: saved.id,
        details: sanitizeAuditDetails({ label: saved.label, slug: saved.slug, isActive: saved.isActive }),
      });

      res.status(paramId ? 200 : 201).json({ category: saved });
    } catch (err) {
      next(err);
    }
  };

  router.post('/categories', handleSaveCategory);
  router.put('/categories/:id', handleSaveCategory);
  router.patch('/categories/:id', handleSaveCategory);

  router.delete('/categories/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const deleted = await storage.deleteCategory(targetId);
      if (!deleted) {
        res.status(404).json({ error: 'دسته‌بندی یافت نشد.' });
        return;
      }
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'category.delete',
        entityType: 'category',
        entityId: targetId,
        details: sanitizeAuditDetails({ targetId }),
      });
      res.json({ ok: true, id: targetId });
    } catch (err) {
      next(err);
    }
  });

  // Brand Management (custom brands like Huawei, Nothing, etc.)
  router.get('/brands', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const brands = await storage.listBrands();
      res.json({ brands });
    } catch (err) {
      next(err);
    }
  });

  router.post('/brands', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const name = String(req.body?.name || '').trim();
      const labelFa = String(req.body?.labelFa || '').trim();
      if (name.length < 2) {
        res.status(400).json({ error: 'نام برند باید حداقل ۲ کاراکتر باشد.' });
        return;
      }
      const logoCheck = validateSafeMediaUrlServer(req.body?.logoUrl, {
        allowDataUri: true,
        allowAssetToken: true,
      });
      if (!logoCheck.ok) {
        res.status(400).json({ error: logoCheck.error });
        return;
      }
      const websiteCheck = validateSafeMediaUrlServer(req.body?.websiteUrl, { allowDataUri: false });
      if (!websiteCheck.ok) {
        res.status(400).json({ error: websiteCheck.error });
        return;
      }
      const id = String(req.body?.id || slugifyProductInput(name) || `brand-${Date.now()}`).trim();
      const brand: BrandDTO = {
        id,
        name,
        labelFa: labelFa || undefined,
        slug: req.body?.slug ? slugifyProductInput(String(req.body.slug)) : id,
        logoUrl: logoCheck.value || undefined,
        websiteUrl: websiteCheck.value || undefined,
        descriptionFa: req.body?.descriptionFa ? String(req.body.descriptionFa).trim() : undefined,
        seoTitle: req.body?.seoTitle ? String(req.body.seoTitle).trim() : undefined,
        seoDescription: req.body?.seoDescription ? String(req.body.seoDescription).trim() : undefined,
        seoContentFa: req.body?.seoContentFa ? String(req.body.seoContentFa).trim() : undefined,
        noindex: Boolean(req.body?.noindex),
        isFeatured: Boolean(req.body?.isFeatured),
        isActive: req.body?.isActive !== false,
      };
      const saved = await storage.upsertBrand(brand);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'brand.upsert',
        entityType: 'brand',
        entityId: saved.id,
        details: sanitizeAuditDetails({ name: saved.name, labelFa: saved.labelFa }),
      });
      res.status(201).json({ brand: saved });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/brands/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const deleted = await storage.deleteBrand(targetId);
      if (!deleted) {
        res.status(404).json({ error: 'برند یافت نشد.' });
        return;
      }
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'brand.delete',
        entityType: 'brand',
        entityId: targetId,
      });
      res.json({ ok: true, id: targetId });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================================
  // V3 Enterprise Schema Admin APIs: Roles, Warranties, Attributes, Variants, Warehouses & Stock Ledger
  // ============================================================================
  router.get('/roles', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const roles = await storage.listRoles();
      res.json({ roles });
    } catch (err) {
      next(err);
    }
  });

  // Warranties
  router.get('/warranties', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const warranties = await storage.listWarranties(true);
      res.json({ warranties });
    } catch (err) {
      next(err);
    }
  });

  const handleSaveWarranty = async (
    req: AdminAuthenticatedRequest,
    res: Response,
    next: express.NextFunction
  ) => {
    try {
      const body = req.body || {};
      const paramId = req.params.id ? String(req.params.id).trim() : '';
      const existing = paramId
        ? (await storage.listWarranties(true)).find((w) => w.id === paramId) || null
        : null;
      if (paramId && !existing) {
        res.status(404).json({ error: 'گارانتی مورد نظر یافت نشد.' });
        return;
      }
      const providerName = String(
        body.providerName ?? body.provider_name ?? existing?.providerName ?? ''
      ).trim();
      const durationMonths = Math.max(
        1,
        Math.floor(
          Number(body.durationMonths ?? body.duration_months ?? existing?.durationMonths ?? 18)
        )
      );
      const coverageFa = String(
        body.coverageFa ?? body.coverage_fa ?? existing?.coverageFa ?? ''
      ).trim();
      if (providerName.length < 2 || coverageFa.length < 4) {
        res.status(400).json({ error: 'نام شرکت گارانتی و شرح پوشش گارانتی الزامی است.' });
        return;
      }
      let validatedTermsUrl: string | null = existing?.termsUrl ?? null;
      if (body.termsUrl !== undefined) {
        const termsCheck = validateSafeMediaUrlServer(body.termsUrl, { allowDataUri: false });
        if (!termsCheck.ok) {
          res.status(400).json({ error: termsCheck.error });
          return;
        }
        validatedTermsUrl = termsCheck.value || null;
      }
      const payload: WarrantyDTO = {
        id: paramId || String(body.id || '').trim(),
        providerName,
        durationMonths,
        coverageFa,
        termsUrl: validatedTermsUrl,
        isActive:
          typeof body.isActive === 'boolean' ? body.isActive : existing ? existing.isActive : true,
      };
      const saved = await storage.upsertWarranty(payload);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: paramId ? 'warranty.update' : 'warranty.create',
        entityType: 'warranty',
        entityId: saved.id,
        details: sanitizeAuditDetails({ providerName: saved.providerName, durationMonths: saved.durationMonths }),
      });
      res.status(paramId ? 200 : 201).json({ warranty: saved });
    } catch (err) {
      next(err);
    }
  };

  router.post('/warranties', handleSaveWarranty);
  router.patch('/warranties/:id', handleSaveWarranty);

  router.delete('/warranties/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const id = String(req.params.id || '').trim();
      const deleted = await storage.deleteWarranty(id);
      if (!deleted) {
        res.status(404).json({ error: 'گارانتی مورد نظر یافت نشد.' });
        return;
      }
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'warranty.delete',
        entityType: 'warranty',
        entityId: id,
      });
      res.json({ ok: true, id });
    } catch (err) {
      next(err);
    }
  });

  // Technical Attributes (EAV)
  router.get('/attributes', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const attributes = await storage.listAttributes(category);
      res.json({ attributes });
    } catch (err) {
      next(err);
    }
  });

  router.post('/attributes', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const body = req.body || {};
      const code = slugifyProductInput(String(body.code || '')).replace(/-/g, '_');
      const nameFa = String(body.nameFa || body.name_fa || '').trim();
      const nameEn = String(body.nameEn || body.name_en || code).trim();
      const dataTypeRaw = String(body.dataType || body.data_type || 'text').trim().toLowerCase();
      const dataType: AttributeDataType = ['text', 'number', 'boolean', 'select'].includes(dataTypeRaw)
        ? (dataTypeRaw as AttributeDataType)
        : 'text';
      if (code.length < 2 || nameFa.length < 2) {
        res.status(400).json({ error: 'کد ویژگی و عنوان فارسی معتبر الزامی است.' });
        return;
      }
      const payload: AttributeDefinitionDTO = {
        id: String(body.id || '').trim(),
        code,
        nameFa,
        nameEn,
        dataType,
        unit: body.unit ? String(body.unit).trim() : null,
        isFilterable: body.isFilterable !== false,
        sortOrder: Number.isFinite(Number(body.sortOrder)) ? Math.floor(Number(body.sortOrder)) : 50,
        categoryIds: Array.isArray(body.categoryIds)
          ? body.categoryIds.map((c: unknown) => String(c || '').trim()).filter(Boolean)
          : undefined,
      };
      const saved = await storage.upsertAttribute(payload);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'attribute.upsert',
        entityType: 'attribute',
        entityId: saved.id,
        details: sanitizeAuditDetails({ code: saved.code, nameFa: saved.nameFa }),
      });
      res.status(201).json({ attribute: saved });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/attributes/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const target = String(req.params.id || '').trim();
      const deleted = await storage.deleteAttribute(target);
      if (!deleted) {
        res.status(404).json({ error: 'ویژگی فنی یافت نشد.' });
        return;
      }
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'attribute.delete',
        entityType: 'attribute',
        entityId: target,
      });
      res.json({ ok: true, id: target });
    } catch (err) {
      next(err);
    }
  });

  router.put('/products/:id/attributes', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const product = await storage.findProductByIdOrSlug(String(req.params.id || ''));
      if (!product) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }
      const rawValues = Array.isArray(req.body?.values) ? req.body.values : null;
      if (!rawValues) {
        res.status(400).json({ error: 'فیلد values باید به صورت آرایه ارسال شود.' });
        return;
      }
      const saved = await storage.setProductAttributes(product.id, rawValues);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'product.attributes_update',
        entityType: 'product',
        entityId: product.id,
        details: sanitizeAuditDetails({ count: saved.length }),
      });
      res.json({ productId: product.id, attributeValues: saved });
    } catch (err) {
      next(err);
    }
  });

  // Product Variants (SKU / Part Number / Color / Storage / Cost Price)
  router.get('/products/:id/variants', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const product = await storage.findProductByIdOrSlug(String(req.params.id || ''));
      if (!product) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }
      const variants = await storage.listProductVariants(product.id, true);
      res.json({ productId: product.id, variants });
    } catch (err) {
      next(err);
    }
  });

  router.post('/products/:id/variants', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const product = await storage.findProductByIdOrSlug(String(req.params.id || ''));
      if (!product) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }
      const body = req.body || {};
      const sku = String(body.sku || '').trim().toUpperCase();
      const colorNameFa = String(body.colorNameFa || body.color_name_fa || '').trim();
      const priceToman = Number(body.priceToman ?? body.price_toman);
      if (sku.length < 3 || colorNameFa.length < 2 || !Number.isFinite(priceToman) || priceToman <= 0) {
        res.status(400).json({ error: 'کد SKU، نام رنگ فارسی و قیمت معتبر (مثبت) الزامی است.' });
        return;
      }
      const payload: ProductVariantDTO = {
        id: String(body.id || '').trim(),
        productId: product.id,
        warrantyId: body.warrantyId ? String(body.warrantyId).trim() : null,
        sku,
        barcode: body.barcode ? String(body.barcode).trim() : null,
        partNumber: body.partNumber ? String(body.partNumber).trim() : null,
        colorId: body.colorId ? String(body.colorId).trim() : undefined,
        colorNameFa,
        colorNameEn: body.colorNameEn ? String(body.colorNameEn).trim() : null,
        colorHex: String(body.colorHex || '#1e293b').trim(),
        storage: body.storage ? String(body.storage).trim() : null,
        ram: body.ram ? String(body.ram).trim() : null,
        simType: body.simType ? String(body.simType).trim() : null,
        priceToman: Math.round(priceToman),
        originalPriceToman:
          body.originalPriceToman !== undefined && Number(body.originalPriceToman) > 0
            ? Math.round(Number(body.originalPriceToman))
            : null,
        costPriceToman:
          body.costPriceToman !== undefined && Number(body.costPriceToman) >= 0
            ? Math.round(Number(body.costPriceToman))
            : null,
        isPublished: body.isPublished !== false,
      };
      const saved = await storage.upsertProductVariant(payload);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'variant.upsert',
        entityType: 'product_variant',
        entityId: saved.id,
        details: sanitizeAuditDetails({ productId: product.id, sku: saved.sku, priceToman: saved.priceToman }),
      });
      res.status(201).json({ variant: saved });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/variants/:variantId', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const existing = await storage.findVariantByIdOrSku(String(req.params.variantId || ''));
      if (!existing) {
        res.status(404).json({ error: 'تنوع کالا یافت نشد.' });
        return;
      }
      const body = req.body || {};
      const nextPrice =
        body.priceToman !== undefined ? Number(body.priceToman) : existing.priceToman;
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
        res.status(400).json({ error: 'قیمت تنوع باید عدد مثبت باشد.' });
        return;
      }
      const merged: ProductVariantDTO = {
        ...existing,
        warrantyId: body.warrantyId !== undefined ? (body.warrantyId ? String(body.warrantyId) : null) : existing.warrantyId,
        sku: body.sku ? String(body.sku).trim().toUpperCase() : existing.sku,
        barcode: body.barcode !== undefined ? (body.barcode ? String(body.barcode).trim() : null) : existing.barcode,
        partNumber: body.partNumber !== undefined ? (body.partNumber ? String(body.partNumber).trim() : null) : existing.partNumber,
        colorNameFa: body.colorNameFa ? String(body.colorNameFa).trim() : existing.colorNameFa,
        colorNameEn: body.colorNameEn !== undefined ? (body.colorNameEn ? String(body.colorNameEn).trim() : null) : existing.colorNameEn,
        colorHex: body.colorHex ? String(body.colorHex).trim() : existing.colorHex,
        storage: body.storage !== undefined ? (body.storage ? String(body.storage).trim() : null) : existing.storage,
        ram: body.ram !== undefined ? (body.ram ? String(body.ram).trim() : null) : existing.ram,
        simType: body.simType !== undefined ? (body.simType ? String(body.simType).trim() : null) : existing.simType,
        priceToman: Math.round(nextPrice),
        originalPriceToman:
          body.originalPriceToman !== undefined
            ? Number(body.originalPriceToman) > 0
              ? Math.round(Number(body.originalPriceToman))
              : null
            : existing.originalPriceToman,
        costPriceToman:
          body.costPriceToman !== undefined
            ? Number(body.costPriceToman) >= 0
              ? Math.round(Number(body.costPriceToman))
              : null
            : existing.costPriceToman,
        isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : existing.isPublished,
      };
      const saved = await storage.upsertProductVariant(merged);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'variant.update',
        entityType: 'product_variant',
        entityId: saved.id,
        details: sanitizeAuditDetails({ sku: saved.sku, priceToman: saved.priceToman }),
      });
      if (saved.priceToman < existing.priceToman) {
        const parentProduct = await storage.findProductByIdOrSlug(saved.productId).catch(() => null);
        if (parentProduct) {
          void options?.notifier
            ?.notifyPriceDrop({
              product: parentProduct,
              previousPrice: existing.priceToman,
              newPrice: saved.priceToman,
            })
            .catch(() => undefined);
        }
      }
      res.json({ variant: saved });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/variants/:variantId', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const id = String(req.params.variantId || '').trim();
      const deleted = await storage.deleteProductVariant(id);
      if (!deleted) {
        res.status(404).json({ error: 'تنوع کالا یافت نشد.' });
        return;
      }
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'variant.delete',
        entityType: 'product_variant',
        entityId: id,
      });
      res.json({ ok: true, id });
    } catch (err) {
      next(err);
    }
  });

  // Multi-Warehouse & Stock Ledger
  router.get('/warehouses', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const warehouses = await storage.listWarehouses(true);
      res.json({ warehouses });
    } catch (err) {
      next(err);
    }
  });

  const handleSaveWarehouse = async (
    req: AdminAuthenticatedRequest,
    res: Response,
    next: express.NextFunction
  ) => {
    try {
      const body = req.body || {};
      const paramId = req.params.id ? String(req.params.id).trim() : '';
      const existing = paramId
        ? (await storage.listWarehouses(true)).find((w) => w.id === paramId) || null
        : null;
      if (paramId && !existing) {
        res.status(404).json({ error: 'انبار مورد نظر یافت نشد.' });
        return;
      }
      const code = String(body.code ?? existing?.code ?? '').trim().toUpperCase();
      const nameFa = String(body.nameFa ?? body.name_fa ?? existing?.nameFa ?? '').trim();
      const city = String(body.city ?? existing?.city ?? '').trim();
      if (code.length < 2 || nameFa.length < 2 || city.length < 2) {
        res.status(400).json({ error: 'کد انبار، نام انبار و شهر الزامی است.' });
        return;
      }
      const payload: WarehouseDTO = {
        id: paramId || String(body.id || '').trim(),
        code,
        nameFa,
        city,
        addressFa:
          body.addressFa !== undefined
            ? body.addressFa
              ? String(body.addressFa).trim()
              : null
            : existing?.addressFa ?? null,
        isActive:
          typeof body.isActive === 'boolean' ? body.isActive : existing ? existing.isActive : true,
      };
      const saved = await storage.upsertWarehouse(payload);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: paramId ? 'warehouse.update' : 'warehouse.create',
        entityType: 'warehouse',
        entityId: saved.id,
        details: sanitizeAuditDetails({ code: saved.code, nameFa: saved.nameFa }),
      });
      res.status(paramId ? 200 : 201).json({ warehouse: saved });
    } catch (err) {
      next(err);
    }
  };

  router.post('/warehouses', handleSaveWarehouse);
  router.patch('/warehouses/:id', handleSaveWarehouse);

  router.get('/warehouse-stock', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const stock = await storage.listWarehouseStock({
        warehouseId: typeof req.query.warehouseId === 'string' ? req.query.warehouseId : undefined,
        variantId: typeof req.query.variantId === 'string' ? req.query.variantId : undefined,
        productId: typeof req.query.productId === 'string' ? req.query.productId : undefined,
        lowStockOnly: req.query.lowStockOnly === 'true',
      });
      res.json({ stock, total: stock.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/stock-movements', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const movements = await storage.listStockMovements({
        warehouseId: typeof req.query.warehouseId === 'string' ? req.query.warehouseId : undefined,
        variantId: typeof req.query.variantId === 'string' ? req.query.variantId : undefined,
        movementType: typeof req.query.movementType === 'string' ? req.query.movementType : undefined,
        limit: req.query.limit ? Number(req.query.limit) : 50,
      });
      res.json({ movements, total: movements.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/stock-movements', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const body = req.body || {};
      const warehouseId = String(body.warehouseId || body.warehouse_id || '').trim();
      const variantId = String(body.variantId || body.variant_id || '').trim();
      const movementTypeRaw = String(body.movementType || body.movement_type || '').trim();
      const quantityChange = Math.trunc(Number(body.quantityChange ?? body.quantity_change));

      if (!warehouseId || !variantId) {
        res.status(400).json({ error: 'شناسه انبار (warehouseId) و تنوع کالا (variantId) الزامی است.' });
        return;
      }
      if (!VALID_STOCK_MOVEMENT_TYPES.includes(movementTypeRaw as StockMovementType)) {
        res.status(400).json({ error: 'نوع تراکنش انبار (movementType) معتبر نیست.' });
        return;
      }
      if (!Number.isFinite(quantityChange) || quantityChange === 0) {
        res.status(400).json({ error: 'مقدار تغییر موجودی (quantityChange) باید عدد صحیح غیرصفر باشد.' });
        return;
      }

      const variantBefore = await storage.findVariantByIdOrSku(variantId).catch(() => null);
      const productBefore = variantBefore
        ? await storage.findProductByIdOrSlug(variantBefore.productId).catch(() => null)
        : null;
      const prevProductStock = productBefore?.stockCount ?? 0;
      const prevVariantStock = variantBefore?.availableStock ?? 0;

      const admin = req.authUser!;
      const result = await storage.recordStockMovement({
        warehouseId,
        variantId,
        movementType: movementTypeRaw as StockMovementType,
        quantityChange,
        referenceType: body.referenceType ? String(body.referenceType).trim() : null,
        referenceId: body.referenceId ? String(body.referenceId).trim() : null,
        idempotencyKey: body.idempotencyKey ? String(body.idempotencyKey).trim() : null,
        noteFa: body.noteFa ? String(body.noteFa).trim() : null,
        createdBy: admin.id,
        shelfLocation: body.shelfLocation !== undefined ? String(body.shelfLocation).trim() : undefined,
        minStockAlert:
          body.minStockAlert !== undefined && Number.isFinite(Number(body.minStockAlert))
            ? Number(body.minStockAlert)
            : undefined,
      });

      if (!result.deduplicated) {
        await storage.createAuditLog({
          adminUserId: admin.id,
          adminEmail: admin.email,
          action: 'inventory.stock_movement',
          entityType: 'warehouse_stock',
          entityId: result.stock.id || variantId,
          details: sanitizeAuditDetails({
            warehouseId,
            variantId,
            movementType: movementTypeRaw,
            quantityChange,
            balanceAfter: result.movement.balanceAfter,
            idempotencyKey: result.movement.idempotencyKey,
          }),
        });

        const restockedProductId = result.stock.productId || variantBefore?.productId;
        if (
          restockedProductId &&
          result.stock.availableQty > 0 &&
          (prevProductStock <= 0 || prevVariantStock <= 0)
        ) {
          void Promise.resolve(
            options?.onStockRestocked?.({
              productId: restockedProductId,
              variantId: result.stock.variantId,
              stockCount: result.stock.availableQty,
            })
          ).catch(() => undefined);
        }
      }

      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      if (err instanceof StockMovementError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  // Review Moderation & Rating Recalculation
  router.get('/reviews', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const page = Math.max(1, Math.floor(Number(req.query.page || 1)));
      const limit = Math.min(200, Math.max(1, Math.floor(Number(req.query.limit || 50))));
      const offset = (page - 1) * limit;
      const statusParam = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : 'all';
      const isApproved =
        statusParam === 'pending'
          ? false
          : statusParam === 'approved'
          ? true
          : typeof req.query.isApproved === 'string'
          ? req.query.isApproved === 'true'
          : undefined;
      const result = await storage.listAllReviews({
        isApproved,
        productId: typeof req.query.productId === 'string' ? req.query.productId : undefined,
        limit,
        offset,
      });
      res.json({
        reviews: result.reviews,
        total: result.total,
        page,
        limit,
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/reviews/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const reviewId = String(req.params.id || '').trim();
      if (!reviewId || typeof req.body?.isApproved !== 'boolean') {
        res.status(400).json({ error: 'وضعیت تایید دیدگاه (isApproved) باید به‌صورت boolean ارسال شود.' });
        return;
      }
      const existing = await storage.findProductReviewById(reviewId);
      if (!existing) {
        res.status(404).json({ error: 'دیدگاه مورد نظر یافت نشد.' });
        return;
      }
      const updated = await storage.moderateProductReview(reviewId, req.body.isApproved);
      if (!updated) {
        res.status(404).json({ error: 'دیدگاه مورد نظر یافت نشد.' });
        return;
      }
      const product = await storage.findProductByIdOrSlug(updated.productId);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: updated.isApproved ? 'review.approve' : 'review.reject',
        entityType: 'product_review',
        entityId: updated.id,
        details: sanitizeAuditDetails({
          productId: updated.productId,
          rating: updated.rating,
          verified: updated.verified,
          isApproved: updated.isApproved,
        }),
      });

      if (product && updated.userId && updated.isApproved !== existing.isApproved) {
        void options?.notifier
          ?.notifyReviewEvent({
            event: updated.isApproved ? 'approved' : 'rejected',
            review: updated,
            product,
          })
          .catch(() => undefined);
      }

      res.json({
        review: updated,
        productRating: product
          ? { rating: product.rating, reviewCount: product.reviewCount }
          : undefined,
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/reviews/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const reviewId = String(req.params.id || '').trim();
      const existing = await storage.findProductReviewById(reviewId);
      if (!existing) {
        res.status(404).json({ error: 'دیدگاه مورد نظر یافت نشد.' });
        return;
      }
      const deleted = await storage.deleteProductReview(reviewId);
      if (!deleted) {
        res.status(404).json({ error: 'دیدگاه مورد نظر یافت نشد.' });
        return;
      }
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'review.delete',
        entityType: 'product_review',
        entityId: reviewId,
        details: sanitizeAuditDetails({ productId: existing.productId }),
      });
      res.json({ ok: true, id: reviewId });
    } catch (err) {
      next(err);
    }
  });

  // Product Q&A Moderation & Answer
  router.get('/questions', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const productId =
        typeof req.query.productId === 'string' && req.query.productId.trim()
          ? req.query.productId.trim()
          : undefined;
      const unansweredOnly = req.query.unansweredOnly === 'true';
      const questions = await storage.listAllProductQuestions({ productId, unansweredOnly });
      res.json({ questions, total: questions.length });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/questions/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const questionId = String(req.params.id || '').trim();
      if (!questionId) {
        res.status(400).json({ error: 'شناسه پرسش معتبر نیست.' });
        return;
      }
      const answer =
        req.body?.answer !== undefined
          ? req.body.answer
            ? String(req.body.answer).trim()
            : null
          : undefined;
      const isApproved =
        typeof req.body?.isApproved === 'boolean'
          ? req.body.isApproved
          : typeof req.body?.isPublished === 'boolean'
          ? req.body.isPublished
          : undefined;
      const updated = await storage.answerProductQuestion(questionId, {
        ...(answer !== undefined ? { answer } : {}),
        ...(isApproved !== undefined ? { isApproved } : {}),
      });
      if (!updated) {
        res.status(404).json({ error: 'پرسش مورد نظر یافت نشد.' });
        return;
      }
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'question.answer',
        entityType: 'product_question',
        entityId: updated.id,
        details: sanitizeAuditDetails({
          productId: updated.productId,
          hasAnswer: Boolean(updated.answer),
          isApproved: updated.isApproved,
        }),
      });

      if (answer && updated.answer) {
        const product = await storage.findProductByIdOrSlug(updated.productId).catch(() => null);
        void options?.notifier
          ?.notifyQuestionAnswered({
            question: updated,
            product,
          })
          .catch(() => undefined);
      }

      res.json({ question: updated });
    } catch (err) {
      next(err);
    }
  });

  // Group Broadcasts, Special Discounts & Delivery Logs
  router.get('/notifications/logs', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const channelParam = typeof req.query.channel === 'string' ? req.query.channel.trim() : '';
      const validChannels: NotificationChannel[] = ['in_site', 'email', 'sms', 'push'];
      const channel = validChannels.includes(channelParam as NotificationChannel)
        ? (channelParam as NotificationChannel)
        : undefined;
      const limit = Math.min(200, Math.max(1, Math.floor(Number(req.query.limit || 60))));
      const logs = await storage.listDeliveryLogs({ channel, limit });
      res.json({
        logs,
        providerStatus: {
          email: getResendProviderStatus(),
          sms: getSmsProviderStatus(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/notifications/broadcast', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      if (!options?.notifier) {
        res.status(503).json({ error: 'سرویس ارسال اعلان در دسترس نیست.' });
        return;
      }
      const body = req.body || {};
      const title = String(body.title || '').trim();
      const message = String(body.message || '').trim();
      const link = body.link ? String(body.link).trim() : null;
      const rawAudience = String(body.audience || 'all').trim();
      const audience: 'all' | 'with_orders' | 'newsletter' | 'selected' =
        rawAudience === 'with_orders' || rawAudience === 'newsletter' || rawAudience === 'selected'
          ? rawAudience
          : 'all';
      const userIds = Array.isArray(body.userIds) ? body.userIds.map(String) : undefined;
      const validChannels: NotificationChannel[] = ['in_site', 'email', 'sms', 'push'];
      const rawChannels = Array.isArray(body.channels)
        ? (body.channels as unknown[])
            .map(String)
            .filter((c: string): c is NotificationChannel => validChannels.includes(c as NotificationChannel))
        : (['in_site'] as NotificationChannel[]);
      const channels: NotificationChannel[] = rawChannels.length > 0 ? rawChannels : ['in_site'];

      if (title.length < 3 || message.length < 5) {
        res.status(400).json({ error: 'عنوان (حداقل ۳ کاراکتر) و متن پیام (حداقل ۵ کاراکتر) الزامی است.' });
        return;
      }

      const result = await options.notifier.sendGroupBroadcast({
        audience,
        userIds,
        channels,
        title,
        message,
        link,
      });

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'notifications.broadcast',
        entityType: 'broadcast',
        entityId: result.broadcastId,
        details: sanitizeAuditDetails({
          audience,
          channels,
          recipientsCount: result.recipientsCount,
          title,
        }),
      });

      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/notifications/special-discount', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      if (!options?.notifier) {
        res.status(503).json({ error: 'سرویس ارسال اعلان در دسترس نیست.' });
        return;
      }
      const body = req.body || {};
      const title = String(body.title || '').trim();
      const message = String(body.message || '').trim();
      const couponCode = body.couponCode ? String(body.couponCode).trim().toUpperCase() : undefined;
      const discountLabel = body.discountLabel ? String(body.discountLabel).trim() : undefined;
      const productId = body.productId ? String(body.productId).trim() : '';
      const product = productId ? await storage.findProductByIdOrSlug(productId).catch(() => null) : null;
      const validChannels: NotificationChannel[] = ['in_site', 'email', 'sms', 'push'];
      const rawChannels = Array.isArray(body.channels)
        ? (body.channels as unknown[])
            .map(String)
            .filter((c: string): c is NotificationChannel => validChannels.includes(c as NotificationChannel))
        : undefined;
      const rawAudience = String(body.audience || 'all').trim();
      const audience: 'all' | 'with_orders' | 'newsletter' =
        rawAudience === 'with_orders' || rawAudience === 'newsletter' ? rawAudience : 'all';

      if (title.length < 3 || message.length < 5) {
        res.status(400).json({ error: 'عنوان و متن اطلاع‌رسانی تخفیف ویژه الزامی است.' });
        return;
      }

      const result = await options.notifier.notifySpecialDiscount({
        title,
        message,
        couponCode,
        discountLabel,
        product,
        channels: rawChannels && rawChannels.length > 0 ? rawChannels : undefined,
        audience,
      });

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'notifications.special_discount',
        entityType: 'broadcast',
        entityId: result.broadcastId,
        details: sanitizeAuditDetails({
          title,
          couponCode,
          productId: product?.id,
          recipientsCount: result.recipientsCount,
        }),
      });

      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  // Homepage Hero Slider Management
  router.get('/home-slides', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const slides = await storage.listHomeSlides();
      res.json({ slides });
    } catch (err) {
      next(err);
    }
  });

  router.put('/home-slides', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const rawSlides = req.body?.slides;
      if (!Array.isArray(rawSlides)) {
        res.status(400).json({ error: 'فهرست اسلایدها (slides) باید به‌صورت آرایه ارسال شود.' });
        return;
      }

      const normalized: HomeHeroSlideDTO[] = [];
      for (let i = 0; i < rawSlides.length; i++) {
        const item = normalizeHomeSlideInput(rawSlides[i], i);
        if (!item) {
          res.status(400).json({
            error: `اطلاعات اسلاید شماره ${i + 1} معتبر نیست (عنوان حداقل ۲ کاراکتر الزامی است).`,
          });
          return;
        }
        normalized.push(item);
      }

      const saved = await storage.saveHomeSlides(normalized);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'home_slides.update',
        entityType: 'store_settings',
        entityId: 'home_hero_slides',
        details: sanitizeAuditDetails({ count: saved.length }),
      });

      res.json({ slides: saved });
    } catch (err) {
      next(err);
    }
  });

  router.post('/home-slides', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const existing = await storage.listHomeSlides();
      const draft = normalizeHomeSlideInput(
        req.body,
        existing.length,
        `slide-${Date.now()}`
      );
      if (!draft) {
        res.status(400).json({ error: 'عنوان اسلاید (حداقل ۲ کاراکتر) الزامی است.' });
        return;
      }

      const usedIds = new Set(existing.map((s) => s.id));
      let uniqueId = draft.id;
      let counter = 2;
      while (usedIds.has(uniqueId)) {
        uniqueId = `${draft.id}-${counter++}`;
      }
      const created: HomeHeroSlideDTO = {
        ...draft,
        id: uniqueId,
        sortOrder:
          req.body?.sortOrder !== undefined || req.body?.sort_order !== undefined
            ? draft.sortOrder
            : existing.reduce((max, s) => Math.max(max, s.sortOrder), 0) + 1,
        updatedAt: new Date().toISOString(),
      };

      const saved = await storage.saveHomeSlides([...existing, created]);
      const createdSaved = saved.find((s) => s.id === created.id) || created;
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'home_slides.create',
        entityType: 'home_slide',
        entityId: createdSaved.id,
        details: sanitizeAuditDetails({
          productId: createdSaved.productId,
          title: createdSaved.title,
        }),
      });

      res.status(201).json({ slide: createdSaved, slides: saved });
    } catch (err) {
      next(err);
    }
  });

  router.post('/home-slides/reset', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const saved = await storage.saveHomeSlides(DEFAULT_DEV_HOME_SLIDES.map((s) => ({ ...s })));
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'home_slides.reset',
        entityType: 'store_settings',
        entityId: 'home_hero_slides',
        details: sanitizeAuditDetails({ count: saved.length }),
      });
      res.json({ slides: saved });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/home-slides/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const existing = await storage.listHomeSlides();
      const index = existing.findIndex((s) => s.id === targetId);
      if (index === -1) {
        res.status(404).json({ error: 'اسلاید مورد نظر یافت نشد.' });
        return;
      }

      const prev = existing[index];
      const mergedInput = {
        ...prev,
        ...(req.body || {}),
        id: prev.id,
      };
      const updated = normalizeHomeSlideInput(mergedInput, index, prev.id);
      if (!updated) {
        res.status(400).json({ error: 'عنوان اسلاید نمی‌تواند خالی باشد.' });
        return;
      }
      updated.updatedAt = new Date().toISOString();

      const nextList = existing.map((s, idx) => (idx === index ? updated : s));
      const saved = await storage.saveHomeSlides(nextList);
      const savedSlide = saved.find((s) => s.id === updated.id) || updated;

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'home_slides.update',
        entityType: 'home_slide',
        entityId: savedSlide.id,
        details: sanitizeAuditDetails({
          productId: savedSlide.productId,
          isActive: savedSlide.isActive,
          sortOrder: savedSlide.sortOrder,
        }),
      });

      res.json({ slide: savedSlide, slides: saved });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/home-slides/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const existing = await storage.listHomeSlides();
      if (!existing.some((s) => s.id === targetId)) {
        res.status(404).json({ error: 'اسلاید مورد نظر یافت نشد.' });
        return;
      }

      const remaining = existing
        .filter((s) => s.id !== targetId)
        .map((s, idx) => ({ ...s, sortOrder: idx + 1 }));
      const saved = await storage.saveHomeSlides(remaining);

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'home_slides.delete',
        entityType: 'home_slide',
        entityId: targetId,
      });

      res.json({ ok: true, id: targetId, slides: saved });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================================
  // SEO Management, Search Console, Analytics, Core Web Vitals & Gemini SEO Copy
  // ============================================================================
  router.get('/seo/settings', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const seoSettings = await storage.getSeoSettings();
      res.json({ seoSettings });
    } catch (err) {
      next(err);
    }
  });

  router.put('/seo/settings', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const saved = await storage.saveSeoSettings(req.body || {});
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'seo.settings_update',
        entityType: 'seo_settings',
        entityId: 'global',
        details: sanitizeAuditDetails({
          hasGscVerification: Boolean(saved.googleSearchConsoleVerification),
          hasAnalyticsId: Boolean(saved.googleAnalyticsId),
          redirectsCount: saved.redirects.length,
          disallowCount: saved.robotsDisallowPaths.length,
        }),
      });
      res.json({ seoSettings: saved });
    } catch (err) {
      next(err);
    }
  });

  router.get('/seo/vitals', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const samples = await storage.listWebVitals();
      const specs: Array<{
        name: CoreWebVitalsMetricNameDTO;
        labelFa: string;
        unit: string;
        good: number;
        poor: number;
      }> = [
        { name: 'LCP', labelFa: 'بزرگ‌ترین ترسیم محتوایی (LCP)', unit: 'ms', good: 2500, poor: 4000 },
        { name: 'INP', labelFa: 'تأخیر تعامل تا رنگ‌دهی بعدی (INP)', unit: 'ms', good: 200, poor: 500 },
        { name: 'CLS', labelFa: 'تغییر چیدمان تجمعی (CLS)', unit: '', good: 0.1, poor: 0.25 },
        { name: 'FCP', labelFa: 'نخستین ترسیم محتوایی (FCP)', unit: 'ms', good: 1800, poor: 3000 },
        { name: 'TTFB', labelFa: 'زمان اولین بایت (TTFB)', unit: 'ms', good: 800, poor: 1800 },
      ];

      const summary = specs.map((spec) => {
        const list = samples.filter((s) => s.name === spec.name);
        if (list.length === 0) {
          return {
            name: spec.name,
            labelFa: spec.labelFa,
            unit: spec.unit,
            sampleCount: 0,
            latestValue: null,
            averageValue: null,
            p75Value: null,
            latestRating: null,
            thresholds: { good: spec.good, poor: spec.poor },
          };
        }
        const sorted = list.map((x) => x.value).sort((a, b) => a - b);
        const avg = sorted.reduce((acc, v) => acc + v, 0) / sorted.length;
        const p75Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.75));
        const roundVal = (n: number) =>
          spec.name === 'CLS' ? Number(n.toFixed(3)) : Math.round(n);
        return {
          name: spec.name,
          labelFa: spec.labelFa,
          unit: spec.unit,
          sampleCount: list.length,
          latestValue: roundVal(list[0].value),
          averageValue: roundVal(avg),
          p75Value: roundVal(sorted[p75Idx]),
          latestRating: list[0].rating,
          thresholds: { good: spec.good, poor: spec.poor },
        };
      });

      res.json({
        summary,
        recentSamples: samples.slice(0, 30),
        totalSamples: samples.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/seo/audit', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const [products, categories, brands, seoSettings] = await Promise.all([
        storage.listProducts({}),
        storage.listCategories(true),
        storage.listBrands(),
        storage.getSeoSettings(),
      ]);

      const issues: Array<{
        id: string;
        entityType: 'product' | 'category' | 'brand' | 'settings';
        entityId: string;
        entityLabel: string;
        severity: 'error' | 'warning';
        code: string;
        message: string;
        path: string;
      }> = [];

      if (!seoSettings.googleSearchConsoleVerification) {
        issues.push({
          id: 'settings-gsc-missing',
          entityType: 'settings',
          entityId: 'global',
          entityLabel: 'تنظیمات عمومی سئو',
          severity: 'warning',
          code: 'GSC_MISSING',
          message: 'کد تایید Google Search Console هنوز ثبت نشده است.',
          path: '/',
        });
      }

      if (!seoSettings.googleAnalyticsId) {
        issues.push({
          id: 'settings-ga-missing',
          entityType: 'settings',
          entityId: 'global',
          entityLabel: 'تنظیمات عمومی سئو',
          severity: 'warning',
          code: 'GA4_MISSING',
          message: 'شناسه Google Analytics (G-XXXXXXXXXX) هنوز پیکربندی نشده است.',
          path: '/',
        });
      }

      const seenSlugs = new Map<string, string>();
      for (const p of products) {
        if (p.isPublished === false) continue;
        const slugKey = p.slug.toLowerCase();
        if (seenSlugs.has(slugKey)) {
          issues.push({
            id: `prod-dup-slug-${p.id}`,
            entityType: 'product',
            entityId: p.id,
            entityLabel: p.nameFa,
            severity: 'error',
            code: 'DUPLICATE_SLUG',
            message: `آدرس (Slug) تکراری با محصول دیگری: /product/${p.slug}`,
            path: `/product/${p.slug}`,
          });
        } else {
          seenSlugs.set(slugKey, p.id);
        }

        const effectiveTitle = p.seoTitle?.trim() || `${p.nameFa} | فروشگاه موبایل امیر`;
        if (!p.seoTitle?.trim()) {
          issues.push({
            id: `prod-title-auto-${p.id}`,
            entityType: 'product',
            entityId: p.id,
            entityLabel: p.nameFa,
            severity: 'warning',
            code: 'MISSING_CUSTOM_SEO_TITLE',
            message: 'عنوان سئوی اختصاصی ثبت نشده و از عنوان پیش‌فرض محصول استفاده می‌شود.',
            path: `/product/${p.slug}`,
          });
        } else if (effectiveTitle.length > 72) {
          issues.push({
            id: `prod-title-long-${p.id}`,
            entityType: 'product',
            entityId: p.id,
            entityLabel: p.nameFa,
            severity: 'warning',
            code: 'LONG_SEO_TITLE',
            message: `عنوان سئو طولانی است (${effectiveTitle.length} کاراکتر؛ حد مطلوب ۶۵ کاراکتر).`,
            path: `/product/${p.slug}`,
          });
        }

        const effectiveDesc = p.seoDescription?.trim() || p.descriptionFa?.trim() || '';
        if (!effectiveDesc) {
          issues.push({
            id: `prod-desc-missing-${p.id}`,
            entityType: 'product',
            entityId: p.id,
            entityLabel: p.nameFa,
            severity: 'error',
            code: 'MISSING_META_DESCRIPTION',
            message: 'توضیحات متا و معرفی سئویی محصول خالی است.',
            path: `/product/${p.slug}`,
          });
        } else if (effectiveDesc.length < 70) {
          issues.push({
            id: `prod-desc-short-${p.id}`,
            entityType: 'product',
            entityId: p.id,
            entityLabel: p.nameFa,
            severity: 'warning',
            code: 'SHORT_META_DESCRIPTION',
            message: `توضیحات متا کوتاه است (${effectiveDesc.length} کاراکتر؛ توصیه: ۱۲۰ تا ۱۶۰ کاراکتر).`,
            path: `/product/${p.slug}`,
          });
        }

        if (!p.image || !p.image.trim()) {
          issues.push({
            id: `prod-img-missing-${p.id}`,
            entityType: 'product',
            entityId: p.id,
            entityLabel: p.nameFa,
            severity: 'warning',
            code: 'MISSING_PRODUCT_IMAGE',
            message: 'تصویر شاخص اختصاصی برای ایندکس تصاویر و Open Graph تعریف نشده است.',
            path: `/product/${p.slug}`,
          });
        }
      }

      for (const c of categories) {
        if (!c.isActive) continue;
        if (!c.seoTitle?.trim() || !c.seoDescription?.trim()) {
          issues.push({
            id: `cat-seo-${c.id}`,
            entityType: 'category',
            entityId: c.id,
            entityLabel: c.label,
            severity: 'warning',
            code: 'CATEGORY_INCOMPLETE_SEO',
            message: 'عنوان یا توضیحات متای اختصاصی این دسته‌بندی ناقص است.',
            path: `/category/${c.slug}`,
          });
        }
      }

      for (const b of brands) {
        if (b.isActive === false) continue;
        if (!b.seoTitle?.trim() || !b.seoDescription?.trim()) {
          issues.push({
            id: `brand-seo-${b.id}`,
            entityType: 'brand',
            entityId: b.id,
            entityLabel: b.labelFa || b.name,
            severity: 'warning',
            code: 'BRAND_INCOMPLETE_SEO',
            message: 'صفحه برند هنوز عنوان یا توضیحات متای اختصاصی سئو ندارد.',
            path: `/brand/${b.slug || b.id}`,
          });
        }
      }

      res.json({
        summary: {
          totalChecked: products.length + categories.length + brands.length,
          errorsCount: issues.filter((i) => i.severity === 'error').length,
          warningsCount: issues.filter((i) => i.severity === 'warning').length,
          customProductSeoCount: products.filter((p) => Boolean(p.seoTitle?.trim())).length,
          customCategorySeoCount: categories.filter((c) => Boolean(c.seoTitle?.trim())).length,
          customBrandSeoCount: brands.filter((b) => Boolean(b.seoTitle?.trim())).length,
        },
        issues: issues.slice(0, 120),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/seo/generate', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const body = req.body || {};
      const targetType =
        body.targetType === 'category' || body.targetType === 'brand' ? body.targetType : 'product';
      const nameFa = String(body.nameFa || '').trim();
      if (!nameFa) {
        res.status(400).json({ error: 'نام فارسی آیتم برای تولید محتوای سئو الزامی است.' });
        return;
      }

      const generated = await generateSeoContentWithGemini({
        targetType,
        nameFa,
        nameEn: body.nameEn ? String(body.nameEn).trim() : undefined,
        brand: body.brand ? String(body.brand).trim() : undefined,
        category: body.category ? String(body.category).trim() : undefined,
        specsSummary: body.specsSummary ? String(body.specsSummary).trim() : undefined,
        currentDescription: body.currentDescription ? String(body.currentDescription).trim() : undefined,
      });

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'seo.ai_generate',
        entityType: targetType,
        entityId: String(body.targetId || nameFa).slice(0, 80),
        details: sanitizeAuditDetails({ model: generated.model, targetType }),
      });

      res.json({ generated });
    } catch (err) {
      if (err instanceof SeoAiConfigError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  const computeBackupIntegrityHash = (snapshot: BackupSnapshotDTO): string =>
    crypto
      .createHmac('sha256', resolveSessionSecret())
      .update(JSON.stringify(snapshot))
      .digest('hex');

  router.get('/backup/export', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const backup = await storage.exportBackupSnapshot();
      const integrityHash = computeBackupIntegrityHash(backup);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'system.backup_export',
        entityType: 'system_backup',
        entityId: backup.createdAt,
        details: sanitizeAuditDetails({
          mode: backup.mode,
          productsCount: backup.data.products.length,
          ordersCount: backup.data.orders.length,
        }),
      });
      res.json({ backup, integrityHash });
    } catch (err) {
      next(err);
    }
  });

  router.post('/backup/restore', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const backup = req.body?.backup as BackupSnapshotDTO | undefined;
      const integrityHash = String(req.body?.integrityHash || '').trim();
      if (!backup || backup.version !== 1 || !backup.data || !integrityHash) {
        res.status(400).json({ error: 'فایل پشتیبان یا امضای یکپارچگی آن کامل نیست.' });
        return;
      }
      const expected = computeBackupIntegrityHash(backup);
      const a = Buffer.from(integrityHash, 'hex');
      const b = Buffer.from(expected, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(400).json({ error: 'امضای یکپارچگی فایل پشتیبان معتبر نیست یا فایل دستکاری شده است.' });
        return;
      }
      const result = await storage.restoreBackupSnapshot(backup);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'system.backup_restore',
        entityType: 'system_backup',
        entityId: String(backup.createdAt || new Date().toISOString()),
        details: sanitizeAuditDetails(result.restoredCounts),
      });
      res.json({ ok: true, restoredCounts: result.restoredCounts });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================================
  // General Store Settings (Section 26) & Promotional Banners
  // ============================================================================
  const isValidAdminEmail = (val: string) =>
    !val || (val.length <= 140 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val));

  router.get('/settings', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const settings = await storage.getStoreSettings();
      res.json({
        settings,
        providerStatus: {
          email: getResendProviderStatus(),
          sms: getSmsProviderStatus(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  const saveGeneralSettingsHandler = async (
    req: AdminAuthenticatedRequest,
    res: Response,
    next: express.NextFunction
  ) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

      if (body.identity && typeof body.identity === 'object') {
        const idObj = body.identity as Record<string, unknown>;
        if (idObj.logoUrl !== undefined) {
          const check = validateSafeMediaUrlServer(idObj.logoUrl, {
            allowDataUri: true,
            allowAssetToken: true,
          });
          if (!check.ok) {
            res.status(400).json({ error: `نشانی لوگوی فروشگاه معتبر نیست: ${check.error}` });
            return;
          }
          idObj.logoUrl = check.value;
        }
        if (idObj.faviconUrl !== undefined) {
          const check = validateSafeMediaUrlServer(idObj.faviconUrl, {
            allowDataUri: true,
            allowAssetToken: true,
          });
          if (!check.ok) {
            res.status(400).json({ error: `نشانی فاوآیکون معتبر نیست: ${check.error}` });
            return;
          }
          idObj.faviconUrl = check.value;
        }
      }

      if (body.contact && typeof body.contact === 'object') {
        const cObj = body.contact as Record<string, unknown>;
        if (cObj.email !== undefined && !isValidAdminEmail(String(cObj.email || '').trim())) {
          res.status(400).json({ error: 'فرمت ایمیل اصلی فروشگاه معتبر نیست.' });
          return;
        }
        if (cObj.supportEmail !== undefined && !isValidAdminEmail(String(cObj.supportEmail || '').trim())) {
          res.status(400).json({ error: 'فرمت ایمیل پشتیبانی معتبر نیست.' });
          return;
        }
      }

      if (body.notifications && typeof body.notifications === 'object') {
        const nObj = body.notifications as Record<string, unknown>;
        if (nObj.email && typeof nObj.email === 'object') {
          const em = nObj.email as Record<string, unknown>;
          if (em.fromEmail !== undefined && !isValidAdminEmail(String(em.fromEmail || '').trim())) {
            res.status(400).json({ error: 'فرمت ایمیل فرستنده معتبر نیست.' });
            return;
          }
          if (em.replyToEmail !== undefined && !isValidAdminEmail(String(em.replyToEmail || '').trim())) {
            res.status(400).json({ error: 'فرمت ایمیل پاسخ (Reply-To) معتبر نیست.' });
            return;
          }
        }
      }

      if (body.currencyAndTax && typeof body.currencyAndTax === 'object') {
        const ct = body.currencyAndTax as Record<string, unknown>;
        if (ct.tax && typeof ct.tax === 'object') {
          const rate = Number((ct.tax as Record<string, unknown>).ratePercent);
          if ((ct.tax as Record<string, unknown>).ratePercent !== undefined && (!Number.isFinite(rate) || rate < 0 || rate > 50)) {
            res.status(400).json({ error: 'نرخ مالیات باید بین ۰ تا ۵۰ درصد باشد.' });
            return;
          }
        }
      }

      if (body.checkout && typeof body.checkout === 'object') {
        const ck = body.checkout as Record<string, unknown>;
        if (ck.minOrderAmount !== undefined) {
          const minOrder = Number(ck.minOrderAmount);
          if (!Number.isFinite(minOrder) || minOrder < 0) {
            res.status(400).json({ error: 'حداقل مبلغ سفارش نمی‌تواند منفی باشد.' });
            return;
          }
        }
        if (ck.freeShippingThreshold !== undefined) {
          const threshold = Number(ck.freeShippingThreshold);
          if (!Number.isFinite(threshold) || threshold < 0) {
            res.status(400).json({ error: 'سقف ارسال رایگان نمی‌تواند منفی باشد.' });
            return;
          }
        }
      }

      if (Array.isArray(body.banners)) {
        for (const item of body.banners) {
          if (!item || typeof item !== 'object') continue;
          const b = item as Record<string, unknown>;
          const imgVal = b.imageUrl ?? b.image_url;
          if (imgVal !== undefined) {
            const check = validateSafeMediaUrlServer(imgVal, {
              allowDataUri: true,
              allowAssetToken: true,
            });
            if (!check.ok) {
              res.status(400).json({ error: `نشانی تصویر بنر معتبر نیست: ${check.error}` });
              return;
            }
          }
          const linkVal = b.linkUrl ?? b.link_url;
          if (linkVal !== undefined) {
            const check = validateSafeMediaUrlServer(linkVal, { allowDataUri: false });
            if (!check.ok) {
              res.status(400).json({ error: `لینک بنر معتبر نیست: ${check.error}` });
              return;
            }
          }
        }
      }

      const saved = await storage.saveStoreSettings(body);
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'settings.general_update',
        entityType: 'store_settings',
        entityId: 'general_settings',
        details: sanitizeAuditDetails({
          updatedSections: Object.keys(body).slice(0, 20),
          maintenanceEnabled: saved.maintenance?.enabled ?? false,
        }),
      });

      res.json({
        settings: saved,
        providerStatus: {
          email: getResendProviderStatus(),
          sms: getSmsProviderStatus(),
        },
      });
    } catch (err) {
      next(err);
    }
  };

  router.put('/settings', saveGeneralSettingsHandler);
  router.patch('/settings', saveGeneralSettingsHandler);

  router.post('/settings/reset', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const saved = await storage.resetGeneralStoreSettings();
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'settings.general_reset',
        entityType: 'store_settings',
        entityId: 'general_settings',
      });
      res.json({
        settings: saved,
        providerStatus: {
          email: getResendProviderStatus(),
          sms: getSmsProviderStatus(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/banners', async (_req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const settings = await storage.getStoreSettings();
      res.json({ banners: settings.banners || [] });
    } catch (err) {
      next(err);
    }
  });

  router.post('/banners', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const b = req.body || {};
      const imgCheck = validateSafeMediaUrlServer(b.imageUrl ?? b.image_url, {
        allowDataUri: true,
        allowAssetToken: true,
      });
      if (!imgCheck.ok) {
        res.status(400).json({ error: imgCheck.error });
        return;
      }
      const linkCheck = validateSafeMediaUrlServer(b.linkUrl ?? b.link_url, { allowDataUri: false });
      if (!linkCheck.ok) {
        res.status(400).json({ error: linkCheck.error });
        return;
      }
      const current = await storage.getStoreSettings();
      const existing = current.banners || [];
      const created = normalizeStoreBannerItemServer(
        {
          ...b,
          imageUrl: imgCheck.value,
          linkUrl: linkCheck.value || '/catalog',
          id: b.id || `banner-${Date.now().toString(36)}`,
        },
        existing.length
      );
      if (!created) {
        res.status(400).json({ error: 'عنوان بنر الزامی است و باید حداقل ۲ کاراکتر باشد.' });
        return;
      }
      const nextBanners = [...existing.filter((x) => x.id !== created.id), created].sort(
        (a, b) => a.sortOrder - b.sortOrder
      );
      const saved = await storage.saveStoreSettings({ banners: nextBanners });
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'settings.banner_create',
        entityType: 'store_banner',
        entityId: created.id,
        details: sanitizeAuditDetails({ placement: created.placement, title: created.title }),
      });
      res.status(201).json({ banner: created, banners: saved.banners || [] });
    } catch (err) {
      next(err);
    }
  });

  const updateStoreBannerHandler = async (
    req: AdminAuthenticatedRequest,
    res: Response,
    next: express.NextFunction
  ) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const current = await storage.getStoreSettings();
      const existing = current.banners || [];
      const idx = existing.findIndex((x) => x.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'بنر مورد نظر یافت نشد.' });
        return;
      }
      const b = req.body || {};
      if (b.imageUrl !== undefined || b.image_url !== undefined) {
        const imgCheck = validateSafeMediaUrlServer(b.imageUrl ?? b.image_url, {
          allowDataUri: true,
          allowAssetToken: true,
        });
        if (!imgCheck.ok) {
          res.status(400).json({ error: imgCheck.error });
          return;
        }
        b.imageUrl = imgCheck.value;
      }
      if (b.linkUrl !== undefined || b.link_url !== undefined) {
        const linkCheck = validateSafeMediaUrlServer(b.linkUrl ?? b.link_url, { allowDataUri: false });
        if (!linkCheck.ok) {
          res.status(400).json({ error: linkCheck.error });
          return;
        }
        b.linkUrl = linkCheck.value || '/catalog';
      }
      const prev = existing[idx];
      const updated = normalizeStoreBannerItemServer({ ...prev, ...b, id: prev.id }, idx, prev.id);
      if (!updated) {
        res.status(400).json({ error: 'اطلاعات بنر نامعتبر است.' });
        return;
      }
      const nextBanners = existing.map((x, i) => (i === idx ? updated : x)).sort((a, c) => a.sortOrder - c.sortOrder);
      const saved = await storage.saveStoreSettings({ banners: nextBanners });
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'settings.banner_update',
        entityType: 'store_banner',
        entityId: updated.id,
        details: sanitizeAuditDetails({ placement: updated.placement, isActive: updated.isActive }),
      });
      res.json({ banner: updated, banners: saved.banners || [] });
    } catch (err) {
      next(err);
    }
  };
  router.patch('/banners/:id', updateStoreBannerHandler);
  router.put('/banners/:id', updateStoreBannerHandler);

  router.delete('/banners/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const current = await storage.getStoreSettings();
      const existing = current.banners || [];
      if (!existing.some((x) => x.id === targetId)) {
        res.status(404).json({ error: 'بنر مورد نظر یافت نشد.' });
        return;
      }
      const nextBanners = existing.filter((x) => x.id !== targetId);
      const saved = await storage.saveStoreSettings({ banners: nextBanners });
      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: 'settings.banner_delete',
        entityType: 'store_banner',
        entityId: targetId,
      });
      res.json({ ok: true, id: targetId, banners: saved.banners || [] });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================================
  // Support Tickets Management + Status & Reply Email Dispatch
  // ============================================================================
  const VALID_TICKET_STATUSES = new Set<SupportTicketDTO['status']>(['open', 'in_progress', 'resolved']);

  const mapTicketToAdminRow = (t: SupportTicketDTO) => ({
    id: t.id || t.ticketCode,
    ticket_code: t.ticketCode,
    user_id: t.userId ?? null,
    full_name: t.fullName,
    phone: t.phone,
    email: t.email ?? null,
    department: t.department,
    order_code: t.orderCode || null,
    message: t.message,
    status: t.status,
    priority: t.priority ?? 'normal',
    assigned_to: t.assignedTo ?? null,
    internal_note: t.internalNote ?? null,
    sla_due_at: t.slaDueAt ?? null,
    admin_reply: t.adminReply ?? null,
    created_at: t.createdAt,
    updated_at: t.updatedAt ?? t.createdAt,
  });

  router.get('/tickets', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const page = Math.max(1, Number(req.query.page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 12));

      const result = await storage.listSupportTickets({ search, status, page, pageSize });
      res.json({
        items: result.tickets.map(mapTicketToAdminRow),
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/tickets/:id', async (req: AdminAuthenticatedRequest, res: Response, next) => {
    try {
      const id = String(req.params.id || '').trim();
      const ticket = await storage.findSupportTicketByIdOrCode(id);
      if (!ticket) {
        res.status(404).json({ error: 'تیکت پشتیبانی یافت نشد.' });
        return;
      }
      res.json({ ticket: mapTicketToAdminRow(ticket) });
    } catch (err) {
      next(err);
    }
  });

  const handleAdminTicketUpdate = async (
    req: AdminAuthenticatedRequest,
    res: Response,
    next: express.NextFunction
  ) => {
    try {
      const id = String(req.params.id || '').trim();
      const existing = await storage.findSupportTicketByIdOrCode(id);
      if (!existing) {
        res.status(404).json({ error: 'تیکت پشتیبانی یافت نشد.' });
        return;
      }

      const b = req.body || {};
      const patch: Parameters<AuthStorageAdapter['updateSupportTicket']>[1] = {};

      if (b.status !== undefined) {
        const nextStatusRaw = String(b.status || '').trim() as SupportTicketDTO['status'];
        if (!VALID_TICKET_STATUSES.has(nextStatusRaw)) {
          res.status(400).json({ error: 'وضعیت تیکت نامعتبر است (open / in_progress / resolved).' });
          return;
        }
        patch.status = nextStatusRaw;
      }
      if (b.priority !== undefined) {
        patch.priority = String(b.priority || 'normal').trim() || 'normal';
      }
      if (b.assignedTo !== undefined || b.assigned_to !== undefined) {
        const val = b.assignedTo ?? b.assigned_to;
        patch.assignedTo = val ? String(val).trim() : null;
      }
      if (b.internalNote !== undefined || b.internal_note !== undefined) {
        const val = b.internalNote ?? b.internal_note;
        patch.internalNote = val !== null && val !== undefined ? String(val).trim() : null;
      }
      if (b.slaDueAt !== undefined || b.sla_due_at !== undefined) {
        const val = b.slaDueAt ?? b.sla_due_at;
        patch.slaDueAt = val ? String(val).trim() : null;
      }
      const incomingReply =
        b.adminReply !== undefined
          ? b.adminReply
          : b.admin_reply !== undefined
          ? b.admin_reply
          : b.message !== undefined && req.path.endsWith('/reply')
          ? b.message
          : undefined;

      if (incomingReply !== undefined) {
        patch.adminReply = String(incomingReply ?? '').trim();
      }

      if (req.path.endsWith('/reply') && (!patch.adminReply || patch.adminReply.length < 2)) {
        res.status(400).json({ error: 'متن پاسخ کارشناس نمی‌تواند خالی باشد.' });
        return;
      }

      const updated = await storage.updateSupportTicket(id, patch);
      if (!updated) {
        res.status(404).json({ error: 'تیکت پشتیبانی یافت نشد.' });
        return;
      }

      const statusChanged = Boolean(patch.status && patch.status !== existing.status);
      const replyChanged = Boolean(
        patch.adminReply &&
          patch.adminReply.trim().length > 0 &&
          patch.adminReply.trim() !== (existing.adminReply || '').trim()
      );

      let statusChangedEmailDispatched = false;
      let replyEmailDispatched = false;

      if (options?.notifier) {
        if (statusChanged) {
          try {
            const statusRes = await options.notifier.notifyTicketStatusChanged({
              ticket: updated,
              previousStatus: existing.status,
              adminReply: patch.adminReply,
            });
            statusChangedEmailDispatched = statusRes.deliveredChannels.includes('email');
          } catch (err) {
            console.warn('[TicketStatusNotification]', err instanceof Error ? err.message : err);
          }
        }
        if (replyChanged && patch.adminReply) {
          try {
            const replyRes = await options.notifier.notifyTicketReplied({
              ticket: updated,
              adminReply: patch.adminReply,
            });
            replyEmailDispatched = replyRes.deliveredChannels.includes('email');
          } catch (err) {
            console.warn('[TicketReplyNotification]', err instanceof Error ? err.message : err);
          }
        }
      }

      const admin = req.authUser!;
      await storage.createAuditLog({
        adminUserId: admin.id,
        adminEmail: admin.email,
        action: req.path.endsWith('/reply') ? 'ticket.reply' : 'ticket.update',
        entityType: 'support_ticket',
        entityId: updated.id || updated.ticketCode,
        details: sanitizeAuditDetails({
          ticketCode: updated.ticketCode,
          previousStatus: existing.status,
          status: updated.status,
          replyChanged,
        }),
      });

      res.json({
        ticket: mapTicketToAdminRow(updated),
        notifications: {
          statusChangedDispatched: statusChangedEmailDispatched,
          replyDispatched: replyEmailDispatched,
        },
      });
    } catch (err) {
      next(err);
    }
  };

  router.patch('/tickets/:id', handleAdminTicketUpdate);
  router.put('/tickets/:id', handleAdminTicketUpdate);
  router.post('/tickets/:id/reply', handleAdminTicketUpdate);

  return router;
}
