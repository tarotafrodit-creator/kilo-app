import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, RotateCcw, ScanBarcode, Search } from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { DailyLogEntry, Language } from '../types';
import { BarcodeProduct, fetchProductByBarcode } from '../services/openFoodFacts';

interface BarcodeModalContentProps {
  language: Language;
  selectedDate: string;
  onAddEntry: (entry: DailyLogEntry) => void;
  onClose: () => void;
  onSwitchToPhoto: () => void;
}

const READER_ID = 'kilo-barcode-reader';

export const BarcodeModalContent: React.FC<BarcodeModalContentProps> = ({
  language,
  selectedDate,
  onAddEntry,
  onClose,
  onSwitchToPhoto,
}) => {
  const isTr = language === 'tr';

  const [manualCode, setManualCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [notFoundCode, setNotFoundCode] = useState('');
  const [product, setProduct] = useState<BarcodeProduct | null>(null);
  const [gramsInput, setGramsInput] = useState('100');
  const [scanSession, setScanSession] = useState(0);

  const grams = Math.min(2000, Math.max(0, Math.round(Number(gramsInput) || 0)));
  const setGrams = (val: number) => {
    const clamped = Math.min(2000, Math.max(0, Math.round(val)));
    setGramsInput(String(clamped));
  };

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanningRef = useRef(false);
  const scannedRef = useRef(false);

  const stopScanner = async () => {
    const inst = scannerRef.current;
    if (!inst) return;
    if (scanningRef.current) {
      scanningRef.current = false;
      try {
        await inst.stop();
      } catch {
        // ignore stop errors when already stopped
      }
    }
    try {
      inst.clear();
    } catch {
      // ignore clear errors
    }
    scannerRef.current = null;
  };

  const lookupBarcode = async (rawCode: string) => {
    const cleaned = rawCode.replace(/\D/g, '');
    if (cleaned.length < 8 || cleaned.length > 14) {
      setError(
        isTr
          ? 'Lütfen geçerli bir barkod numarası girin (8–14 rakam).'
          : 'Please enter a valid barcode number (8–14 digits).'
      );
      return;
    }

    await stopScanner();
    setLoading(true);
    setError('');
    setNotFoundCode('');
    setProduct(null);

    try {
      const found = await fetchProductByBarcode(cleaned);
      if (!found) {
        setNotFoundCode(cleaned);
      } else {
        setProduct(found);
        setGrams(found.servingGrams || 100);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isTr
            ? 'Ürün sorgulanamadı.'
            : 'Lookup failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (product || loading || notFoundCode) return;

    let cancelled = false;
    scannedRef.current = false;
    setCameraError('');

    const start = async () => {
      try {
        const html5Qr = new Html5Qrcode(READER_ID, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
          ],
          verbose: false,
        });
        scannerRef.current = html5Qr;

        await html5Qr.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 240, height: 120 },
          },
          (decodedText) => {
            if (cancelled || scannedRef.current) return;
            scannedRef.current = true;
            setManualCode(decodedText);
            void lookupBarcode(decodedText);
          },
          () => {
            // ignore per-frame decode misses
          }
        );

        if (cancelled) {
          await stopScanner();
        } else {
          scanningRef.current = true;
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            isTr
              ? 'Kamera açılamadı. Tarayıcı/uygulama kamera iznini kontrol edin veya barkod numarasını aşağıya yazın.'
              : 'Camera could not start. Check permission or enter the barcode manually below.'
          );
        }
      }
    };

    void start();

    return () => {
      cancelled = true;
      void stopScanner();
    };
  }, [scanSession, product, loading, notFoundCode]);

  const handleRestartScan = () => {
    setProduct(null);
    setNotFoundCode('');
    setError('');
    setManualCode('');
    setScanSession((s) => s + 1);
  };

  const ratio = Math.max(1, Math.min(2000, grams || 0)) / 100;
  const calcCal = product ? Math.round(product.per100g.calories * ratio) : 0;
  const calcP = product ? Math.round(product.per100g.proteinG * ratio) : 0;
  const calcC = product ? Math.round(product.per100g.carbsG * ratio) : 0;
  const calcF = product ? Math.round(product.per100g.fatG * ratio) : 0;

  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
        <Loader2 className="w-9 h-9 animate-spin text-emerald-500" />
        <div className="text-sm font-bold">
          {isTr ? 'Ürün bilgileri aranıyor...' : 'Looking up product...'}
        </div>
        <div className="text-xs text-neutral-400">Open Food Facts</div>
      </div>
    );
  }

  if (notFoundCode) {
    return (
      <div className="space-y-4">
        <div className="rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 p-5 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 mx-auto flex items-center justify-center">
            <ScanBarcode className="w-6 h-6" />
          </div>
          <div className="text-base font-bold">
            {isTr ? 'Ürün Veritabanında Bulunamadı' : 'Product Not Found'}
          </div>
          <div className="text-xs text-neutral-400">
            {isTr ? `Barkod: ${notFoundCode}` : `Barcode: ${notFoundCode}`}
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 pt-1 leading-relaxed">
            {isTr
              ? 'Paketin arkasındaki besin değerleri tablosunun fotoğrafını çekerek yapay zeka ile hemen okutabilirsiniz.'
              : 'Take a photo of the nutrition label on the back so AI can read it automatically.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void stopScanner();
            onSwitchToPhoto();
          }}
          className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm flex items-center justify-center gap-2"
        >
          <Camera className="w-5 h-5" />
          <span>
            {isTr ? 'Etiketin Fotoğrafını Çek (AI ile Oku)' : 'Snap Nutrition Label (AI)'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleRestartScan}
          className="w-full py-3 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-sm font-bold flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{isTr ? 'Tekrar Tara' : 'Scan Again'}</span>
        </button>
      </div>
    );
  }

  if (product) {
    const presets = [50, 100, 150, 200];
    return (
      <div className="space-y-4">
        <div className="rounded-3xl bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 p-4 flex items-center gap-3.5">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-neutral-200 dark:border-neutral-700 bg-white"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-white dark:bg-neutral-800 flex items-center justify-center shrink-0 text-emerald-600">
              <ScanBarcode className="w-7 h-7" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            {product.brand && (
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                {product.brand}
              </div>
            )}
            <div className="font-extrabold text-base truncate">{product.name}</div>
            <div className="text-xs text-neutral-400 mt-0.5">
              100g: {product.per100g.calories} kcal · #{product.barcode}
            </div>
          </div>
        </div>

        {/* Gram / Serving selector */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-500">
              {isTr ? 'Miktar (gram)' : 'Amount (grams)'}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={gramsInput}
                placeholder="100"
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  if (digits === '') {
                    setGramsInput('');
                  } else {
                    setGramsInput(String(Math.min(2000, Number(digits))));
                  }
                }}
                className="w-20 px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-center text-sm font-extrabold"
              />
              <span className="text-xs font-bold text-neutral-400">g</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {product.servingGrams && !presets.includes(product.servingGrams) && (
              <button
                type="button"
                onClick={() => setGrams(product.servingGrams!)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  grams === product.servingGrams
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {isTr ? `1 Porsiyon (${product.servingGrams}g)` : `1 Serving (${product.servingGrams}g)`}
              </button>
            )}
            {presets.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGrams(g)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  grams === g
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
                }`}
              >
                {g}g
              </button>
            ))}
          </div>
        </div>

        {/* Live Macro Preview */}
        <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200/80 dark:border-neutral-800 p-3.5 grid grid-cols-4 gap-2 text-center">
          <div>
            <div className="text-base font-extrabold">{calcCal}</div>
            <div className="text-xs text-neutral-400">kcal</div>
          </div>
          <div>
            <div className="text-base font-extrabold text-rose-500">{calcP}g</div>
            <div className="text-xs text-neutral-400">Protein</div>
          </div>
          <div>
            <div className="text-base font-extrabold text-amber-500">{calcC}g</div>
            <div className="text-xs text-neutral-400">{isTr ? 'Karb' : 'Carbs'}</div>
          </div>
          <div>
            <div className="text-base font-extrabold text-sky-500">{calcF}g</div>
            <div className="text-xs text-neutral-400">{isTr ? 'Yağ' : 'Fat'}</div>
          </div>
        </div>

        <button
          type="button"
          disabled={grams <= 0}
          onClick={() => {
            const fullName = product.brand ? `${product.brand} ${product.name}` : product.name;
            onAddEntry({
              id: `meal-${Date.now()}`,
              date: selectedDate,
              createdAt: Date.now(),
              type: 'meal',
              name: fullName.slice(0, 80),
              portionLabel: `${grams}g`,
              calories: calcCal,
              proteinG: calcP,
              carbsG: calcC,
              fatG: calcF,
              imageDataUrl: product.imageUrl,
              source: 'barcode',
            });
            onClose();
          }}
          className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm disabled:opacity-40"
        >
          {isTr ? 'Öğüne Ekle' : 'Add to Meal'}
        </button>

        <button
          type="button"
          onClick={handleRestartScan}
          className="w-full py-3 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-sm font-bold flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{isTr ? 'Başka Barkod Tara' : 'Scan Another Barcode'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative rounded-3xl overflow-hidden bg-neutral-950 border border-neutral-800 min-h-[220px] flex items-center justify-center">
        <div id={READER_ID} className="w-full" />
        {cameraError && (
          <div className="absolute inset-0 bg-neutral-900/95 p-5 flex flex-col items-center justify-center text-center gap-2">
            <Camera className="w-7 h-7 text-neutral-400" />
            <p className="text-xs text-neutral-300 leading-relaxed">{cameraError}</p>
          </div>
        )}
      </div>

      <p className="text-xs text-neutral-400 text-center">
        {isTr
          ? 'Kamerayı paketin arkasındaki barkoda tutun veya numarayı elle girin'
          : 'Point camera at the barcode or enter the digits manually'}
      </p>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            inputMode="numeric"
            maxLength={14}
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && void lookupBarcode(manualCode)}
            placeholder={isTr ? 'Barkod numarası (ör. 8690...)' : 'Barcode digits...'}
            className="w-full pl-10 pr-3 py-3 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => void lookupBarcode(manualCode)}
          disabled={manualCode.length < 8}
          className="px-4 py-3 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-sm font-bold disabled:opacity-40 shrink-0"
        >
          {isTr ? 'Ara' : 'Lookup'}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          void stopScanner();
          onSwitchToPhoto();
        }}
        className="w-full py-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 text-xs font-bold text-neutral-600 dark:text-neutral-300 flex items-center justify-center gap-2 hover:border-emerald-500 transition"
      >
        <Camera className="w-4 h-4 text-emerald-500" />
        <span>
          {isTr
            ? 'Barkod okunmuyor mu? Etiketin Fotoğrafını Çek (AI)'
            : "Barcode won't scan? Snap Nutrition Label (AI)"}
        </span>
      </button>
    </div>
  );
};
