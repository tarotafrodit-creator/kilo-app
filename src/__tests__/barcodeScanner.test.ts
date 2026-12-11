import { describe, expect, it } from 'vitest';
import { computeScanCrop, normalizeScannedBarcode } from '../services/barcodeScanner';

describe('normalizeScannedBarcode', () => {
  it('accepts valid EAN-13, EAN-8, and UPC-A barcodes', () => {
    expect(normalizeScannedBarcode('8690504012345')).toBe('8690504012345');
    expect(normalizeScannedBarcode('12345678')).toBe('12345678');
    expect(normalizeScannedBarcode('012345678905')).toBe('012345678905');
  });

  it('strips spaces and hyphens before validating length', () => {
    expect(normalizeScannedBarcode(' 869-0504 012345 ')).toBe('8690504012345');
    expect(normalizeScannedBarcode('00-123456789012')).toBe('00123456789012');
  });

  it('rejects barcodes shorter than 8 digits, longer than 14 digits, or non-numeric', () => {
    expect(normalizeScannedBarcode('1234567')).toBeNull();
    expect(normalizeScannedBarcode('123456789012345')).toBeNull();
    expect(normalizeScannedBarcode('')).toBeNull();
    expect(normalizeScannedBarcode('abc-xyz')).toBeNull();
  });
});

describe('computeScanCrop', () => {
  it('computes a crisp centered horizontal band capped at 1280px for 1080p frames', () => {
    const crop = computeScanCrop(1920, 1080, false);
    expect(crop.sx).toBeGreaterThan(0);
    expect(crop.sy).toBeGreaterThan(0);
    expect(crop.sx + crop.sw).toBeLessThanOrEqual(1920);
    expect(crop.sy + crop.sh).toBeLessThanOrEqual(1080);
    expect(crop.outW).toBe(1280);
    expect(crop.outH).toBeGreaterThan(400);
  });

  it('uses the entire frame when fullFrame is true and preserves aspect ratio', () => {
    const crop = computeScanCrop(1920, 1080, true);
    expect(crop.sx).toBe(0);
    expect(crop.sy).toBe(0);
    expect(crop.sw).toBe(1920);
    expect(crop.sh).toBe(1080);
    expect(crop.outW).toBe(1280);
    expect(crop.outH).toBe(720);
  });

  it('never upscales smaller 640x480 frames', () => {
    const full = computeScanCrop(640, 480, true);
    expect(full.outW).toBe(640);
    expect(full.outH).toBe(480);

    const band = computeScanCrop(640, 480, false);
    expect(band.outW).toBeLessThanOrEqual(640);
    expect(band.outW).toBeGreaterThan(500);
  });
});
