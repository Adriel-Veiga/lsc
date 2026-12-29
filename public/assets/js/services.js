export function initServiceActions() {
  const serviceSelect = document.getElementById('q-service');
  const quoteSection = document.getElementById('orcamento');
  const actionButtons = document.querySelectorAll('[data-service]');

  if (!serviceSelect || !quoteSection || actionButtons.length === 0) {
    return;
  }

  actionButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const requestedService = button.dataset.service;
      const hasOption = Array.from(serviceSelect.options).some(
        (option) => option.value === requestedService,
      );

      if (!requestedService || !hasOption) {
        return;
      }

      serviceSelect.value = requestedService;
      serviceSelect.dispatchEvent(new Event('change', { bubbles: true }));

      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;

      quoteSection.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
      serviceSelect.focus({ preventScroll: true });
    });
  });
}
