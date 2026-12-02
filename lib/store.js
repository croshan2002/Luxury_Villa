export const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Walk progress (0–1) from the scroll, read by the camera every frame.
export const walk = { p: 0, night: 0 }
