import { Language, SavedFoodItem } from '../types';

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

function cleanBrand(rawBrands: unknown): string {
  let first = '';
  if (Array.isArray(rawBrands)) {
    for (const item of rawBrands) {
      const s = String(item || '').trim();
      if (s) {
        first = s;
        break;
      }
    }
  } else if (typeof rawBrands === 'string') {
    first = rawBrands.split(',')[0].trim();
  }
  return first.replace(/^[a-z]{2}:/i, '').trim().slice(0, 40);
}

export function parseOpenFoodFactsSearchHits(
  raw: unknown,
  lang: Language = 'tr'
): SavedFoodItem[] {
  if (!raw || typeof raw !== 'object') return [];
  const hits = (raw as { hits?: unknown }).hits;
  if (!Array.isArray(hits)) return [];

  const results: SavedFoodItem[] = [];
  const seen = new Set<string>();

  for (let idx = 0; idx < hits.length; idx++) {
    if (results.length >= 15) break;
    const rawHit = hits[idx];
    if (!rawHit || typeof rawHit !== 'object') continue;
    const hit = rawHit as Record<string, unknown>;

    const name = String(hit.product_name || '').trim();
    if (!name) continue;

    const nut =
      hit.nutriments && typeof hit.nutriments === 'object'
        ? (hit.nutriments as Record<string, unknown>)
        : {};

    let kcal100 = cleanNum(nut['energy-kcal_100g'], 1000);
    if (kcal100 === 0) {
      const kj = Number(nut['energy-kj_100g'] ?? nut['energy_100g']);
      if (Number.isFinite(kj) && kj > 0) {
        kcal100 = cleanNum(kj / 4.184, 1000);
      }
    }

    const protein100 = cleanNum(nut['proteins_100g'], 100);
    const carbs100 = cleanNum(nut['carbohydrates_100g'], 100);
    const fat100 = cleanNum(nut['fat_100g'], 100);

    if (kcal100 === 0 && protein100 === 0 && carbs100 === 0 && fat100 === 0) {
      continue;
    }

    const rawQty = Number(hit.serving_quantity);
    let grams = 100;
    let portionLabel = '100g';
    if (Number.isFinite(rawQty) && rawQty >= 5 && rawQty <= 2000) {
      grams = Math.round(rawQty);
      portionLabel = lang === 'tr' ? `1 porsiyon (${grams}g)` : `1 serving (${grams}g)`;
    }

    const factor = grams / 100;
    const calories = Math.round(kcal100 * factor);
    const proteinG = Math.round(protein100 * factor * 10) / 10;
    const carbsG = Math.round(carbs100 * factor * 10) / 10;
    const fatG = Math.round(fat100 * factor * 10) / 10;

    const brand = cleanBrand(hit.brands);
    const displayName =
      brand && !name.toLowerCase().includes(brand.toLowerCase())
        ? `${name} (${brand})`.slice(0, 80)
        : name.slice(0, 80);

    const dedupeKey = `${displayName.toLowerCase()}|${calories}|${portionLabel}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    results.push({
      id: `off-${String(hit.code || idx)}`,
      name: displayName,
      portionLabel,
      calories,
      proteinG,
      carbsG,
      fatG,
      category: 'Open Food Facts',
    });
  }

  return results;
}

const searchCache = new Map<string, SavedFoodItem[]>();

export async function searchOpenFoodFacts(
  query: string,
  lang: Language = 'tr',
  externalSignal?: AbortSignal
): Promise<SavedFoodItem[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const cacheKey = `${lang}:${q.toLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  const ctrl = new AbortController();
  const onExternalAbort = () => ctrl.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      const abortErr = new Error('Aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), 10_000);

  const runQuery = async (useLang: boolean): Promise<SavedFoodItem[]> => {
    const langParam = useLang ? `&langs=${lang}` : '';
    const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=25&fields=code,product_name,brands,serving_size,serving_quantity,nutriments${langParam}`;
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) {
      throw new Error(
        lang === 'tr'
          ? 'Online yiyecek veritabanına ulaşılamadı.'
          : 'Could not reach online food database.'
      );
    }
    const json = (await res.json()) as unknown;
    return parseOpenFoodFactsSearchHits(json, lang);
  };

  try {
    let items = await runQuery(true);
    if (lang === 'tr' && items.length === 0 && !ctrl.signal.aborted) {
      items = await runQuery(false);
    }

    if (searchCache.size >= 50) {
      const oldestKey = searchCache.keys().next().value;
      if (oldestKey !== undefined) searchCache.delete(oldestKey);
    }
    searchCache.set(cacheKey, items);
    return items;
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      if (externalSignal?.aborted) {
        throw err;
      }
      throw new Error(
        lang === 'tr'
          ? 'Arama zaman aşımına uğradı, tekrar deneyin.'
          : 'Search timed out, please try again.'
      );
    }
    if (err instanceof Error) throw err;
    throw new Error(
      lang === 'tr' ? 'Online arama yapılamadı.' : 'Online search failed.'
    );
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}
