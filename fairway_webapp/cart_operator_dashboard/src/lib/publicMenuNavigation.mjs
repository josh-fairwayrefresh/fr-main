const MENU_SLUG = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

export function restaurantMenuHref(menu) {
  if (menu?.type !== 'cart' || menu.restaurant_menu_slug == null) return null;
  if (typeof menu.restaurant_menu_slug !== 'string' || !MENU_SLUG.test(menu.restaurant_menu_slug)) {
    throw new Error('The Restaurant Menu link could not be verified.');
  }
  return `/cartmenus/${encodeURIComponent(menu.restaurant_menu_slug)}`;
}
