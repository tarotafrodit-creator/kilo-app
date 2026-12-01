# Kilo — Yapay Zeka Destekli Kalori, Makro ve Kilo Takibi

React, TypeScript, Tailwind CSS ve Google Gemini API kullanılarak geliştirilmiş, mobil odaklı Türkçe kalori, makro, su, egzersiz ve kilo takip uygulaması.

## Özellikler
- **Kişisel Plan Sihirbazı:** Cinsiyet, yaş, boy, kilo, hedef kilo, aktivite seviyesi ve haftalık tempoya göre BMR (Mifflin-St Jeor), TDEE, BMI ve günlük makro hedefleri hesaplama.
- **Anasayfa:** 7 günlük takvim şeridi, kalan kalori halkası, Protein/Karbonhidrat/Yağ kartları, su takibi ve günlük öğün/egzersiz akışı.
- **Gemini AI Özellikleri:**
  - **Görselden Analiz:** Yemek fotoğrafından öğün, porsiyon, kalori ve makro tahmini.
  - **Anlatarak Analiz:** Doğal dilde yazılan öğün açıklamasından otomatik kalori/makro hesabı.
  - **Kilo AI Chat:** Kalan kalori ve makrolara göre kişiselleştirilmiş öğün önerisi ve tek tıkla günlük ekleme.
- **Takip (İlerleme):** Kilo trendi grafiği, haftalık kalori grafiği, seri takibi ve BMI göstergesi.
- **Ayarlar:** Aydınlık/Karanlık tema, Türkçe/İngilizce dil desteği, Metrik/Imperial birimler, JSON yedek alma/yükleme.

## Kurulum

1. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
2. `.env.example` dosyasını `.env.local` olarak kopyalayıp kendi Gemini API anahtarınızı ekleyin:
   ```env
   VITE_GEMINI_API_KEY=buraya_kendi_gemini_api_anahtarinizi_yazin
   ```
3. Uygulamayı başlatın:
   ```bash
   npm run dev
   ```
