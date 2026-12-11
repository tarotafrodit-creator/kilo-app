import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import zxingReaderWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

interface NativeBarcodeDetectorResult {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect(source: ImageBitmapSource): Promise<NativeBarcodeDetectorResult[]>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

const NATIVE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'itf'];

let zxingReadyPromise: Promise<unknown> | null = null;
let nativeDetectorPromise: Promise<NativeBarcodeDetector | null> | null = null;

/**
 * Strips non-digit characters and validates typical retail barcode length (8-14 digits).
 */
export function normalizeScannedBarcode(raw: string): string | null {
  const cleaned = raw.replace(/\D/g, '');
  if (cleaned.length < 8 || cleaned.length > 14) {
    return null;
  }
  return cleaned;
}

export interface ScanCropBox {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  outW: number;
  outH: number;
}

/**
 * Computes a high-resolution crop box and scaled output dimensions from video frames.
 * Keeping output up to 1280px avoids the 240px downscaling blur that breaks 1D barcodes.
 */
export function computeScanCrop(
  videoWidth: number,
  videoHeight: number,
  fullFrame: boolean,
  maxDim = 1280
): ScanCropBox {
  const vw = Math.max(1, Math.floor(videoWidth));
  const vh = Math.max(1, Math.floor(videoHeight));

  const sx = fullFrame ? 0 : Math.floor(vw * 0.06);
  const sy = fullFrame ? 0 : Math.floor(vh * 0.24);
  const sw = fullFrame ? vw : Math.max(1, vw - sx * 2);
  const sh = fullFrame ? vh : Math.max(1, vh - sy * 2);

  const longest = Math.max(sw, sh);
  const scale = longest > maxDim ? maxDim / longest : 1;

  return {
    sx,
    sy,
    sw,
    sh,
    outW: Math.max(1, Math.round(sw * scale)),
    outH: Math.max(1, Math.round(sh * scale)),
  };
}

/**
 * Preloads the local ZXing-CPP WASM reader binary so offline/Android WebViews never hit a CDN.
 */
export function ensureZXingReady(): Promise<unknown> {
  if (!zxingReadyPromise) {
    zxingReadyPromise = prepareZXingModule({
      overrides: {
        locateFile: (path: string, prefix: string) =>
          path.endsWith('.wasm') ? zxingReaderWasmUrl : prefix + path,
      },
      fireImmediately: true,
    }).catch((err) => {
      zxingReadyPromise = null;
      throw err;
    });
  }
  return zxingReadyPromise;
}

async function getNativeBarcodeDetector(): Promise<NativeBarcodeDetector | null> {
  if (typeof window === 'undefined') return null;

  if (!nativeDetectorPromise) {
    nativeDetectorPromise = (async () => {
      const Ctor = (window as unknown as { BarcodeDetector?: NativeBarcodeDetectorConstructor })
        .BarcodeDetector;
      if (!Ctor) return null;

      try {
        if (typeof Ctor.getSupportedFormats === 'function') {
          const supported = await Ctor.getSupportedFormats();
          if (!supported.includes('ean_13')) {
            return null;
          }
          const formats = NATIVE_FORMATS.filter((f) => supported.includes(f));
          return new Ctor({ formats: formats.length > 0 ? formats : ['ean_13'] });
        }
        return new Ctor({ formats: NATIVE_FORMATS });
      } catch {
        return null;
      }
    })();
  }

  return nativeDetectorPromise;
}

/**
 * Attempts barcode detection on the current video frame.
 * Prefers native BarcodeDetector when available (Android Chrome/WebView) and falls back to
 * ZXing-CPP WASM (iOS Safari/PWA, and periodic fallback on Android for angled/low-contrast labels).
 */
export async function detectBarcodeFromVideo(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  frameIndex: number
): Promise<string | null> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const nativeDetector = await getNativeBarcodeDetector();
  if (nativeDetector) {
    try {
      const results = await nativeDetector.detect(video);
      for (const item of results) {
        const normalized = normalizeScannedBarcode(item.rawValue ?? '');
        if (normalized) return normalized;
      }
    } catch {
      // Fall through to WASM decoder
    }

    // On Android devices with native BarcodeDetector, also try ZXing-CPP every 3rd frame
    // in case lighting/curvature stalls the platform detector.
    if (frameIndex % 3 !== 2) {
      return null;
    }
  }

  await ensureZXingReady();

  const fullFrame = frameIndex % 3 === 2;
  const crop = computeScanCrop(video.videoWidth, video.videoHeight, fullFrame);

  if (canvas.width !== crop.outW || canvas.height !== crop.outH) {
    canvas.width = crop.outW;
    canvas.height = crop.outH;
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, crop.outW, crop.outH);
  const imageData = ctx.getImageData(0, 0, crop.outW, crop.outH);

  const decoded = await readBarcodes(imageData, {
    formats: ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E', 'Code128', 'ITF'],
    tryHarder: true,
    tryRotate: true,
    tryInvert: true,
    tryDownscale: true,
    maxNumberOfSymbols: 1,
  });

  for (const sym of decoded) {
    const normalized = normalizeScannedBarcode(sym.text ?? '');
    if (normalized) return normalized;
  }

  return null;
}
