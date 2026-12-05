import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatDigits,
  formatPersianDate,
  formatToman,
  toEnglishDigits,
  toPersianDigits,
} from './storeLogic';
import {
  getActiveNumeralMode,
  normalizeNumeralMode,
  normalizeThemePreference,
  resolveTheme,
  setActiveNumeralMode,
} from './uiPreferences';

test('theme preference normalization and resolution handle light, dark, and system modes', () => {
  assert.equal(normalizeThemePreference('dark'), 'dark');
  assert.equal(normalizeThemePreference('light'), 'light');
  assert.equal(normalizeThemePreference('system'), 'system');
  assert.equal(normalizeThemePreference('unknown'), 'light');

  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
});

test('numeral mode switches display formatting between Persian and English digits', () => {
  assert.equal(normalizeNumeralMode('en'), 'en');
  assert.equal(normalizeNumeralMode('fa'), 'fa');
  assert.equal(normalizeNumeralMode(null), 'fa');

  setActiveNumeralMode('en');
  assert.equal(getActiveNumeralMode(), 'en');
  assert.equal(formatDigits('1404/09/15'), '1404/09/15');
  assert.equal(formatToman(94_200_000), '94,200,000');

  setActiveNumeralMode('fa');
  assert.equal(getActiveNumeralMode(), 'fa');
  assert.equal(formatDigits('1404/09/15'), '۱۴۰۴/۰۹/۱۵');
  assert.equal(formatToman(94_200_000), '۹۴٬۲۰۰٬۰۰۰');

  // Direct conversion helpers remain deterministic regardless of active display mode
  setActiveNumeralMode('en');
  assert.equal(toPersianDigits('256'), '۲۵۶');
  assert.equal(toEnglishDigits('۲۵۶'), '256');
  setActiveNumeralMode('fa');
});

test('formatPersianDate outputs Jalali Persian calendar dates in both numeral modes', () => {
  const iso = '2026-03-21T10:00:00.000Z';
  const faDate = formatPersianDate(iso, 'fa');
  const enDate = formatPersianDate(iso, 'en');
  assert.ok(faDate.includes('۱۴۰۵') || faDate.includes('۱۴۰۴'));
  assert.ok(/[0-9]/.test(enDate));
  assert.ok(!/[۰-۹]/.test(enDate));
});
