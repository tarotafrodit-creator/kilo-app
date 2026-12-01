import { SavedFoodItem } from '../types';

export interface ExercisePreset {
  id: string;
  nameTr: string;
  nameEn: string;
  met: number;
  emoji: string;
  intensityTr: string;
  intensityEn: string;
}

export const EXERCISE_PRESETS: ExercisePreset[] = [
  { id: 'walk', nameTr: 'Tempolu Yürüyüş', nameEn: 'Brisk Walking', met: 4.3, emoji: '🚶', intensityTr: 'Orta', intensityEn: 'Moderate' },
  { id: 'run', nameTr: 'Koşu', nameEn: 'Running', met: 9.8, emoji: '🏃', intensityTr: 'Yüksek', intensityEn: 'High' },
  { id: 'cycle', nameTr: 'Bisiklet', nameEn: 'Cycling', met: 7.5, emoji: '🚴', intensityTr: 'Orta-Yüksek', intensityEn: 'Med-High' },
  { id: 'weights', nameTr: 'Ağırlık Antrenmanı', nameEn: 'Weight Training', met: 5.5, emoji: '🏋️', intensityTr: 'Orta', intensityEn: 'Moderate' },
  { id: 'swim', nameTr: 'Yüzme', nameEn: 'Swimming', met: 8.0, emoji: '🏊', intensityTr: 'Yüksek', intensityEn: 'High' },
  { id: 'hiit', nameTr: 'HIIT / Kardiyo', nameEn: 'HIIT Cardio', met: 10.5, emoji: '🔥', intensityTr: 'Çok Yüksek', intensityEn: 'Very High' },
  { id: 'yoga', nameTr: 'Yoga / Pilates', nameEn: 'Yoga / Pilates', met: 3.2, emoji: '🧘', intensityTr: 'Düşük', intensityEn: 'Low' },
  { id: 'football', nameTr: 'Futbol / Basketbol', nameEn: 'Football / Basketball', met: 8.5, emoji: '⚽', intensityTr: 'Yüksek', intensityEn: 'High' },
];

