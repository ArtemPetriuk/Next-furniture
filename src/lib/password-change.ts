// Спільні правила зміни пароля (сервер і форма в профілі)

/** Скільки хвилин діє код із листа. */
export const PASSWORD_CODE_TTL_MINUTES = 10;

/**
 * Скільки разів можна ввести код. Кожна спроба «старить» код на
 * TTL / MAX_ATTEMPTS, тож після стількох спроб він згорає (без окремої
 * колонки-лічильника в базі).
 */
export const PASSWORD_CODE_MAX_ATTEMPTS = 5;

/** Скільки секунд чекати перед повторною відправкою коду. */
export const PASSWORD_CODE_RESEND_SECONDS = 60;

export const PASSWORD_MIN_LENGTH = 6;
/** bcrypt враховує лише перші 72 байти. */
export const PASSWORD_MAX_LENGTH = 72;

/** Повертає текст помилки або null, якщо пароль підходить. */
export const validateNewPassword = (password: unknown): string | null => {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
    return `Hasło musi mieć co najmniej ${PASSWORD_MIN_LENGTH} znaków`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Hasło może mieć maksymalnie ${PASSWORD_MAX_LENGTH} znaki`;
  }
  return null;
};
