export function initMenu() {
  const burger = document.querySelector('.burger');
  const links = document.querySelector('nav.links');
  if (!burger || !links) {
    return;
  }

  function setOpen(isOpen) {
    links.classList.toggle('open', isOpen);
    burger.setAttribute('aria-expanded', String(isOpen));
    burger.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
  }

  burger.addEventListener('click', () => {
    setOpen(!links.classList.contains('open'));
  });

  links.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      setOpen(false);
    }
  });

  document.addEventListener('click', (event) => {
    if (
      links.classList.contains('open') &&
      !links.contains(event.target) &&
      !burger.contains(event.target)
    ) {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && links.classList.contains('open')) {
      setOpen(false);
      burger.focus();
    }
  });
}
