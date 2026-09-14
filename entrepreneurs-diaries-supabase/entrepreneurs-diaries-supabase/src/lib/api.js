// Drop-in replacement for the artifact's `store` object, backed by Supabase.
// It keeps public product data (storefront-safe) separate from private data
// (vendor ledger, bank settlement, payments, passcode) so shoppers can never
// read your financials — only a logged-in admin can.

import { supabase } from "./supabase";

const BUCKET = "product-images";

async function kvGet(key) {
  const { data, error } = await supabase.from("kv").select("data").eq("key", key).maybeSingle();
  if (error) throw error;
  return data ? data.data : null;
}
async function kvSet(key, value) {
  const { error } = await supabase.from("kv").upsert({ key, data: value, updated_at: new Date().toISOString() });
  if (error) throw error;
}

// Fields that are safe to expose on the public storefront.
function toPublic(list) {
  return (list || []).map((p) => ({
    id: p.id, name: p.name, subtitle: p.subtitle, description: p.description,
    sku: p.sku, barcode: p.barcode, hsn: p.hsn, mrp: p.mrp, compareAt: p.compareAt, gst: p.gst,
    inventory: p.inventory, sold: p.sold, bestSeller: p.bestSeller, status: p.status,
    sizes: p.sizes, colors: p.colors, rating: p.rating, reviews: p.reviews,
    visible: p.visible, images: p.images, thumb: p.thumb,
  }));
}

export const auth = {
  signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
  signOut: () => supabase.auth.signOut(),
  async getUser() { const { data } = await supabase.auth.getUser(); return data.user; },
  async isAuthed() { const { data } = await supabase.auth.getSession(); return !!data.session; },
  onChange(cb) { return supabase.auth.onAuthStateChange((_e, s) => cb(s?.user || null)); },
};

export const store = {
  // Admin (logged in) gets the full list incl. vendor data; shoppers get public only.
  async getCatalog() {
    const authed = await auth.isAuthed();
    return (await kvGet(authed ? "priv:catalog" : "pub:catalog")) || [];
  },
  async getPublicCatalog() { return (await kvGet("pub:catalog")) || []; },
  async setCatalog(list) {
    await kvSet("priv:catalog", list);        // full data, admin-only
    await kvSet("pub:catalog", toPublic(list)); // sanitized, public
    return true;
  },
  async getSettings() {
    const authed = await auth.isAuthed();
    const pub = (await kvGet("pub:settings")) || {};
    const priv = authed ? (await kvGet("priv:settings")) || {} : {};
    return { ...pub, ...priv };
  },
  async setSettings(s) {
    const { passcode, ...pub } = s;           // passcode is the only private setting
    await kvSet("pub:settings", pub);
    await kvSet("priv:settings", { passcode });
  },
  async loadImages(product) {
    return (product.images || []).map((m) => {
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(product.id + "/" + m.id);
      return { id: m.id, name: m.name, type: m.type, dataUrl: data.publicUrl };
    });
  },
  async saveImages(pid, images) {
    // clear existing files for this product
    try {
      const { data: ex } = await supabase.storage.from(BUCKET).list(pid);
      if (ex && ex.length) await supabase.storage.from(BUCKET).remove(ex.map((f) => pid + "/" + f.name));
    } catch (e) { console.error(e); }
    const meta = [], tooLarge = [];
    for (const im of images) {
      try {
        const blob = await (await fetch(im.dataUrl)).blob(); // works for data: URLs and http URLs
        const { error } = await supabase.storage.from(BUCKET)
          .upload(pid + "/" + im.id, blob, { upsert: true, contentType: im.type || "image/jpeg" });
        if (error) throw error;
        meta.push({ id: im.id, name: im.name, type: im.type });
      } catch (e) { console.error(e); tooLarge.push(im.name || "image"); }
    }
    return { meta, tooLarge };
  },
  async deleteAllImages(pid) {
    try {
      const { data: ex } = await supabase.storage.from(BUCKET).list(pid);
      if (ex && ex.length) await supabase.storage.from(BUCKET).remove(ex.map((f) => pid + "/" + f.name));
    } catch (e) { console.error(e); }
  },
};
