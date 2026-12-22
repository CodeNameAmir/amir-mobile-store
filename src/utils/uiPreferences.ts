export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type NumeralMode = 'fa' | 'en';
export type AccentColor = 'emerald' | 'blue' | 'red' | 'violet' | 'teal' | 'amber';

export const THEME_STORAGE_KEY = 'amir_theme_v1';
export const NUMERAL_STORAGE_KEY = 'amir_numeral_mode_v1';
export const ACCENT_STORAGE_KEY = 'amir_accent_color_v1';

export const ACCENT_OPTIONS: ReadonlyArray<{
  id: AccentColor;
  labelFa: string;
  swatchHex: string;
}> = [
  { id: 'emerald', labelFa: 'سبز زمردی', swatchHex: '#059669' },
  { id: 'blue', labelFa: 'آبی', swatchHex: '#2563EB' },
  { id: 'red', labelFa: 'قرمز مرجانی', swatchHex: '#E11D48' },
  { id: 'violet', labelFa: 'بنفش سلطنتی', swatchHex: '#7C3AED' },
  { id: 'teal', labelFa: 'فیروزه‌ای', swatchHex: '#0D9488' },
  { id: 'amber', labelFa: 'کهربایی', swatchHex: '#D97706' },
];

let activeNumeralMode: NumeralMode = 'fa';

export function getActiveNumeralMode(): NumeralMode {
  return activeNumeralMode;
}

export function setActiveNumeralMode(mode: NumeralMode): void {
  activeNumeralMode = mode === 'en' ? 'en' : 'fa';
}

export function normalizeThemePreference(raw: unknown): ThemePreference {
  if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  return 'light';
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  return systemPrefersDark ? 'dark' : 'light';
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function loadThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'light';
  try {
    return normalizeThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'light';
  }
}

export function saveThemePreference(pref: ThemePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Ignore storage quota errors
  }
}

export function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', resolved === 'dark' ? '#09090B' : '#111114');
  }
}

export function normalizeNumeralMode(raw: unknown): NumeralMode {
  return raw === 'en' ? 'en' : 'fa';
}

export function loadNumeralMode(): NumeralMode {
  if (typeof window === 'undefined') return 'fa';
  try {
    return normalizeNumeralMode(window.localStorage.getItem(NUMERAL_STORAGE_KEY));
  } catch {
    return 'fa';
  }
}

export function saveNumeralMode(mode: NumeralMode): void {
  setActiveNumeralMode(mode);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NUMERAL_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeAccentColor(raw: unknown): AccentColor {
  if (
    raw === 'blue' ||
    raw === 'red' ||
    raw === 'emerald' ||
    raw === 'violet' ||
    raw === 'teal' ||
    raw === 'amber'
  ) {
    return raw;
  }
  return 'emerald';
}

export function loadAccentColor(): AccentColor {
  if (typeof window === 'undefined') return 'emerald';
  try {
    return normalizeAccentColor(window.localStorage.getItem(ACCENT_STORAGE_KEY));
  } catch {
    return 'emerald';
  }
}

export function saveAccentColor(accent: AccentColor): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, accent);
  } catch {
    // Ignore storage quota errors
  }
}

export function applyAccentToDocument(accent: AccentColor): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-accent', normalizeAccentColor(accent));
}
