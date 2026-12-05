export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type NumeralMode = 'fa' | 'en';

export const THEME_STORAGE_KEY = 'amir_theme_v1';
export const NUMERAL_STORAGE_KEY = 'amir_numeral_mode_v1';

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
    themeMeta.setAttribute('content', resolved === 'dark' ? '#0D1117' : '#1453D6');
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
