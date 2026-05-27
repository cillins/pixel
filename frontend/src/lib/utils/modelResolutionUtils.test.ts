import { describe, expect, it } from 'vitest';
import {
  getResolutionDimensions,
  getAspectRatioDimensions,
  getResolutionLevels,
  getAspectRatiosForResolution,
  RESOLUTIONS,
  ASPECT_RATIOS,
} from './modelResolutionUtils';

describe('modelResolutionUtils', () => {
  describe('RESOLUTIONS', () => {
    it('contains expected resolution keys', () => {
      expect(Object.keys(RESOLUTIONS)).toContain('512');
      expect(Object.keys(RESOLUTIONS)).toContain('1K');
      expect(Object.keys(RESOLUTIONS)).toContain('4K');
    });

    it('each resolution has width, height, and label', () => {
      for (const [key, res] of Object.entries(RESOLUTIONS)) {
        expect(res.width).toBeGreaterThan(0);
        expect(res.height).toBeGreaterThan(0);
        expect(res.label).toBeTruthy();
      }
    });
  });

  describe('ASPECT_RATIOS', () => {
    it('contains common aspect ratios', () => {
      const ids = ASPECT_RATIOS.map(ar => ar.id);
      expect(ids).toContain('1:1');
      expect(ids).toContain('16:9');
      expect(ids).toContain('9:16');
    });
  });

  describe('getResolutionDimensions', () => {
    it('returns correct dimensions for known resolution', () => {
      const result = getResolutionDimensions('1080');
      expect(result.width).toBe(1920);
      expect(result.height).toBe(1080);
    });

    it('returns 1K fallback for unknown resolution', () => {
      const result = getResolutionDimensions('unknown');
      expect(result.width).toBe(1024);
      expect(result.height).toBe(1024);
    });

    it('handles all defined resolutions', () => {
      for (const key of Object.keys(RESOLUTIONS)) {
        const result = getResolutionDimensions(key);
        expect(result.width).toBe(RESOLUTIONS[key].width);
        expect(result.height).toBe(RESOLUTIONS[key].height);
      }
    });
  });

  describe('getAspectRatioDimensions', () => {
    it('parses 16:9 correctly', () => {
      const result = getAspectRatioDimensions('16:9');
      expect(result.width).toBe(16);
      expect(result.height).toBe(9);
    });

    it('parses 1:1 correctly', () => {
      const result = getAspectRatioDimensions('1:1');
      expect(result.width).toBe(1);
      expect(result.height).toBe(1);
    });

    it('parses 21:9 ultrawide', () => {
      const result = getAspectRatioDimensions('21:9');
      expect(result.width).toBe(21);
      expect(result.height).toBe(9);
    });
  });

  describe('getResolutionLevels', () => {
    it('returns all resolution keys', () => {
      const levels = getResolutionLevels('any-model');
      expect(levels).toEqual(Object.keys(RESOLUTIONS));
    });
  });

  describe('getAspectRatiosForResolution', () => {
    it('returns all aspect ratio IDs', () => {
      const ratios = getAspectRatiosForResolution('1K');
      expect(ratios).toEqual(ASPECT_RATIOS.map(ar => ar.id));
    });
  });
});
