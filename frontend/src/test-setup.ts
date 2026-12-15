// Polyfills de jsdom para Spartan UI / Angular CDK / Sonner.
class ResizeObserverStub implements ResizeObserver {
  observe(): void {
    // No-op en pruebas.
  }

  unobserve(): void {
    // No-op en pruebas.
  }

  disconnect(): void {
    // No-op en pruebas.
  }
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = ResizeObserverStub;
}

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  });
}
