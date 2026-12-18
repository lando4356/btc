// The owner's Whop product for the paid /model page. These are public IDs, not secrets.
// clientId:  the OAuth app's ID from Whop's developer dashboard (starts with app_). Redirect URL to register there:
//            https://btc.landomando-2020.workers.dev/auth/callback
// productId: the product buyers get (starts with prod_).
// buyUrl:    where the "Get access" button sends people (the product's Whop checkout link).
// While clientId or productId is empty, /model stays open to everyone (sign-in off).
export const WHOP = {
  clientId: "app_gZ6AfVuXBoJjsN", // "Sweaty Hands Sign In" app (Public OAuth client, PKCE)
  productId: "prod_ZPHgZJZuNjxwi", // "Sweaty Hands", $50 / month
  buyUrl: "https://whop.com/beattheclock11/sweaty-hands/",
};