export const FOOD_DATABASE: SavedFoodItem[] = [
  { id: 'db-1', name: 'Haşlanmış Yumurta (2 adet)', portionLabel: '2 adet (100g)', calories: 155, proteinG: 13, carbsG: 1, fatG: 11, category: 'Kahvaltı' },
  { id: 'db-2', name: 'Menemen (2 yumurtalı)', portionLabel: '1 porsiyon (220g)', calories: 260, proteinG: 14, carbsG: 10, fatG: 18, category: 'Kahvaltı' },
  { id: 'db-3', name: 'Yulaf Ezmesi (Sütlü + Muzlu)', portionLabel: '1 kase (250g)', calories: 320, proteinG: 12, carbsG: 52, fatG: 7, category: 'Kahvaltı' },
  { id: 'db-4', name: 'Beyaz Peynir (Tam Yağlı)', portionLabel: '2 dilim (60g)', calories: 165, proteinG: 11, carbsG: 1, fatG: 13, category: 'Kahvaltı' },
  { id: 'db-5', name: 'Tam Buğday Ekmeği', portionLabel: '1 dilim (35g)', calories: 85, proteinG: 3, carbsG: 16, fatG: 1, category: 'Kahvaltı' },
  { id: 'db-6', name: 'Susamlı Simit', portionLabel: '1 adet (100g)', calories: 295, proteinG: 9, carbsG: 54, fatG: 5, category: 'Kahvaltı' },
  { id: 'db-7', name: 'Avokado (Yarım)', portionLabel: '1/2 adet (75g)', calories: 120, proteinG: 2, carbsG: 6, fatG: 11, category: 'Kahvaltı' },
  { id: 'db-8', name: 'Mercimek Çorbası', portionLabel: '1 kase (250ml)', calories: 165, proteinG: 9, carbsG: 24, fatG: 4, category: 'Çorba' },
  { id: 'db-9', name: 'Ezogelin Çorbası', portionLabel: '1 kase (250ml)', calories: 180, proteinG: 8, carbsG: 27, fatG: 4, category: 'Çorba' },
  { id: 'db-10', name: 'Izgara Tavuk Göğsü', portionLabel: '1 porsiyon (150g)', calories: 248, proteinG: 46, carbsG: 0, fatG: 5, category: 'Ana Yemek' },
  { id: 'db-11', name: 'Izgara Köfte (5 adet)', portionLabel: '1 porsiyon (160g)', calories: 385, proteinG: 28, carbsG: 8, fatG: 26, category: 'Ana Yemek' },
  { id: 'db-12', name: 'Izgara Somon', portionLabel: '1 fileto (150g)', calories: 312, proteinG: 34, carbsG: 0, fatG: 19, category: 'Ana Yemek' },
  { id: 'db-13', name: 'Tavuk Sote', portionLabel: '1 porsiyon (200g)', calories: 290, proteinG: 32, carbsG: 9, fatG: 13, category: 'Ana Yemek' },
  { id: 'db-14', name: 'Kuru Fasulye (Etli)', portionLabel: '1 porsiyon (250g)', calories: 340, proteinG: 19, carbsG: 42, fatG: 10, category: 'Ana Yemek' },
  { id: 'db-15', name: 'Pirinç Pilavı (Tereyağlı)', portionLabel: '1 porsiyon (150g)', calories: 255, proteinG: 4, carbsG: 44, fatG: 7, category: 'Yan Ürün' },
  { id: 'db-16', name: 'Bulgur Pilavı', portionLabel: '1 porsiyon (150g)', calories: 195, proteinG: 6, carbsG: 36, fatG: 3, category: 'Yan Ürün' },
  { id: 'db-17', name: 'Lahmacun', portionLabel: '1 adet (130g)', calories: 275, proteinG: 12, carbsG: 36, fatG: 9, category: 'Fast Food' },
  { id: 'db-18', name: 'Tavuk Döner Dürüm', portionLabel: '1 adet (260g)', calories: 520, proteinG: 33, carbsG: 52, fatG: 19, category: 'Fast Food' },
  { id: 'db-19', name: 'Ev Yapımı Yoğurt', portionLabel: '1 kase (200g)', calories: 125, proteinG: 8, carbsG: 10, fatG: 6, category: 'Süt Ürünü' },
  { id: 'db-20', name: 'Süzme Yoğurt (Light)', portionLabel: '1 kase (150g)', calories: 110, proteinG: 15, carbsG: 6, fatG: 3, category: 'Süt Ürünü' },
  { id: 'db-21', name: 'Mevsim Salata (Zeytinyağlı)', portionLabel: '1 kase (200g)', calories: 115, proteinG: 2, carbsG: 8, fatG: 8, category: 'Salata' },
  { id: 'db-22', name: 'Sezar Salata (Tavuklu)', portionLabel: '1 büyük kase (300g)', calories: 390, proteinG: 32, carbsG: 16, fatG: 22, category: 'Salata' },
  { id: 'db-23', name: 'Muz (Orta Boy)', portionLabel: '1 adet (120g)', calories: 105, proteinG: 1, carbsG: 27, fatG: 0, category: 'Meyve' },
  { id: 'db-24', name: 'Elma (Orta Boy)', portionLabel: '1 adet (150g)', calories: 80, proteinG: 0, carbsG: 21, fatG: 0, category: 'Meyve' },
  { id: 'db-25', name: 'Çiğ Badem', portionLabel: '1 avuç (28g)', calories: 164, proteinG: 6, carbsG: 6, fatG: 14, category: 'Atıştırmalık' },
  { id: 'db-26', name: 'Ceviz İçi', portionLabel: '4 tam adet (20g)', calories: 131, proteinG: 3, carbsG: 3, fatG: 13, category: 'Atıştırmalık' },
  { id: 'db-27', name: 'Whey Protein Shake (Su ile)', portionLabel: '1 ölçek (30g)', calories: 120, proteinG: 24, carbsG: 3, fatG: 1, category: 'Takviye' },
  { id: 'db-28', name: 'Sütlü Filtre Kahve / Latte', portionLabel: '1 kupa (250ml)', calories: 110, proteinG: 6, carbsG: 9, fatG: 5, category: 'İçecek' },
  { id: 'db-29', name: 'Türk Kahvesi (Sade)', portionLabel: '1 fincan (70ml)', calories: 5, proteinG: 0, carbsG: 1, fatG: 0, category: 'İçecek' },
  { id: 'db-30', name: 'Ton Balıklı Salata', portionLabel: '1 kase (250g)', calories: 270, proteinG: 30, carbsG: 9, fatG: 12, category: 'Salata' },
];
