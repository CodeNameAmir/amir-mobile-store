import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatOfferCountdownParts,
  getDailyOfferRemainingSeconds,
  resolveActiveMobileTab,
} from './mobileNav';

test('resolveActiveMobileTab maps storefront routes to bottom nav tabs', () => {
  assert.equal(resolveActiveMobileTab({ page: 'home' }), 'home');
  assert.equal(resolveActiveMobileTab({ page: 'blog' }), 'home');
  assert.equal(resolveActiveMobileTab({ page: 'catalog' }), 'categories');
  assert.equal(resolveActiveMobileTab({ page: 'compare' }), 'categories');
  assert.equal(resolveActiveMobileTab({ page: 'product', slug: 'iphone-16-pro-max' }), 'categories');
  assert.equal(resolveActiveMobileTab({ page: 'cart' }), 'cart');
  assert.equal(resolveActiveMobileTab({ page: 'checkout' }), 'cart');
  assert.equal(resolveActiveMobileTab({ page: 'order-confirmed', code: 'AM-123' }), 'cart');
  assert.equal(resolveActiveMobileTab({ page: 'account' }), 'account');
  assert.equal(resolveActiveMobileTab({ page: 'tracking' }), 'account');
  assert.equal(resolveActiveMobileTab({ page: 'public-profile', username: 'amir' }), 'account');
});

test('getDailyOfferRemainingSeconds stays within (0, 21600]', () => {
  const s1 = getDailyOfferRemainingSeconds(0);
  assert.equal(s1, 21600);
  const s2 = getDailyOfferRemainingSeconds(65_000);
  assert.equal(s2, 21600 - 65);
  const s3 = getDailyOfferRemainingSeconds(-500);
  assert.equal(s3, 21600);
});

test('formatOfferCountdownParts renders 2-digit Persian digits', () => {
  assert.deepEqual(formatOfferCountdownParts(3665), {
    hours: '۰۱',
    minutes: '۰۱',
    seconds: '۰۵',
  });
  assert.deepEqual(formatOfferCountdownParts(0), {
    hours: '۰۰',
    minutes: '۰۰',
    seconds: '۰۰',
  });
});
