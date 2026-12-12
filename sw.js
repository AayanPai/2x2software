// Section reveals: headings and the Next cards rise and come into focus as they arrive.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const root = document.documentElement;
  root.classList.add('sw-on');
  const once = (els, cls, margin) => {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add(cls); io.unobserve(e.target); }
    }), { rootMargin: margin });
    els.forEach((el) => io.observe(el));
  };
  once(document.querySelectorAll('.bn-sec'), 'in', '0px 0px -20% 0px');
  once(document.querySelectorAll('.bn-sec .bn-head, .bn-pair'), 'in-head', '0px 0px -12% 0px');
})();
