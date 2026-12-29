const WHATSAPP_BASE_URL = 'https://wa.me/5522988425377';

function normalizePhoneDigits(value) {
  return value.replace(/\D/g, '');
}

export function initQuoteForm() {
  const form = document.getElementById('quote-form');
  const successMessage = document.getElementById('quote-success');
  const errorMessage = document.getElementById('quote-error');
  if (!form || !successMessage || !errorMessage) {
    return;
  }

  const nameInput = document.getElementById('q-name');
  const phoneInput = document.getElementById('q-phone');
  const serviceSelect = document.getElementById('q-service');
  const submitButton = document.getElementById('quote-submit');

  let isSubmitting = false;

  function showError(message, field) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
    successMessage.hidden = true;
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    }
  }

  function clearErrorForField(field) {
    field.removeAttribute('aria-invalid');
    errorMessage.hidden = true;
  }

  [nameInput, phoneInput, serviceSelect].forEach((field) => {
    if (!field) {
      return;
    }
    field.addEventListener('input', () => clearErrorForField(field));
    field.addEventListener('change', () => clearErrorForField(field));
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    if (!nameInput || !phoneInput || !serviceSelect || !submitButton) {
      return;
    }

    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const phoneDigits = normalizePhoneDigits(phone);
    const service = serviceSelect.value.trim();
    const hasValidService = Array.from(serviceSelect.options).some(
      (option) => option.value === service,
    );

    if (name.length < 2) {
      showError('Informe seu nome completo.', nameInput);
      return;
    }

    if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      showError('Informe um telefone com DDD (10 ou 11 dígitos).', phoneInput);
      return;
    }

    if (!hasValidService) {
      showError('Selecione o serviço desejado.', serviceSelect);
      return;
    }

    isSubmitting = true;
    submitButton.disabled = true;
    errorMessage.hidden = true;
    successMessage.hidden = true;

    const text = `Olá! Meu nome é ${name}, telefone ${phone}. Gostaria de solicitar um orçamento para: ${service}.`;
    const url = `${WHATSAPP_BASE_URL}?text=${encodeURIComponent(text)}`;

    const openedWindow = window.open(url, '_blank');
    if (openedWindow) {
      openedWindow.opener = null;
      successMessage.hidden = false;
    } else {
      window.location.href = url;
      return;
    }

    window.setTimeout(() => {
      isSubmitting = false;
      submitButton.disabled = false;
    }, 1000);
  });
}
