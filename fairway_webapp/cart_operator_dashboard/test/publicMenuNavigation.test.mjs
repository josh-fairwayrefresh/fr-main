import assert from 'node:assert/strict';
import test from 'node:test';
import { restaurantMenuHref } from '../src/lib/publicMenuNavigation.mjs';

test('cart menu navigation uses the registered same-Customer Restaurant Menu slug', () => {
  assert.equal(
    restaurantMenuHref({ type: 'cart', restaurant_menu_slug: 'cust-0002_restaurant_menu' }),
    '/cartmenus/cust-0002_restaurant_menu'
  );
});

test('menu navigation is omitted when no active Restaurant Menu is registered', () => {
  assert.equal(restaurantMenuHref({ type: 'cart' }), null);
  assert.equal(restaurantMenuHref({ type: 'restaurant', restaurant_menu_slug: 'restaurant_menu' }), null);
});

test('malformed public menu slugs fail closed', () => {
  assert.throws(
    () => restaurantMenuHref({ type: 'cart', restaurant_menu_slug: 'https://other.example/menu' }),
    /could not be verified/
  );
});
