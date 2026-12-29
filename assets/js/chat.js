const WHATSAPP_BASE_URL = 'https://wa.me/5522988425377';
const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_MESSAGES = 10;
const REQUEST_TIMEOUT_MS = 30_000;
const SOLAR_PATTERN =
  /\b(?:solar(?:es)?|energia\s+solar|placa(?:s)?\s+solar(?:es)?|pain(?:el|éis)\s+solar(?:es)?|fotovoltaic[oa]s?)\b/i;

const SOLAR_REPLY_TEXT =
  'Perfeito! Para simularmos o sistema solar ideal (projeto ou instalação), preciso das suas últimas 12 contas de luz (foto ou PDF de cada uma). Com elas, o Leandro consegue dimensionar certinho o número de placas e o retorno do investimento.';

export function initChat() {
  const panel = document.getElementById('chat-panel');
  const messages = document.getElementById('chat-messages');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const sendButton = document.getElementById('chat-send');
  const chipsContainer = document.getElementById('chat-chips');
  const launcher = document.getElementById('chat-launcher');
  const closeButton = panel?.querySelector('.chat-close');

  if (
    !panel ||
    !messages ||
    !form ||
    !input ||
    !sendButton ||
    !chipsContainer ||
    !launcher ||
    !closeButton
  ) {
    return;
  }

  const history = [];
  let isSending = false;

  function scrollToBottom() {
    messages.scrollTop = messages.scrollHeight;
  }

  function setPanelOpen(isOpen, { restoreFocus = false } = {}) {
    panel.classList.toggle('open', isOpen);
    panel.toggleAttribute('inert', !isOpen);
    panel.setAttribute('aria-hidden', String(!isOpen));
    launcher.setAttribute('aria-expanded', String(isOpen));

    if (isOpen) {
      input.focus();
    } else if (restoreFocus) {
      launcher.focus();
    }
  }

  function setSending(sending) {
    isSending = sending;
    sendButton.disabled = sending;
    form.setAttribute('aria-busy', String(sending));
  }

  function addMessage(text, role) {
    const div = document.createElement('div');
    div.className = `msg ${role === 'user' ? 'user' : 'bot'}`;
    div.textContent = text;
    messages.appendChild(div);
    scrollToBottom();
    return div;
  }

  function addTypingIndicator() {
    const div = document.createElement('div');
    div.className = 'msg bot typing';
    for (let index = 0; index < 3; index += 1) {
      div.appendChild(document.createElement('span'));
    }
    messages.appendChild(div);
    scrollToBottom();
    return div;
  }

  function addSolarBillsPrompt() {
    const bubble = document.createElement('div');
    bubble.className = 'msg bot';
    bubble.append(
      'Perfeito! Para simularmos o sistema solar ideal (projeto ou instalação), preciso das suas ',
    );
    const strong = document.createElement('strong');
    strong.textContent = 'últimas 12 contas de luz';
    bubble.append(
      strong,
      ' (foto ou PDF de cada uma). Com elas, o Leandro consegue dimensionar certinho o número de placas e o retorno do investimento.',
    );
    messages.appendChild(bubble);

    const link = document.createElement('a');
    link.className = 'wa-inline';
    link.target = '_blank';
    link.rel = 'noopener';
    link.href = `${WHATSAPP_BASE_URL}?text=${encodeURIComponent(
      'Olá! Quero fazer um projeto/instalação de energia solar. Vou enviar minhas últimas 12 contas de luz para a simulação.',
    )}`;
    link.textContent = '📎 Enviar minhas 12 contas de luz pelo WhatsApp';
    messages.appendChild(link);
    scrollToBottom();
  }

  function recordTurn(userText, assistantText) {
    history.push(
      { role: 'user', content: userText },
      { role: 'assistant', content: assistantText },
    );
    while (history.length > MAX_HISTORY_MESSAGES) {
      history.splice(0, 2);
    }
  }

  async function sendToAi(text) {
    addMessage(text, 'user');
    setSending(true);
    const typingIndicator = addTypingIndicator();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch('./api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history }),
        signal: controller.signal,
      });

      let data = null;
      try {
        data = await response.json();
      } catch (error) {
        data = null;
      }

      if (
        !response.ok ||
        !data ||
        typeof data.reply !== 'string' ||
        !data.reply.trim()
      ) {
        const requestError = new Error(
          typeof data?.error === 'string' && data.error
            ? data.error
            : 'Falha na resposta do assistente',
        );
        requestError.publicMessage =
          typeof data?.error === 'string' ? data.error : '';
        throw requestError;
      }

      typingIndicator.remove();
      const reply = data.reply.trim();
      addMessage(reply, 'bot');
      recordTurn(text, reply);
    } catch (error) {
      typingIndicator.remove();
      if (error?.name === 'AbortError') {
        addMessage(
          'A resposta demorou mais que o esperado. Tente novamente ou fale com a gente pelo WhatsApp.',
          'bot',
        );
      } else {
        addMessage(
          error?.publicMessage ||
            'Não consegui responder agora. Fale com a gente pelo WhatsApp que respondemos rapidinho!',
          'bot',
        );
      }
    } finally {
      window.clearTimeout(timeout);
      setSending(false);
    }
  }

  function processUserMessage(text) {
    if (SOLAR_PATTERN.test(text)) {
      addMessage(text, 'user');
      addSolarBillsPrompt();
      recordTurn(text, SOLAR_REPLY_TEXT);
      return;
    }

    void sendToAi(text);
  }

  launcher.addEventListener('click', () => {
    setPanelOpen(!panel.classList.contains('open'));
  });

  document.querySelectorAll('[data-open-chat]').forEach((button) => {
    button.addEventListener('click', () => {
      setPanelOpen(true);
    });
  });

  closeButton.addEventListener('click', () => {
    setPanelOpen(false, { restoreFocus: true });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && panel.classList.contains('open')) {
      setPanelOpen(false, { restoreFocus: true });
    }
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!isSending) {
        form.requestSubmit();
      }
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (isSending) {
      return;
    }

    const text = input.value.trim();
    if (!text) {
      return;
    }

    if (text.length > MAX_MESSAGE_LENGTH) {
      addMessage(
        `Sua mensagem precisa ter no máximo ${MAX_MESSAGE_LENGTH} caracteres.`,
        'bot',
      );
      return;
    }

    input.value = '';
    processUserMessage(text);
  });

  chipsContainer.addEventListener('click', (event) => {
    const chip = event.target.closest('button.chip');
    if (!chip || isSending) {
      return;
    }

    const text = chip.textContent.trim();
    if (!text) {
      return;
    }

    if (chip.dataset.topic === 'solar') {
      addMessage(text, 'user');
      addSolarBillsPrompt();
      recordTurn(text, SOLAR_REPLY_TEXT);
      return;
    }

    void sendToAi(text);
  });
}
