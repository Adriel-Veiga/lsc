export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
    this.code = 'INVALID_REQUEST';
  }
}

const ALLOWED_ROLES = new Set(['user', 'assistant']);

function normalizeContent(value, fieldName, maxLength) {
  if (typeof value !== 'string') {
    throw new ValidationError(`${fieldName} must be a string`);
  }

  const trimmed = value.trim();
  if (!trimmed) {
    throw new ValidationError(`${fieldName} must not be empty`);
  }

  if (trimmed.length > maxLength) {
    throw new ValidationError(`${fieldName} exceeds maximum length`);
  }

  return trimmed;
}

export function validateChatPayload(payload, { maxMessageLength, maxHistoryMessages }) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ValidationError('Request body must be an object');
  }

  const message = normalizeContent(payload.message, 'message', maxMessageLength);
  const rawHistory = payload.history ?? [];

  if (!Array.isArray(rawHistory)) {
    throw new ValidationError('history must be an array');
  }

  if (rawHistory.length > maxHistoryMessages) {
    throw new ValidationError('history exceeds maximum number of messages');
  }

  const history = rawHistory.map((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new ValidationError(`history[${index}] must be an object`);
    }

    if (!ALLOWED_ROLES.has(entry.role)) {
      throw new ValidationError(`history[${index}].role is invalid`);
    }

    const content = normalizeContent(
      entry.content,
      `history[${index}].content`,
      maxMessageLength,
    );

    return { role: entry.role, content };
  });

  history.forEach((entry, index) => {
    const expectedRole = index % 2 === 0 ? 'user' : 'assistant';
    if (entry.role !== expectedRole) {
      throw new ValidationError('history must alternate user and assistant roles');
    }
  });

  if (history.length > 0 && history[history.length - 1].role !== 'assistant') {
    throw new ValidationError('history must end with an assistant message');
  }

  return {
    message,
    history,
    messages: [...history, { role: 'user', content: message }],
  };
}
