import { describe, expect, it } from 'vitest';
import {
  parseOpenFoodFactsProduct,
  parseOpenFoodFactsSearchHits,
} from '../services/openFoodFacts';

describe('parseOpenFoodFactsProduct', () => {
  it('parses a valid Turkish product with serving size', () => {
    const raw = {
      status: 1,
      product: {
        product_name_tr: 'Çikolatalı Gofret',
        brands: 'Ülker, Yıldız Holding',
        serving_size: '36 g',
        serving_quantity: 36,
        image_front_small_url: 'https://images.openfoodfacts.org/test.jpg',
        nutriments: {
          'energy-kcal_100g': 520,
          proteins_100g: 6.5,
          carbohydrates_100g: 62,
          fat_100g: 27,
        },
      },
    };
    const product = parseOpenFoodFactsProduct('8690504012345', raw);
    expect(product).not.toBeNull();
    expect(product!.name).toBe('Çikolatalı Gofret');
    expect(product!.brand).toBe('Ülker');
    expect(product!.servingGrams).toBe(36);
    expect(product!.per100g.calories).toBe(520);
    expect(product!.per100g.proteinG).toBe(6.5);
  });

  it('converts kJ to kcal when energy-kcal_100g is absent', () => {
    const raw = {
      status: 1,
      product: {
        product_name: 'Süt',
        nutriments: {
          energy_100g: 418.4,
          proteins_100g: 3.3,
          carbohydrates_100g: 4.8,
          fat_100g: 3.5,
        },
      },
    };
    const product = parseOpenFoodFactsProduct('8690000000001', raw);
    expect(product).not.toBeNull();
    expect(product!.per100g.calories).toBe(100);
  });

  it('returns null when product is not found or has no name', () => {
    expect(parseOpenFoodFactsProduct('8690000000001', { status: 0 })).toBeNull();
    expect(
      parseOpenFoodFactsProduct('8690000000001', { status: 1, product: { product_name: '' } })
    ).toBeNull();
  });

  it('clamps negative or absurd nutriment values safely', () => {
    const raw = {
      status: 1,
      product: {
        product_name: 'Test Ürün',
        nutriments: {
          'energy-kcal_100g': -50,
          proteins_100g: 999,
          carbohydrates_100g: 'bad',
          fat_100g: 12.34,
        },
      },
    };
    const product = parseOpenFoodFactsProduct('8690000000002', raw);
    expect(product!.per100g.calories).toBe(0);
    expect(product!.per100g.proteinG).toBe(100);
    expect(product!.per100g.carbsG).toBe(0);
    expect(product!.per100g.fatG).toBe(12.3);
  });
});

describe('parseOpenFoodFactsSearchHits', () => {
  it('parses Turkish hit with xx: brand prefix and scales serving_quantity', () => {
    const raw = {
      hits: [
        {
          code: '8690504012345',
          product_name: 'Çikolatalı Gofret',
          brands: ['xx:Ülker'],
          serving_quantity: 36,
          nutriments: {
            'energy-kcal_100g': 500,
            proteins_100g: 10,
            carbohydrates_100g: 60,
            fat_100g: 25,
          },
        },
      ],
    };
    const items = parseOpenFoodFactsSearchHits(raw, 'tr');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 'off-8690504012345',
      name: 'Çikolatalı Gofret (Ülker)',
      portionLabel: '1 porsiyon (36g)',
      calories: 180,
      proteinG: 3.6,
      carbsG: 21.6,
      fatG: 9,
      category: 'Open Food Facts',
    });
  });

  it('defaults to 100g when serving_quantity is missing and converts energy-kj_100g', () => {
    const raw = {
      hits: [
        {
          code: '8690767160189',
          product_name: 'Ayran',
          brands: ['xx:Sütaş'],
          nutriments: {
            'energy-kj_100g': 418.4,
            proteins_100g: 2,
            carbohydrates_100g: 2,
            fat_100g: 1.8,
          },
        },
      ],
    };
    const items = parseOpenFoodFactsSearchHits(raw, 'en');
    expect(items).toHaveLength(1);
    expect(items[0].portionLabel).toBe('100g');
    expect(items[0].calories).toBe(100);
    expect(items[0].name).toBe('Ayran (Sütaş)');
  });

  it('filters out hits without name or with all-zero nutriments and deduplicates', () => {
    const raw = {
      hits: [
        { code: '1', product_name: '', nutriments: { 'energy-kcal_100g': 100 } },
        { code: '2', product_name: 'Su', nutriments: { 'energy-kcal_100g': 0, proteins_100g: 0 } },
        {
          code: '3',
          product_name: 'Tavuk Göğsü',
          brands: ['xx:Banvit'],
          nutriments: { 'energy-kcal_100g': 105, proteins_100g: 22, carbohydrates_100g: 0, fat_100g: 1.5 },
        },
        {
          code: '4',
          product_name: 'Tavuk Göğsü',
          brands: ['xx:Banvit'],
          nutriments: { 'energy-kcal_100g': 105, proteins_100g: 22, carbohydrates_100g: 0, fat_100g: 1.5 },
        },
      ],
    };
    const items = parseOpenFoodFactsSearchHits(raw, 'tr');
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('off-3');
  });
});
