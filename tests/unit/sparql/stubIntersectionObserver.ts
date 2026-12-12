// @grafana/scenes instantiates an IntersectionObserver when imported; jsdom has none. Import this file first.
(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
