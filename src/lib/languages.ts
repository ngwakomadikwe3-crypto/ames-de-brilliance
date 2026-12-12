// The House's languages: one list for the language menu, the whole-app translator and the chat's house voice.
export const LANGUAGES = {
  en: 'English', fr: 'Français', ar: 'العربية', zh: '中文（简体）', es: 'Español', ja: '日本語', pl: 'Polski', af: 'Afrikaans', it: 'Italiano',
  tn: 'Setswana', zu: 'isiZulu', sw: 'Kiswahili', yo: 'Yorùbá', ha: 'Hausa', hi: 'हिन्दी', bn: 'বাংলা',
} as const;
export type LanguageCode = keyof typeof LANGUAGES;
export const isLanguage = (v: unknown): v is LanguageCode => typeof v === 'string' && Object.prototype.hasOwnProperty.call(LANGUAGES, v);
export const RTL: ReadonlySet<string> = new Set(['ar']);
