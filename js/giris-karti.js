(() => {
  const visual = document.getElementById('cloud-access-visual');
  const motion = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  if (!visual || !motion.matches) return;

  visual.addEventListener('pointermove', event => {
    const bounds = visual.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
    const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
    visual.style.setProperty('--kovan-giris-egim-x', `${-vertical * 8}deg`);
    visual.style.setProperty('--kovan-giris-egim-y', `${horizontal * 10}deg`);
  });
  visual.addEventListener('pointerleave', () => {
    visual.style.removeProperty('--kovan-giris-egim-x');
    visual.style.removeProperty('--kovan-giris-egim-y');
  });
})();
