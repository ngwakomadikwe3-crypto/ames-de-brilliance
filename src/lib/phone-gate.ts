/** The pages a shopper browses: closed to phones below the standard (docs/supported-phones.md). Everything else (account,
 *  orders, quotes, cart, sign-in, legal, staff and jeweller workspaces) opens on any phone. */
const SHOP = ['/designs', '/collections', '/jewellery', '/model', '/makers', '/request'];
export const isShopPath = (path: string) => path === '/' || path === '/app' || SHOP.some(p => path === p || path.startsWith(p + '/'));
