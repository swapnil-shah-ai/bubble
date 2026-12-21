// ucp.js - the Universal Commerce Protocol checkout, for any store that speaks it (Shop, Shopify stores and others).
// Bubble sends only the item and the pincode, gets the real delivered price (shipping, tax, duty) and the store's own
// "review and pay" page. Name, address and payment are entered on the store's page, never in Bubble.
import { MCP } from "./bubble.js";

const sessions = {};
const client = (url, relay) => sessions[url] || (sessions[url] = (async () => { const m = new MCP({u: url, p: true}, relay); await m.init(); return m; })());
const host = u => { try { return new URL(u).hostname; } catch { return ""; } };
const read = r => { const t = typeof r === "string" ? r : JSON.stringify(r); if (/^ERROR:/.test(t)) throw new Error(t.replace(/^ERROR:\s*/, "").replace(/^\{.*"message":"([^"]+)".*\}$/, "$1")); return JSON.parse(t); };
const money = (n, cur) => (cur === "INR" ? "₹" : cur + " ") + (n / 100).toLocaleString("en-IN", {maximumFractionDigits: 0});

// The item and the store, from a UCP product as the agent returned it
export function target(o) {
  const v = o?.variants?.[0], buy = o?.checkout_url || v?.checkout_url || v?.url || o?.url;
  const shop = host(buy) || host(o?.seller?.url || v?.seller?.url || "");
  return v?.id && shop ? {variant: v.id, shop, seller: o.seller?.name || v.seller?.name || shop, title: o.title || v.title} : null;
}

export async function landed(agentUrl, t, pincode, {relay, intent = ""} = {}) {
  const m = await client(agentUrl, relay);
  const j = read(await m.call("create_checkout", {shop: t.shop, checkout: {
    line_items: [{item: {id: t.variant}, quantity: 1}],
    context: {address_country: "IN", postal_code: pincode, currency: "INR", intent: (intent || `The buyer asked Bubble for ${t.title} and wants the final delivered price to pincode ${pincode} before paying on the store's own page.`).slice(0, 480)},
    fulfillment: {methods: [{type: "shipping", destinations: [{type: "shipping_address", address_country: "IN", postal_code: pincode}]}]}}}));
  const cur = j.currency || "INR", tot = j.totals || [], get = k => tot.find(x => x.type === k)?.amount;
  const opt = (j.fulfillment?.methods?.[0]?.groups || [])[0]?.options?.find(o => o.id === (j.fulfillment.methods[0].groups[0].selected_option_id)) || (j.fulfillment?.methods?.[0]?.groups || [])[0]?.options?.[0];
  const blocking = (j.messages || []).filter(x => x.type === "error" && !/contact_method|first_name|last_name|address|extension_interaction|street|phone/i.test(x.code + x.path)).map(x => x.content);
  const lines = [["Item", get("subtotal")], ["Shipping", get("fulfillment")], ["Tax", get("tax")], ["Import duty", get("duty")], ["Discount", get("discount") && -Math.abs(get("discount"))]]
    .filter(([, a]) => a != null && a !== 0).map(([k, a]) => [k, money(a, cur)]);
  return {lines, total: get("total") != null ? money(get("total"), cur) : null, delivery: opt ? `${opt.title}${opt.description?.plain ? " - " + opt.description.plain.split(".")[0] : ""}` : "", payUrl: j.continue_url, problems: blocking, seller: t.seller, noShip: !opt && !get("fulfillment")};
}

export const validPin = p => /^[1-9]\d{5}$/.test(String(p).trim());
