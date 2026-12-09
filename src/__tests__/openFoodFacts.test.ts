import { describe, expect, it } from 'vitest';
import { parseOpenFoodFactsProduct } from '../services/openFoodFacts';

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
