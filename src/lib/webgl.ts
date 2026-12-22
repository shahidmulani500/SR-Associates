/**
 * Lightweight WebGL availability & device capability detection.
 * Used to fall back gracefully to 2D SVG views and scale 3D quality on weaker devices.
 */

export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export type QualityTier = 'high' | 'medium' | 'low';

export function detectQualityTier(): QualityTier {
  if (typeof window === 'undefined') return 'medium';
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency || 4;
  const isSmallScreen = window.innerWidth < 768;

  if ((mem && mem <= 2) || cores <= 2) return 'low';
  if (isSmallScreen || (mem && mem <= 4) || cores <= 4) return 'medium';
  return 'high';
}
