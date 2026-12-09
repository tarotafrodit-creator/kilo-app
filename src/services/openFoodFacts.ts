export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand?: string;
  imageUrl?: string;
  servingSizeLabel?: string;
  servingGrams?: number;
  per100g: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
}

const cleanNum = (v: unknown, max: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(Math.max(0, Math.round(n * 10) / 10), max) : 0;
};

export function parseOpenFoodFactsProduct(
  barcode: string,
  raw: unknown
): BarcodeProduct | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.status !== 1 || !r.product || typeof r.product !== 'object') return null;

  const p = r.product as Record<string, unknown>;
  const nameRaw = String(p.product_name_tr || p.product_name || p.brands || '').trim();
  if (!nameRaw) return null;

  const brandRaw = String(p.brands || '')
    .split(',')[0]
    .trim()
    .slice(0, 40);

  const nut =
    p.nutriments && typeof p.nutriments === 'object'
      ? (p.nutriments as Record<string, unknown>)
      : {};

  let calories = cleanNum(nut['energy-kcal_100g'], 1000);
  if (calories === 0 && Number.isFinite(Number(nut['energy_100g']))) {
    const kj = Number(nut['energy_100g']);
    if (kj > 0) calories = cleanNum(kj / 4.184, 1000);
  }

  const proteinG = cleanNum(nut['proteins_100g'], 100);
  const carbsG = cleanNum(nut['carbohydrates_100g'], 100);
  const fatG = cleanNum(nut['fat_100g'], 100);

  const rawServingQty = Number(p.serving_quantity);
  const servingGrams =
    Number.isFinite(rawServingQty) && rawServingQty >= 5 && rawServingQty <= 2000
      ? Math.round(rawServingQty)
      : undefined;

  const servingSizeLabel =
    typeof p.serving_size === 'string' && p.serving_size.trim()
      ? p.serving_size.trim().slice(0, 40)
      : undefined;

  const imageUrl =
    typeof p.image_front_small_url === 'string' && p.image_front_small_url.startsWith('http')
      ? p.image_front_small_url
      : undefined;

  return {
    barcode,
    name: nameRaw.slice(0, 80),
    brand: brandRaw || undefined,
    imageUrl,
    servingSizeLabel,
    servingGrams,
    per100g: {
      calories: Math.round(calories),
      proteinG,
      carbsG,
      fatG,
    },
  };
}

export async function fetchProductByBarcode(rawCode: string): Promise<BarcodeProduct | null> {
  const code = rawCode.replace(/\D/g, '');
  if (code.length < 8 || code.length > 14) {
    return null;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);

  try {
    const fields = [
      'product_name',
      'product_name_tr',
      'brands',
      'image_front_small_url',
      'serving_size',
      'serving_quantity',
      'nutriments',
    ].join(',');

    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${fields}`,
      { signal: ctrl.signal }
    );

    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error('Ürün veritabanına ulaşılamadı, lütfen tekrar deneyin.');
    }

    const json = (await res.json()) as unknown;
    return parseOpenFoodFactsProduct(code, json);
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw new Error('Bağlantı zaman aşımına uğradı, tekrar deneyin.');
    }
    if (err instanceof Error) throw err;
    throw new Error('Ürün sorgulanamadı.');
  } finally {
    clearTimeout(timer);
  }
}
