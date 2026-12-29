const WHATSAPP_NUMBER = '5522988425377';

export function normalizePhoneDigits(value) {
  return String(value ?? '').replace(/\D/g, '');
}

export function formatPhone(value) {
  const digits = normalizePhoneDigits(value);

  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }

  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  return String(value ?? '').trim();
}

export function validateQuoteFields({ name, phone, service }, allowedServices) {
  const errors = {};
  const normalizedName = String(name ?? '').trim();
  const normalizedPhone = String(phone ?? '').trim();
  const normalizedService = String(service ?? '').trim();
  const phoneDigits = normalizePhoneDigits(normalizedPhone);

  if (normalizedName.length < 2) {
    errors.name = 'Informe seu nome (mínimo de 2 caracteres).';
  } else if (normalizedName.length > 80) {
    errors.name = 'O nome deve ter no máximo 80 caracteres.';
  }

  if (/[^\d\s().+-]/.test(normalizedPhone)) {
    errors.phone = 'Use apenas números e os sinais ( ) - + no telefone.';
  } else if (phoneDigits.length < 10 || phoneDigits.length > 11) {
    errors.phone = 'Informe um telefone com DDD (10 ou 11 dígitos).';
  } else if (!/^[1-9]{2}/.test(phoneDigits)) {
    errors.phone = 'Informe um DDD válido.';
  }

  if (!normalizedService || !allowedServices.includes(normalizedService)) {
    errors.service = 'Selecione o serviço desejado.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values: {
      name: normalizedName,
      phone: normalizedPhone,
      service: normalizedService,
    },
  };
}

export function buildQuoteUrl({ name, phone, service }) {
  const message = `Olá! Meu nome é ${name}, telefone ${formatPhone(phone)}. Gostaria de solicitar um orçamento para: ${service}.`;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function initQuoteForm() {
  const form = document.getElementById('quote-form');
  if (!form) {
    return;
  }

  const nameInput = document.getElementById('q-name');
  const phoneInput = document.getElementById('q-phone');
  const serviceSelect = document.getElementById('q-service');
  const nameError = document.getElementById('name-error');
  const phoneError = document.getElementById('phone-error');
  const serviceError = document.getElementById('service-error');
  const submitButton = document.getElementById('quote-submit');
  const statusMessage = document.getElementById('quote-status');

  if (
    !nameInput ||
    !phoneInput ||
    !serviceSelect ||
    !nameError ||
    !phoneError ||
    !serviceError ||
    !submitButton ||
    !statusMessage
  ) {
    return;
  }

  const fields = [
    { input: nameInput, error: nameError },
    { input: phoneInput, error: phoneError },
    { input: serviceSelect, error: serviceError },
  ];

  let isSubmitting = false;

  function clearFieldError(field) {
    field.input.removeAttribute('aria-invalid');
    field.error.textContent = '';
  }

  function clearAllErrors() {
    fields.forEach(clearFieldError);
    statusMessage.hidden = true;
    statusMessage.textContent = '';
  }

  fields.forEach((field) => {
    field.input.addEventListener('input', () => {
      clearFieldError(field);
      statusMessage.hidden = true;
    });
    field.input.addEventListener('change', () => {
      clearFieldError(field);
      statusMessage.hidden = true;
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    clearAllErrors();

    const allowedServices = Array.from(serviceSelect.options)
      .map((option) => option.value)
      .filter(Boolean);

    const validation = validateQuoteFields(
      {
        name: nameInput.value,
        phone: phoneInput.value,
        service: serviceSelect.value,
      },
      allowedServices,
    );

    if (!validation.valid) {
      const errorMap = {
        name: nameError,
        phone: phoneError,
        service: serviceError,
      };
      const fieldMap = {
        name: nameInput,
        phone: phoneInput,
        service: serviceSelect,
      };
      let firstInvalidField = null;

      for (const fieldName of ['name', 'phone', 'service']) {
        if (validation.errors[fieldName]) {
          errorMap[fieldName].textContent = validation.errors[fieldName];
          fieldMap[fieldName].setAttribute('aria-invalid', 'true');
          if (!firstInvalidField) {
            firstInvalidField = fieldMap[fieldName];
          }
        }
      }

      firstInvalidField?.focus();
      return;
    }

    isSubmitting = true;
    submitButton.disabled = true;

    const url = buildQuoteUrl(validation.values);
    const openedWindow = window.open(url, '_blank');

    if (openedWindow) {
      openedWindow.opener = null;
      statusMessage.textContent =
        'Tudo certo! O WhatsApp foi aberto em uma nova aba. Se ele não aparecer, verifique o bloqueador de pop-ups e tente novamente.';
      statusMessage.hidden = false;
    } else {
      statusMessage.textContent =
        'Não foi possível abrir uma nova aba. Você será direcionado ao WhatsApp nesta mesma aba.';
      statusMessage.hidden = false;
      window.location.href = url;
    }

    window.setTimeout(() => {
      isSubmitting = false;
      submitButton.disabled = false;
    }, 1000);
  });
}
