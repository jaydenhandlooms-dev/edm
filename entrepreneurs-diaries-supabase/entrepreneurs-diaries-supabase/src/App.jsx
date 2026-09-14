import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Package, Lock, Search, Plus, X, Trash2, Pencil, Store,
  ShieldCheck, Upload, Boxes, TrendingUp, Receipt, Download, LayoutTemplate,
  AlertCircle, CheckCircle2, Wallet, Image as ImageIcon, Settings as Cog,
  ScanLine, Barcode as BarcodeIcon, ShoppingCart, MessageCircle, ArrowUpRight,
  Star, ChevronLeft, ChevronRight, Camera, CircleSlash, Eye, EyeOff, Printer,
  Heart, ShoppingBag, ArrowRight, ArrowDown, Truck, RefreshCw, LayoutDashboard,
  Activity, ChevronDown, Ruler, Minus
} from "lucide-react";
import { store, auth } from "./lib/api";
import Login from "./Login.jsx";

/* ---------------- brand tokens ---------------- */
const C = {
  bg: "#f3f3f1", surface: "#ffffff", ink: "#0f0f0f", ink2: "#33332f",
  muted: "#8a8a84", line: "#e6e5e0",
  brand: "#0f0f0f", brandDeep: "#000000", brandSoft: "#efeeea",
  accent: "#4ade80", accentSoft: "#e8fbee", accentDeep: "#16a34a",
  gold: "#9a6a12", goldSoft: "#fbf3e0",
  success: "#15803d", successSoft: "#e7f5ec",
  danger: "#b91c1c", dangerSoft: "#fbeaea", remain: "#c2410c",
  wa: "#25d366",
};
const mono = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontVariantNumeric: "tabular-nums" };
const sans = { fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" };

const CHANNELS = [
  { id: "amazon", label: "Amazon", color: "#ff9900" },
  { id: "flipkart", label: "Flipkart", color: "#2874f0" },
  { id: "meesho", label: "Meesho", color: "#f43397" },
  { id: "website", label: "Website", color: "#0f0f0f" },
  { id: "whatsapp", label: "WhatsApp", color: "#25d366" },
];

/* ---------------- helpers ---------------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = (v) => (v === "" || v == null || isNaN(Number(v)) ? 0 : Number(v));
const inr = (v) => "₹" + num(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const inrK = (v) => { v = num(v); return v >= 100000 ? "₹" + (v / 100000).toFixed(1) + "L" : v >= 1000 ? "₹" + (v / 1000).toFixed(1) + "K" : "₹" + v; };
const qty = (v) => num(v).toLocaleString("en-IN");
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const remaining = (p) => num(p.inventory) - num(p.sold);
const inStock = (p) => remaining(p) > 0;
const isActive = (p) => (p.status ? p.status === "active" : p.visible !== false);
const totalPaid = (p) => (p.vendor?.payments || []).reduce((s, x) => s + num(x.amount), 0);
const totalDue = (p) => num(p.vendor?.billCreditAmount) - totalPaid(p);
const chan = (p) => ({ amazon: 0, flipkart: 0, meesho: 0, website: 0, whatsapp: 0, ...(p.channelSales || {}) });
const csv = (s) => (s || "").split(",").map((x) => x.trim()).filter(Boolean);

function fileToDataURL(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = (e) => res(e.target.result); r.onerror = rej; r.readAsDataURL(file); }); }
function makeThumb(dataUrl, maxDim = 400, q = 0.7) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => { let { width, height } = img; if (width >= height && width > maxDim) { height = Math.round((height * maxDim) / width); width = maxDim; } else if (height > maxDim) { width = Math.round((width * maxDim) / height); height = maxDim; } const cv = document.createElement("canvas"); cv.width = width; cv.height = height; cv.getContext("2d").drawImage(img, 0, 0, width, height); res(cv.toDataURL("image/jpeg", q)); };
    img.onerror = () => res(null); img.src = dataUrl;
  });
}
function waLink(number, text) { const digits = (number || "").replace(/[^0-9]/g, ""); return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`; }
function orderMsg(p, size, color) { return `Hi! I'd like to order:\n\n*${p.name}*${p.sku ? ` (SKU: ${p.sku})` : ""}${size ? `\nSize: ${size}` : ""}${color ? `\nColor: ${color}` : ""}\nPrice: ${p.mrp ? inr(p.mrp) : "—"}\n\nIs this available?`; }

/* ---------------- Code 39 barcode ---------------- */
const CODE39 = { "0":"nnnwwnwnn","1":"wnnwnnnnw","2":"nnwwnnnnw","3":"wnwwnnnnn","4":"nnnwwnnnw","5":"wnnwwnnnn","6":"nnwwwnnnn","7":"nnnwnnwnw","8":"wnnwnnwnn","9":"nnwwnnwnn","A":"wnnnnwnnw","B":"nnwnnwnnw","C":"wnwnnwnnn","D":"nnnnwwnnw","E":"wnnnwwnnn","F":"nnwnwwnnn","G":"nnnnnwwnw","H":"wnnnnwwnn","I":"nnwnnwwnn","J":"nnnnwwwnn","K":"wnnnnnnww","L":"nnwnnnnww","M":"wnwnnnnwn","N":"nnnnwnnww","O":"wnnnwnnwn","P":"nnwnwnnwn","Q":"nnnnnnwww","R":"wnnnnnwwn","S":"nnwnnnwwn","T":"nnnnwnwwn","U":"wwnnnnnnw","V":"nwwnnnnnw","W":"wwwnnnnnn","X":"nwnnwnnnw","Y":"wwnnwnnnn","Z":"nwwnwnnnn","-":"nwnnnnwnw",".":"wwnnnnwnn"," ":"nwwnnnwnn","$":"nwnwnwnnn","/":"nwnwnnnwn","+":"nwnnnwnwn","%":"nnnwnwnwn","*":"nwnnwnwnn" };
function encode39(data, { narrow = 2, wide = 6, gap = 2 } = {}) {
  const clean = "*" + String(data).toUpperCase().replace(/[^0-9A-Z\-. $\/+%]/g, "") + "*"; let x = 0; const bars = [];
  for (const ch of clean) { const pat = CODE39[ch]; if (!pat) continue; for (let i = 0; i < 9; i++) { const w = pat[i] === "w" ? wide : narrow; if (i % 2 === 0) bars.push({ x, w }); x += w; } x += gap; }
  return { bars, width: x };
}
function BarcodeSVG({ value }) {
  const v = (value || "").toString().trim();
  if (!v) return <div className="text-xs py-4 text-center rounded-lg" style={{ background: C.bg, color: C.muted }}>Set a SKU or barcode value</div>;
  const { bars, width } = encode39(v); const H = 58, pad = 14;
  return (<svg viewBox={`0 0 ${width + pad * 2} ${H + 22}`} style={{ width: "100%", maxWidth: 320, background: "#fff", borderRadius: 8 }}><rect x="0" y="0" width={width + pad * 2} height={H + 22} fill="#fff" />{bars.map((b, i) => <rect key={i} x={b.x + pad} y="6" width={b.w} height={H} fill="#000" />)}<text x={(width + pad * 2) / 2} y={H + 18} textAnchor="middle" fontFamily="monospace" fontSize="13" fill="#000" letterSpacing="1">{v.toUpperCase()}</text></svg>);
}
function downloadBarcodePNG(value) {
  const v = (value || "").toString().trim(); if (!v) return;
  const { bars, width } = encode39(v, { narrow: 3, wide: 9, gap: 3 }); const pad = 24, H = 100;
  const cv = document.createElement("canvas"); cv.width = width + pad * 2; cv.height = H + 40;
  const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = "#000";
  bars.forEach((b) => ctx.fillRect(b.x + pad, 12, b.w, H)); ctx.font = "18px monospace"; ctx.textAlign = "center"; ctx.fillText(v.toUpperCase(), cv.width / 2, H + 32);
  const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = `barcode-${v}.png`; a.click();
}

/* ---------------- Print label (any connected printer, real label sizes) ---------------- */
const LABEL_SIZES = [
  { id: "40x25", label: "40 × 25 mm", sub: "Small barcode label", w: 40, h: 25 },
  { id: "50x25", label: "50 × 25 mm", sub: "Standard barcode label", w: 50, h: 25 },
  { id: "50x30", label: "50 × 30 mm", sub: "Wide barcode label", w: 50, h: 30 },
  { id: "58x40", label: "58 × 40 mm", sub: "Shipping label", w: 58, h: 40 },
  { id: "a4", label: "A4 sheet", sub: "Multiple labels, any printer", w: 210, h: 297 },
];
function PrintLabelModal({ product, onClose }) {
  const [sizeId, setSizeId] = useState("50x25");
  const [copies, setCopies] = useState(1);
  const sz = LABEL_SIZES.find((s) => s.id === sizeId);
  const value = product.barcode || product.sku;
  const n = Math.max(1, Math.min(100, num(copies) || 1));
  const isSheet = sz.id === "a4";
  const doPrint = () => setTimeout(() => window.print(), 60);

  return (
    <Overlay onClose={onClose}>
      <div className="rounded-2xl w-full max-w-md" style={{ background: C.surface }}>
        <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: `1px solid ${C.line}` }}>
          <div className="font-semibold flex items-center gap-2"><Printer size={18} /> Print label</div>
          <button onClick={onClose} className="grid place-items-center rounded-lg" style={{ width: 32, height: 32, background: C.bg }}><X size={18} color={C.ink2} /></button>
        </div>
        <div className="p-5">
          {!value ? (
            <div className="text-sm text-center py-6 rounded-xl" style={{ background: C.bg, color: C.muted }}>Add a SKU or barcode value to this product first.</div>
          ) : (<>
            <Label>Label size</Label>
            <div className="grid grid-cols-2 gap-2 mb-4">
              {LABEL_SIZES.map((s) => (
                <button key={s.id} onClick={() => setSizeId(s.id)} className="text-left rounded-lg px-3 py-2.5" style={sizeId === s.id ? { background: C.ink, color: "#fff" } : { border: `1px solid ${C.line}` }}>
                  <div className="text-sm font-semibold">{s.label}</div>
                  <div className="text-[10.5px]" style={{ color: sizeId === s.id ? "rgba(255,255,255,0.7)" : C.muted }}>{s.sub}</div>
                </button>
              ))}
            </div>
            <Input label={isSheet ? "How many labels on the sheet" : "Copies (labels to print)"} value={copies} onChange={setCopies} type="number" mono />
            <div className="rounded-xl p-4 mt-3 flex justify-center" style={{ background: C.bg }}><BarcodeSVG value={value} /></div>
            <button onClick={doPrint} className="mt-4 w-full py-3 rounded-lg text-white font-semibold flex items-center justify-center gap-2" style={{ background: C.ink }}><Printer size={16} /> Print {n > 1 ? `${n} labels` : "label"}</button>
            <p className="text-[11px] mt-2 text-center" style={{ color: C.muted }}>Opens your browser's print dialog — works with any printer connected to this device (label/thermal printer or a regular printer on A4).</p>
          </>)}
        </div>
      </div>

      {value && (<>
        <style>{`@media print {
          @page { size: ${sz.w}mm ${sz.h}mm; margin: ${isSheet ? "10mm" : "0"}; }
          body * { visibility: hidden; }
          #print-label-area, #print-label-area * { visibility: visible; }
          #print-label-area { display: flex !important; position: fixed; top: 0; left: 0; width: 100%; flex-wrap: wrap; }
        }`}</style>
        <div id="print-label-area" style={{ display: "none" }}>
          {Array.from({ length: n }).map((_, i) => (
            <div key={i} style={{ width: isSheet ? "45mm" : `${sz.w}mm`, height: isSheet ? "28mm" : `${sz.h}mm`, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", padding: "2mm", pageBreakAfter: isSheet ? "auto" : "always" }}>
              <BarcodeSVG value={value} />
            </div>
          ))}
        </div>
      </>)}
    </Overlay>
  );
}

/* ---------------- storage ---------------- */
const IMG_LIMIT = 4900000;
const defaultLanding = {
  announcement: "Order instantly on WhatsApp · Fast dispatch across India",
  heroEyebrow: "Entrepreneur's Diaries",
  heroTitle: "FOR EVERYONE BUT NOT ANYONE",
  heroSubtitle: "",
  heroText: "We hand-pick every product so each order is a stress-free experience. Curated drops, shipped with care.",
  heroCtaText: "Shop now",
  heroImage: null,
  featuredIn: "Vanity Fair, Icon, Elle, GQ, Vogue",
  aboutHeading: "Built for the everyday hustle",
  aboutText: "Entrepreneur's Diaries is a personal care & lifestyle brand building a better experience for you. Every product is hand-picked and shipped with care.",
  categories: [],
  showcase: { eyebrow: "Editor's pick", title: "", price: "", image: null, productId: "" },
};
const defaultSettings = { storeName: "Entrepreneur's Diaries", whatsapp: "", passcode: null, landing: defaultLanding };

// store + auth now come from ./lib/api (Supabase)


const emptyProduct = () => ({
  id: uid(), name: "", subtitle: "", description: "", sku: "", barcode: "", hsn: "",
  mrp: "", compareAt: "", gst: "", inventory: "", sold: "", bankSettlement: "", address: "",
  sizes: "", colors: "", rating: "", reviews: "", bestSeller: false, status: "active",
  images: [], thumb: null, channelSales: { amazon: 0, flipkart: 0, meesho: 0, website: 0, whatsapp: 0 }, saleLog: [],
  vendor: { name: "", billNo: "", logisticProvider: "Safexpress", logisticAmount: "", logisticBill: "", receivedQty: "", billCreditAmount: "", payments: [] },
});

/* ================================================================== */
export default function App() {
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState(defaultSettings);
  const [mode, setMode] = useState("store");
  const [user, setUser] = useState(null);
  const adminUnlocked = !!user;
  const [adminTab, setAdminTab] = useState("dashboard");
  const [gate, setGate] = useState(false);
  const [scan, setScan] = useState(false);
  const [toast, setToast] = useState(null);
  const [pageProduct, setPageProduct] = useState(null);

  const reload = async () => { const [c, st] = await Promise.all([store.getCatalog(), store.getSettings()]); setProducts(c); setSettings((prev) => ({ ...prev, ...st })); };
  useEffect(() => {
    (async () => { setUser(await auth.getUser()); await reload(); setLoading(false); })();
    const { data: sub } = auth.onChange(async (u) => { setUser(u); await reload(); });
    return () => sub?.subscription?.unsubscribe();
  }, []);
  const flash = (msg, kind = "ok") => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2800); };
  const persist = async (list) => { setProducts(list); await store.setCatalog(list); };
  const saveSettings = async (s) => { setSettings(s); await store.setSettings(s); };

  const saveProduct = async (prod, images) => {
    const { meta, tooLarge } = await store.saveImages(prod.id, images);
    const thumb = images[0]?.dataUrl ? await makeThumb(images[0].dataUrl) : null;
    const clean = { ...prod, images: meta, thumb };
    const exists = products.some((p) => p.id === clean.id);
    await persist(exists ? products.map((p) => (p.id === clean.id ? clean : p)) : [clean, ...products]);
    if (tooLarge.length) flash(`${tooLarge.length} image(s) too big to store (max ~3.5MB)`, "warn"); else flash(exists ? "Product updated" : "Product added");
    return true;
  };
  const deleteProduct = async (id) => { await store.deleteAllImages(id); await persist(products.filter((p) => p.id !== id)); flash("Product deleted", "warn"); };
  const recordSale = async (id, channel, q) => { await persist(products.map((p) => { if (p.id !== id) return p; const cs = chan(p); cs[channel] = (cs[channel] || 0) + q; const log = [{ id: uid(), channel, qty: q, date: today() }, ...(p.saleLog || [])].slice(0, 300); return { ...p, sold: num(p.sold) + q, channelSales: cs, saleLog: log }; })); };

  const requestAdmin = () => { if (user) setMode("admin"); else setGate(true); };

  if (loading) return <div style={{ ...sans, background: C.bg }} className="min-h-screen grid place-items-center"><div className="animate-pulse text-sm" style={{ color: C.muted }}>Loading {defaultSettings.storeName}…</div></div>;

  const adminIsIn = mode === "admin" && adminUnlocked;
  const active = products.filter(isActive);

  return (
    <div style={{ ...sans, background: C.bg, color: C.ink }} className="min-h-screen">
      {pageProduct ? (
        <ProductPage product={pageProduct} settings={settings} related={active.filter((p) => p.id !== pageProduct.id).slice(0, 4)} onClose={() => setPageProduct(null)} onOpen={setPageProduct} onAdmin={requestAdmin} />
      ) : !adminIsIn ? (
        <Storefront settings={settings} products={active} allProducts={products} onOpen={setPageProduct} onAdmin={requestAdmin} />
      ) : (
        <Admin settings={settings} products={products} tab={adminTab} setTab={setAdminTab} onExit={() => setMode("store")} onScan={() => setScan(true)} onSave={saveProduct} onDelete={deleteProduct} saveSettings={saveSettings} flash={flash} onSignOut={async () => { await auth.signOut(); setMode("store"); }} />
      )}

      {gate && <Login onClose={() => setGate(false)} onSignedIn={() => { setGate(false); setMode("admin"); }} />}
      {scan && <ScanSell products={products} onRecord={recordSale} onClose={() => setScan(false)} />}
      {toast && <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl text-sm font-medium text-white shadow-lg flex items-center gap-2" style={{ background: toast.kind === "warn" ? C.remain : toast.kind === "err" ? C.danger : C.ink }}><CheckCircle2 size={16} /> {toast.msg}</div>}
    </div>
  );
}

/* ---------------- brand mark (image 4 style "e") ---------------- */
function Mark({ size = 26, color = "#fff" }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: "block" }}>
      <g transform="rotate(-6 50 50)">
        <path d="M50 12 a38 38 0 1 0 34 55" fill="none" stroke={color} strokeWidth="15" strokeLinecap="round" />
        <line x1="18" y1="50" x2="82" y2="50" stroke={color} strokeWidth="15" strokeLinecap="round" />
      </g>
    </svg>
  );
}
function Logo({ size = 34, light }) {
  return <div className="grid place-items-center rounded-2xl" style={{ width: size, height: size, background: light ? "#fff" : C.ink }}><Mark size={size * 0.62} color={light ? C.ink : "#fff"} /></div>;
}

/* ---------------- storefront nav ---------------- */
function Nav({ settings, onAdmin, onSearch, query, scrollShop }) {
  return (
    <header className="sticky top-0 z-30" style={{ background: "rgba(255,255,255,0.9)", backdropFilter: "blur(10px)", borderBottom: `1px solid ${C.line}` }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
        <div className="flex items-center gap-2.5"><Logo /><span className="font-extrabold tracking-tight leading-none" style={{ fontSize: 15 }}>{settings.storeName}</span></div>
        <nav className="hidden md:flex items-center gap-6 ml-8 text-sm font-medium" style={{ color: C.ink2 }}>
          <button onClick={scrollShop} className="hover:opacity-60">Shop</button>
          <a href="#about" className="hover:opacity-60">About</a>
          <a href="#shop" onClick={scrollShop} className="hover:opacity-60">Sale</a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {onSearch && <div className="hidden sm:flex items-center rounded-full px-3" style={{ background: C.bg }}><Search size={15} color={C.muted} /><input value={query} onChange={(e) => onSearch(e.target.value)} placeholder="Search" className="bg-transparent outline-none text-sm px-2 py-1.5 w-28 md:w-40" /></div>}
          {settings.whatsapp && <a href={waLink(settings.whatsapp, "Hi! I'd like to order from " + settings.storeName + ".")} target="_blank" rel="noreferrer" className="grid place-items-center rounded-full" style={{ width: 36, height: 36, background: C.accentSoft, color: C.accentDeep }} title="Contact"><ShoppingBag size={16} /></a>}
          <button onClick={onAdmin} className="grid place-items-center rounded-full" style={{ width: 36, height: 36, background: C.brandSoft, color: C.ink }} title="Admin"><Lock size={16} /></button>
        </div>
      </div>
    </header>
  );
}

/* ================================================================== */
/*  STOREFRONT (public)                                                */
/* ================================================================== */
function Storefront({ settings, products, allProducts, onOpen, onAdmin }) {
  const L = settings.landing || defaultLanding;
  const [query, setQuery] = useState("");
  const shopRef = useRef();
  const scrollShop = () => shopRef.current?.scrollIntoView({ behavior: "smooth" });
  const press = csv(L.featuredIn);
  const sc = L.showcase || {};
  const scProduct = sc.productId ? allProducts.find((p) => p.id === sc.productId) : null;
  const shown = useMemo(() => { const q = query.trim().toLowerCase(); return q ? products.filter((p) => [p.name, p.subtitle].filter(Boolean).some((f) => f.toLowerCase().includes(q))) : products; }, [products, query]);
  const cats = L.categories || [];
  const tiles = cats.slice(0, 2);

  return (
    <div>
      {L.announcement && <div className="text-center text-xs py-2 px-4" style={{ background: C.ink, color: "#fff" }}>{L.announcement}</div>}
      <Nav settings={settings} onAdmin={onAdmin} onSearch={setQuery} query={query} scrollShop={scrollShop} />

      {/* hero bento (PUREMODA style) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6">
        <div className="grid md:grid-cols-2 gap-3">
          <div className="flex flex-col gap-3">
            <div className="rounded-[26px] p-7 sm:p-9 flex flex-col" style={{ background: C.brandSoft, minHeight: 260 }}>
              {L.heroEyebrow && <div className="text-xs font-semibold uppercase tracking-[0.18em] mb-4" style={{ color: C.muted }}>{L.heroEyebrow}</div>}
              <div className="flex items-start gap-4">
                <h1 className="font-extrabold tracking-tight leading-[0.98] uppercase" style={{ fontSize: "clamp(30px,4.4vw,52px)" }}>{L.heroTitle}</h1>
                <ArrowRight size={40} className="mt-2 flex-shrink-0 hidden sm:block" strokeWidth={2.4} />
              </div>
              <p className="mt-auto pt-6 text-sm leading-relaxed max-w-md" style={{ color: C.ink2 }}>{L.heroText}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {tiles.length ? tiles.map((c) => (
                <button key={c.id} onClick={scrollShop} className="rounded-[22px] overflow-hidden relative text-left" style={{ minHeight: 150, background: C.ink }}>
                  {c.image && <img src={c.image} className="absolute inset-0 w-full h-full object-cover opacity-90" />}
                  <span className="absolute bottom-3 left-4 text-white font-bold text-lg drop-shadow">#{(c.label || "").toUpperCase()}</span>
                </button>
              )) : [0, 1].map((i) => <button key={i} onClick={scrollShop} className="rounded-[22px] grid place-items-center" style={{ minHeight: 150, background: C.brandSoft, color: C.muted }}><span className="text-xs">Shop all</span></button>)}
            </div>
          </div>

          <div className="rounded-[26px] overflow-hidden relative" style={{ minHeight: 420, background: `linear-gradient(135deg, ${C.brandSoft}, #e4e4df)` }}>
            {L.heroImage ? <img src={L.heroImage} className="absolute inset-0 w-full h-full object-cover" /> : <div className="absolute inset-0 grid place-items-center"><Logo size={76} /></div>}
            <button onClick={scrollShop} className="absolute top-1/2 right-6 -translate-y-1/2 grid place-items-center rounded-full text-white text-xs font-semibold text-center" style={{ width: 78, height: 78, background: "rgba(15,15,15,0.55)", backdropFilter: "blur(4px)" }}>SHOP<br />NOW</button>
            <div className="absolute bottom-4 left-4 right-4 flex items-center gap-2 justify-between">
              <button onClick={() => document.getElementById("about")?.scrollIntoView({ behavior: "smooth" })} className="flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full text-sm font-semibold" style={{ background: "#fff", color: C.ink }}>Learn more <span className="grid place-items-center rounded-full text-white" style={{ width: 28, height: 28, background: C.ink }}><ArrowDown size={14} /></span></button>
              {settings.whatsapp && <a href={waLink(settings.whatsapp, "Hi! I have a question.")} target="_blank" rel="noreferrer" className="flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full text-sm font-semibold" style={{ background: "rgba(255,255,255,0.15)", color: "#fff", border: "1px solid rgba(255,255,255,0.6)", backdropFilter: "blur(4px)" }}>Contact us <span className="grid place-items-center rounded-full" style={{ width: 28, height: 28, background: "#fff", color: C.ink }}><MessageCircle size={14} /></span></a>}
            </div>
          </div>
        </div>
      </section>

      {press.length > 0 && (
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8"><div className="flex items-center justify-center gap-6 sm:gap-10 flex-wrap">{press.map((p, i) => <span key={i} className="text-sm font-bold tracking-[0.16em] uppercase" style={{ color: "#c2c2bc" }}>{p}</span>)}</div></section>
      )}

      {cats.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-2"><div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">{cats.map((cat) => (
          <button key={cat.id} onClick={scrollShop} className="rounded-2xl p-4 relative text-left" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
            <div className="flex items-center justify-between mb-2"><span className="text-xs font-medium" style={{ color: C.muted }}>[{cat.label}]</span><ArrowUpRight size={16} color={C.ink2} /></div>
            <div className="aspect-square rounded-xl overflow-hidden grid place-items-center" style={{ background: C.bg }}>{cat.image ? <img src={cat.image} className="w-full h-full object-cover" /> : <ImageIcon size={24} color={C.line} />}</div>
          </button>))}</div></section>
      )}

      {(L.aboutHeading || L.aboutText) && (
        <section id="about" className="max-w-6xl mx-auto px-4 sm:px-6 py-10"><div className="grid md:grid-cols-3 gap-6 items-start">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] pt-1" style={{ color: C.muted }}>Brand mission</div>
          <div className="md:col-span-2 max-w-xl">{L.aboutHeading && <h3 className="font-bold text-2xl mb-3 leading-snug">{L.aboutHeading}</h3>}<p className="text-sm leading-relaxed" style={{ color: C.ink2 }}>{L.aboutText}</p><button onClick={scrollShop} className="mt-5 px-5 py-2.5 rounded-full text-sm font-semibold" style={{ border: `1px solid ${C.ink}`, color: C.ink }}>Learn more</button></div>
        </div></section>
      )}

      <section id="shop" ref={shopRef} className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex items-center justify-between mb-4"><h2 className="font-extrabold text-xl uppercase tracking-tight">Shop all</h2><span className="text-sm" style={{ color: C.muted }}>{shown.length} items</span></div>
        {shown.length === 0 ? (<div className="rounded-2xl py-16 text-center" style={{ background: C.surface, border: `1px dashed ${C.line}` }}><ShoppingCart size={26} className="mx-auto mb-2" color={C.muted} /><p className="text-sm" style={{ color: C.muted }}>{products.length ? "No matches." : "No products yet. Add them from the admin area."}</p></div>)
          : (<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">{shown.map((p) => <StoreCard key={p.id} p={p} settings={settings} onOpen={onOpen} />)}</div>)}
      </section>

      {sc.title && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8"><div className="rounded-[26px] overflow-hidden grid md:grid-cols-2 items-center" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <div className="min-h-[240px] md:min-h-[340px] grid place-items-center" style={{ background: C.bg }}>{(sc.image || scProduct?.thumb) ? <img src={sc.image || scProduct.thumb} className="w-full h-full object-cover" /> : <Logo size={56} />}</div>
          <div className="p-8 sm:p-12">{sc.eyebrow && <div className="text-xs font-semibold uppercase tracking-[0.2em] mb-2" style={{ color: C.muted }}>{sc.eyebrow}</div>}<h3 className="font-extrabold leading-tight uppercase" style={{ fontSize: "clamp(24px,3.4vw,38px)" }}>{sc.title}</h3>{sc.price && <div className="mt-3 font-bold text-2xl" style={mono}>{sc.price}</div>}{settings.whatsapp && <a href={waLink(settings.whatsapp, scProduct ? orderMsg(scProduct) : `Hi! I'd like to order: ${sc.title} (${sc.price || ""})`)} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-white" style={{ background: C.ink }}>Buy now <ArrowUpRight size={16} /></a>}</div>
        </div></section>
      )}

      <footer className="border-t mt-8" style={{ borderColor: C.line }}><div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center gap-3 justify-between"><div className="flex items-center gap-2.5"><Logo size={28} /><span className="font-bold text-sm">{settings.storeName}</span></div><div className="flex items-center gap-5 text-sm" style={{ color: C.muted }}><button onClick={scrollShop}>Shop</button><a href="#about">About</a>{settings.whatsapp && <a href={waLink(settings.whatsapp, "Hi!")} target="_blank" rel="noreferrer">Contact</a>}</div></div></footer>
    </div>
  );
}

function StoreCard({ p, settings, onOpen }) {
  const out = !inStock(p);
  return (
    <div className="rounded-2xl overflow-hidden flex flex-col group" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
      <button onClick={() => onOpen(p)} className="text-left relative"><div className="aspect-square w-full grid place-items-center relative" style={{ background: C.bg }}>{p.thumb ? <img src={p.thumb} alt={p.name} className={"w-full h-full object-cover transition-transform " + (out ? "opacity-60" : "group-hover:scale-[1.03]")} /> : <ImageIcon size={30} color={C.line} />}{p.bestSeller && !out && <span className="absolute top-2.5 left-2.5 text-[10px] font-semibold px-2 py-1 rounded-full text-white" style={{ background: C.ink }}>Best seller</span>}{out && <span className="absolute top-2.5 left-2.5 text-[10px] font-semibold px-2 py-1 rounded-full text-white" style={{ background: C.danger }}>Out of stock</span>}<span className="absolute top-2.5 right-2.5 grid place-items-center rounded-full" style={{ width: 28, height: 28, background: "rgba(255,255,255,0.9)" }}><Heart size={14} color={C.ink2} /></span></div></button>
      <div className="p-3.5 flex flex-col gap-0.5 flex-1">
        <button onClick={() => onOpen(p)} className="text-left"><div className="font-semibold leading-snug line-clamp-1">{p.name || "Untitled"}</div></button>
        {p.subtitle && <div className="text-xs" style={{ color: C.muted }}>{p.subtitle}</div>}
        <div className="mt-1.5 mb-2 flex items-center gap-2"><span className="font-bold" style={mono}>{p.mrp ? inr(p.mrp) : "—"}</span>{p.compareAt && num(p.compareAt) > num(p.mrp) && <span className="text-xs line-through" style={{ color: C.muted, ...mono }}>{inr(p.compareAt)}</span>}</div>
        {out ? (<button disabled className="mt-auto w-full py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-1.5" style={{ background: C.bg, color: C.muted, cursor: "not-allowed" }}><CircleSlash size={15} /> Out of stock</button>)
          : settings.whatsapp ? (<a href={waLink(settings.whatsapp, orderMsg(p))} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="mt-auto w-full py-2.5 rounded-full text-sm font-semibold text-white flex items-center justify-center gap-1.5" style={{ background: C.wa }}><MessageCircle size={15} /> Buy now</a>)
          : (<button onClick={() => onOpen(p)} className="mt-auto w-full py-2.5 rounded-full text-sm font-semibold text-white flex items-center justify-center gap-1.5" style={{ background: C.ink }}>View <ArrowUpRight size={15} /></button>)}
      </div>
    </div>
  );
}

/* ---------------- Product page (VELORA style) ---------------- */
function Stars({ value = 0 }) {
  return <span className="inline-flex items-center gap-0.5">{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={15} color={C.ink} fill={i < Math.round(value) ? C.ink : "none"} />)}</span>;
}
function ProductPage({ product, settings, related, onClose, onOpen, onAdmin }) {
  const [imgs, setImgs] = useState(product.thumb ? [{ dataUrl: product.thumb }] : []);
  const [idx, setIdx] = useState(0);
  const [tab, setTab] = useState("details");
  const sizes = csv(product.sizes), colors = csv(product.colors);
  const [size, setSize] = useState(sizes[0] || "");
  const [color, setColor] = useState(colors[0] || "");
  useEffect(() => { window.scrollTo(0, 0); store.loadImages(product).then((a) => a.length && (setImgs(a), setIdx(0))); }, [product.id]);
  const out = !inStock(product);
  const rating = num(product.rating) || 4.8, reviews = num(product.reviews);
  const disc = product.compareAt && num(product.compareAt) > num(product.mrp) ? Math.round((1 - num(product.mrp) / num(product.compareAt)) * 100) : 0;
  const TABS = [["details", "Details"], ["specs", "Specifications"], ["shipping", "Shipping & Returns"]];

  return (
    <div>
      <div className="text-center text-xs py-2 px-4" style={{ background: C.ink, color: "#fff" }}>Free shipping on orders above ₹999 · Order on WhatsApp</div>
      <header className="sticky top-0 z-30" style={{ background: "rgba(255,255,255,0.9)", backdropFilter: "blur(10px)", borderBottom: `1px solid ${C.line}` }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
          <button onClick={onClose} className="flex items-center gap-1.5 text-sm font-medium" style={{ color: C.ink2 }}><ChevronLeft size={18} /> Back</button>
          <div className="flex items-center gap-2.5 mx-auto"><Logo size={30} /><span className="font-extrabold tracking-tight" style={{ fontSize: 15 }}>{settings.storeName}</span></div>
          <button onClick={onAdmin} className="grid place-items-center rounded-full" style={{ width: 36, height: 36, background: C.brandSoft, color: C.ink }}><Lock size={16} /></button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid md:grid-cols-2 gap-6 lg:gap-10">
          {/* gallery */}
          <div className="flex gap-3">
            <div className="flex md:flex-col gap-2 order-2 md:order-1">{imgs.map((im, i) => <button key={i} onClick={() => setIdx(i)} className="rounded-xl overflow-hidden grid place-items-center flex-shrink-0" style={{ width: 62, height: 62, background: C.bg, border: `2px solid ${i === idx ? C.ink : "transparent"}` }}>{im.dataUrl ? <img src={im.dataUrl} className="w-full h-full object-cover" /> : <ImageIcon size={18} color={C.line} />}</button>)}</div>
            <div className="flex-1 order-1 md:order-2 rounded-2xl overflow-hidden grid place-items-center relative" style={{ background: C.bg, minHeight: 360 }}>{imgs[idx]?.dataUrl ? <img src={imgs[idx].dataUrl} className="w-full h-full object-cover" /> : <ImageIcon size={44} color={C.line} />}{product.bestSeller && !out && <span className="absolute top-3 left-3 text-[11px] font-semibold px-2.5 py-1 rounded-full text-white" style={{ background: C.ink }}>Best seller</span>}{out && <span className="absolute top-3 left-3 text-[11px] font-semibold px-2.5 py-1 rounded-full text-white" style={{ background: C.danger }}>Out of stock</span>}</div>
          </div>

          {/* info */}
          <div>
            {(product.bestSeller || product.subtitle) && <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full mb-3" style={{ background: C.brandSoft, color: C.ink2 }}>{product.bestSeller ? "Best seller" : product.subtitle}</span>}
            <h1 className="font-extrabold tracking-tight leading-tight" style={{ fontSize: "clamp(26px,3.6vw,40px)" }}>{product.name}</h1>
            <div className="mt-2 flex items-center gap-2 text-sm"><Stars value={rating} /><span className="font-medium">{rating.toFixed(1)}</span>{reviews > 0 && <span style={{ color: C.muted }}>({reviews} reviews)</span>}</div>
            <div className="mt-4 flex items-center gap-3 flex-wrap"><span className="font-extrabold text-3xl" style={mono}>{product.mrp ? inr(product.mrp) : "—"}</span>{disc > 0 && <><span className="text-lg line-through" style={{ color: C.muted, ...mono }}>{inr(product.compareAt)}</span><span className="text-xs font-bold px-2 py-1 rounded text-white" style={{ background: C.ink }}>{disc}% OFF</span></>}</div>
            {product.description && <p className="mt-4 text-sm leading-relaxed" style={{ color: C.ink2 }}>{product.description}</p>}

            {colors.length > 0 && <div className="mt-5"><div className="text-sm font-semibold mb-2">Color: <span style={{ color: C.ink2, fontWeight: 400 }}>{color}</span></div><div className="flex gap-2">{colors.map((c) => <button key={c} onClick={() => setColor(c)} title={c} className="rounded-full grid place-items-center" style={{ width: 34, height: 34, background: c.toLowerCase(), border: `2px solid ${color === c ? C.ink : C.line}` }} />)}</div></div>}
            {sizes.length > 0 && <div className="mt-5"><div className="flex items-center justify-between mb-2"><div className="text-sm font-semibold">Size: <span style={{ color: C.ink2, fontWeight: 400 }}>{size}</span></div><span className="text-xs flex items-center gap-1" style={{ color: C.muted }}><Ruler size={13} /> Size guide</span></div><div className="flex gap-2 flex-wrap">{sizes.map((s) => <button key={s} onClick={() => setSize(s)} className="px-4 py-2 rounded-lg text-sm font-medium" style={size === s ? { background: C.ink, color: "#fff" } : { border: `1px solid ${C.line}`, color: C.ink }}>{s}</button>)}</div></div>}

            <div className="mt-4 text-xs px-2.5 py-1 rounded inline-flex items-center gap-1.5" style={{ background: out ? C.dangerSoft : C.successSoft, color: out ? C.danger : C.success }}>{out ? <CircleSlash size={13} /> : <CheckCircle2 size={13} />}{out ? "Out of stock" : `${qty(remaining(product))} in stock`}</div>

            <div className="mt-5 flex items-center gap-3">
              {!settings.whatsapp ? <div className="flex-1 text-xs text-center py-3.5 rounded-xl" style={{ background: C.bg, color: C.muted }}>Add a WhatsApp number in admin settings</div>
                : out ? <a href={waLink(settings.whatsapp, `Hi! Is *${product.name}* back in stock? I'd like to buy it.`)} target="_blank" rel="noreferrer" className="flex-1 py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2" style={{ border: `1px solid ${C.line}`, color: C.ink }}><MessageCircle size={18} /> Ask availability</a>
                : <a href={waLink(settings.whatsapp, orderMsg(product, size, color))} target="_blank" rel="noreferrer" className="flex-1 py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 text-white" style={{ background: C.ink }}><ShoppingBag size={18} /> Buy now on WhatsApp</a>}
              <button className="grid place-items-center rounded-xl" style={{ width: 52, height: 52, border: `1px solid ${C.line}` }}><Heart size={20} color={C.ink2} /></button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              {[[<Truck size={17} />, "Free shipping", "Above ₹999"], [<RefreshCw size={17} />, "Easy returns", "7-day policy"], [<ShieldCheck size={17} />, "Secure order", "via WhatsApp"]].map((x, i) => <div key={i} className="flex items-start gap-2"><span style={{ color: C.ink2 }}>{x[0]}</span><div><div className="text-xs font-semibold leading-tight">{x[1]}</div><div className="text-[11px]" style={{ color: C.muted }}>{x[2]}</div></div></div>)}
            </div>
          </div>
        </div>

        {/* tabs */}
        <div className="mt-10 grid md:grid-cols-2 gap-6 lg:gap-10 items-start">
          <div>
            <div className="flex gap-5 border-b" style={{ borderColor: C.line }}>{TABS.map(([id, lbl]) => <button key={id} onClick={() => setTab(id)} className="pb-2.5 text-sm font-semibold -mb-px" style={tab === id ? { color: C.ink, borderBottom: `2px solid ${C.ink}` } : { color: C.muted }}>{lbl}</button>)}</div>
            <div className="pt-4 text-sm leading-relaxed" style={{ color: C.ink2 }}>
              {tab === "details" && <div>{product.description || "No description added yet."}<ul className="mt-3 space-y-1.5">{product.subtitle && <li>• {product.subtitle}</li>}{product.hsn && <li>• HSN: {product.hsn}</li>}{product.gst && <li>• GST: {product.gst}%</li>}</ul></div>}
              {tab === "specs" && <div className="grid grid-cols-2 gap-3">{[["SKU", product.sku], ["HSN", product.hsn], ["MRP", product.mrp ? inr(product.mrp) : ""], ["GST", product.gst ? product.gst + "%" : ""], ["In stock", qty(remaining(product))]].map(([k, v]) => <div key={k}><div className="text-[11px]" style={{ color: C.muted }}>{k}</div><div className="text-sm font-medium" style={mono}>{v || "—"}</div></div>)}</div>}
              {tab === "shipping" && <div>We dispatch across India within 1–2 business days. Track your order and get support directly on WhatsApp. Returns accepted within 7 days of delivery for unused items in original packaging.</div>}
            </div>
          </div>
          <div className="rounded-2xl overflow-hidden grid place-items-center" style={{ background: C.bg, minHeight: 220 }}>{imgs[Math.min(1, imgs.length - 1)]?.dataUrl ? <img src={imgs[Math.min(1, imgs.length - 1)].dataUrl} className="w-full h-full object-cover" /> : <Logo size={56} />}</div>
        </div>

        {/* related */}
        {related.length > 0 && (
          <div className="mt-12">
            <div className="flex items-center justify-between mb-4"><h2 className="font-extrabold text-xl tracking-tight">You may also like</h2><button onClick={onClose} className="text-sm font-medium flex items-center gap-1" style={{ color: C.ink2 }}>View all <ArrowRight size={15} /></button></div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">{related.map((p) => <StoreCard key={p.id} p={p} settings={settings} onOpen={onOpen} />)}</div>
          </div>
        )}
      </main>
      <footer className="border-t mt-6" style={{ borderColor: C.line }}><div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex items-center gap-2.5"><Logo size={26} /><span className="font-bold text-sm">{settings.storeName}</span></div></footer>
    </div>
  );
}

/* ================================================================== */
/*  ADMIN                                                              */
/* ================================================================== */
function Admin({ settings, products, tab, setTab, onExit, onScan, onSave, onDelete, saveSettings, flash, onSignOut }) {
  const [detail, setDetail] = useState(null);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => { const q = search.trim().toLowerCase(); return q ? products.filter((p) => [p.name, p.sku, p.barcode, p.hsn, p.vendor?.name].filter(Boolean).some((f) => f.toLowerCase().includes(q))) : products; }, [products, search]);
  const exportJSON = () => { const blob = new Blob([JSON.stringify({ products, settings, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `entrepreneurs-diaries-backup-${today()}.json`; a.click(); };
  const TABS = [["dashboard", "Dashboard", <LayoutDashboard size={15} />], ["products", "Products", <Boxes size={15} />], ["landing", "Landing page", <LayoutTemplate size={15} />], ["settings", "Settings", <Cog size={15} />]];

  return (
    <div>
      <header className="sticky top-0 z-30" style={{ background: C.surface, borderBottom: `1px solid ${C.line}` }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
          <div className="flex items-center gap-2.5"><Logo /><div className="leading-tight"><div className="font-bold" style={{ fontSize: 15 }}>{settings.storeName}</div><div style={{ fontSize: 11, color: C.muted }}>Admin</div></div></div>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={onScan} className="text-sm px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium text-white" style={{ background: C.ink }}><ScanLine size={15} /> Scan / Sell</button>
            <button onClick={onExit} className="text-sm px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium text-white" style={{ background: C.accentDeep }}><Store size={15} /> View store</button>
            <button onClick={onSignOut} className="text-sm px-3 py-1.5 rounded-lg font-medium" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}>Sign out</button>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex gap-1 pb-2 overflow-x-auto">{TABS.map(([id, lbl, ic]) => <button key={id} onClick={() => setTab(id)} className="px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 whitespace-nowrap" style={tab === id ? { background: C.ink, color: "#fff" } : { color: C.muted }}>{ic} {lbl}</button>)}</div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
        {tab === "dashboard" && <Dashboard products={products} />}
        {tab === "products" && (
          <>
            <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
              <div className="flex items-center rounded-lg px-2.5" style={{ background: C.surface, border: `1px solid ${C.line}` }}><Search size={15} color={C.muted} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products…" className="bg-transparent outline-none text-sm px-2 py-1.5 w-48" /></div>
              <div className="flex items-center gap-2"><button onClick={exportJSON} className="text-sm px-3 py-1.5 rounded-lg flex items-center gap-1.5" style={{ border: `1px solid ${C.line}`, color: C.ink2, background: C.surface }}><Download size={15} /> Backup</button><button onClick={() => setEditing(emptyProduct())} className="text-sm px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium text-white" style={{ background: C.ink }}><Plus size={16} /> Add</button></div>
            </div>
            {filtered.length === 0 ? (<div className="rounded-2xl py-16 text-center" style={{ background: C.surface, border: `1px dashed ${C.line}` }}><Package size={26} className="mx-auto mb-2" color={C.muted} /><p className="text-sm" style={{ color: C.muted }}>{products.length ? "No matches." : "Add your first product to get started."}</p></div>)
              : (<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">{filtered.map((p) => <AdminCard key={p.id} p={p} onOpen={() => setDetail(p)} onEdit={() => setEditing(p)} onToggle={async () => { await onSave({ ...p, status: isActive(p) ? "inactive" : "active" }, await store.loadImages(p)); }} />)}</div>)}
          </>
        )}
        {tab === "landing" && <LandingEditor settings={settings} products={products} saveSettings={saveSettings} flash={flash} />}
        {tab === "settings" && <SettingsPanel settings={settings} saveSettings={saveSettings} flash={flash} />}
      </main>

      {detail && <AdminDetail product={products.find((x) => x.id === detail.id) || detail} onClose={() => setDetail(null)} onEdit={() => { setEditing(detail); setDetail(null); }} onDelete={async () => { await onDelete(detail.id); setDetail(null); }} />}
      {editing && <EditModal initial={editing} onCancel={() => setEditing(null)} onSave={async (p, imgs) => { const ok = await onSave(p, imgs); if (ok) setEditing(null); }} />}
    </div>
  );
}

/* ---------------- Dashboard (analytics / infographics) ---------------- */
function Dashboard({ products }) {
  const d = useMemo(() => {
    const g = (fn) => products.reduce((s, p) => s + fn(p), 0);
    const salesValue = g((p) => num(p.sold) * num(p.mrp));
    const settle = g((p) => num(p.bankSettlement));
    const units = g((p) => num(p.sold));
    const due = g(totalDue);
    const ct = {}; CHANNELS.forEach((c) => (ct[c.id] = 0)); products.forEach((p) => { const c = chan(p); CHANNELS.forEach((ch) => (ct[ch.id] += c[ch.id])); });
    const days = [...Array(7)].map((_, i) => { const dt = new Date(); dt.setDate(dt.getDate() - (6 - i)); return dt.toISOString().slice(0, 10); });
    const matrix = CHANNELS.map((ch) => ({ ch, cells: days.map((day) => products.reduce((s, p) => s + (p.saleLog || []).filter((l) => l.channel === ch.id && l.date === day).reduce((a, b) => a + num(b.qty), 0), 0)) }));
    const maxCell = Math.max(1, ...matrix.flatMap((r) => r.cells));
    const txns = products.flatMap((p) => (p.saleLog || []).map((l) => ({ ...l, name: p.name }))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 8);
    const oos = products.filter((p) => num(p.inventory) === 0 || remaining(p) <= 0).length;
    const activeCount = products.filter(isActive).length;
    return { salesValue, settle, units, due, ct, days, matrix, maxCell, txns, count: products.length, oos, activeCount, inactiveCount: products.length - activeCount };
  }, [products]);
  const maxCh = Math.max(1, ...CHANNELS.map((c) => d.ct[c.id]));
  const topCh = CHANNELS.reduce((a, c) => (d.ct[c.id] > d.ct[a.id] ? c : a), CHANNELS[0]);

  return (
    <div>
      <h2 className="font-extrabold text-2xl tracking-tight mb-1">Your sales analysis</h2>
      <p className="text-sm mb-4" style={{ color: C.muted }}>Live overview across all your channels</p>

      <div className="rounded-xl p-3 mb-4 flex items-center gap-2 flex-wrap" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: C.muted }}><Boxes size={14} /> Product status</span>
        <span className="text-xs px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5" style={{ background: C.accentSoft, color: C.accentDeep }}><Eye size={12} /> {qty(d.activeCount)} Active</span>
        <span className="text-xs px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5" style={{ background: C.bg, color: C.muted }}><EyeOff size={12} /> {qty(d.inactiveCount)} Inactive</span>
        <span className="text-xs px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5" style={{ background: C.dangerSoft, color: C.danger }}><CircleSlash size={12} /> {qty(d.oos)} Out of stock</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <BigStat dark label="Sales value" value={inrK(d.salesValue)} sub="units sold × MRP" />
        <BigStat label="Bank settlement" value={inrK(d.settle)} sub="received to bank" />
        <BigStat label="Units sold" value={qty(d.units)} sub={`${d.count} products`} />
        <BigStat label="Outstanding" value={inrK(d.due)} sub="due to vendors" tint={C.danger} />
      </div>

      <div className="grid lg:grid-cols-2 gap-3 mb-4">
        {/* funnel */}
        <div className="rounded-2xl p-5" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <div className="flex items-center justify-between mb-4"><div><div className="font-semibold">Sales funnel</div><div className="text-xs" style={{ color: C.muted }}>Total units per channel</div></div><Activity size={16} color={C.muted} /></div>
          <div className="flex items-end justify-between gap-2" style={{ height: 180 }}>
            {CHANNELS.map((c) => { const h = Math.round((d.ct[c.id] / maxCh) * 150) + 4; const top = c.id === topCh.id && d.ct[c.id] > 0; return (
              <div key={c.id} className="flex-1 flex flex-col items-center justify-end gap-2">
                {top && <span className="text-[11px] font-bold px-2 py-0.5 rounded-md text-white" style={{ background: C.ink }}>{qty(d.ct[c.id])}</span>}
                <div className="w-full rounded-xl" style={{ height: h, background: top ? C.accent : C.brandSoft }} />
                <span className="text-[10.5px] font-medium" style={{ color: C.muted }}>{c.label}</span>
              </div>); })}
          </div>
        </div>
        {/* heatmap */}
        <div className="rounded-2xl p-5" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <div className="flex items-center justify-between mb-4"><div><div className="font-semibold">Orders activity</div><div className="text-xs" style={{ color: C.muted }}>Last 7 days by channel</div></div><LayoutDashboard size={16} color={C.muted} /></div>
          <div className="space-y-1.5">
            {d.matrix.map((row) => (
              <div key={row.ch.id} className="flex items-center gap-2">
                <span className="text-[11px] w-16 flex-shrink-0" style={{ color: C.ink2 }}>{row.ch.label}</span>
                <div className="flex gap-1.5 flex-1">{row.cells.map((v, i) => { const r = v / d.maxCell; return <div key={i} title={`${v} on ${d.days[i].slice(5)}`} className="flex-1 rounded-md" style={{ height: 26, background: v === 0 ? C.bg : `rgba(74,222,128,${0.2 + 0.8 * r})` }} />; })}</div>
              </div>
            ))}
            <div className="flex justify-between text-[10px] pt-1" style={{ color: C.muted }}>{d.days.map((dy, i) => <span key={i}>{new Date(dy).toLocaleDateString("en-IN", { weekday: "short" }).slice(0, 2)}</span>)}</div>
          </div>
        </div>
      </div>

      {/* transactions */}
      <div className="rounded-2xl p-5" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <div className="flex items-center justify-between mb-3"><div className="font-semibold">Recent transactions</div><span className="text-xs" style={{ color: C.muted }}>{d.txns.length} shown</span></div>
        {d.txns.length === 0 ? <div className="text-sm py-6 text-center" style={{ color: C.muted }}>No sales recorded yet. Use Scan / Sell to log sales.</div>
          : <div className="divide-y" style={{ borderColor: C.line }}>{d.txns.map((t, i) => { const c = CHANNELS.find((x) => x.id === t.channel) || {}; return <div key={i} className="flex items-center gap-3 py-2.5"><span className="grid place-items-center rounded-lg flex-shrink-0" style={{ width: 34, height: 34, background: C.bg }}><ShoppingCart size={15} color={C.ink2} /></span><div className="min-w-0 flex-1"><div className="text-sm font-medium truncate">{t.name || "Item"}</div><div className="text-[11px]" style={{ color: C.muted }}>{fmtDate(t.date)}</div></div><span className="text-[11px] px-2 py-0.5 rounded-full font-medium flex items-center gap-1" style={{ background: C.bg, color: C.ink2 }}><span style={{ width: 7, height: 7, borderRadius: 99, background: c.color }} />{c.label}</span><b className="text-sm" style={mono}>×{qty(t.qty)}</b></div>; })}</div>}
      </div>
    </div>
  );
}
function BigStat({ dark, label, value, sub, tint }) {
  return (
    <div className="rounded-2xl p-4 relative overflow-hidden" style={dark ? { background: C.ink, color: "#fff" } : { background: C.surface, border: `1px solid ${C.line}` }}>
      <div className="flex items-center justify-between mb-3"><span className="text-xs font-medium" style={{ color: dark ? "rgba(255,255,255,0.7)" : C.muted }}>{label}</span><span className="grid place-items-center rounded-full" style={{ width: 26, height: 26, background: dark ? "#fff" : C.bg, color: C.ink }}><ArrowUpRight size={14} /></span></div>
      <div className="font-extrabold" style={{ ...mono, fontSize: 26, color: tint || (dark ? "#fff" : C.ink) }}>{value}</div>
      {sub && <div className="text-[11px] mt-1 flex items-center gap-1" style={{ color: dark ? "rgba(255,255,255,0.6)" : C.muted }}>{dark && <span style={{ width: 6, height: 6, borderRadius: 99, background: C.accent, display: "inline-block" }} />}{sub}</div>}
    </div>
  );
}

function AdminCard({ p, onOpen, onEdit, onToggle }) {
  const rem = remaining(p), total = num(p.inventory) || 1, soldPct = Math.min(100, Math.round((num(p.sold) / total) * 100)), low = rem <= 0 ? "out" : rem <= 5 ? "low" : "ok", active = isActive(p);
  return (
    <div className="rounded-xl overflow-hidden flex flex-col" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
      <button onClick={onOpen} className="text-left relative"><div className="aspect-square w-full grid place-items-center" style={{ background: C.bg }}>{p.thumb ? <img src={p.thumb} alt={p.name} className={"w-full h-full object-cover " + (active ? "" : "opacity-50")} /> : <ImageIcon size={30} color={C.line} />}</div><span className="absolute top-2 left-2 text-[10px] px-1.5 py-0.5 rounded-full font-medium text-white" style={{ background: active ? C.accentDeep : C.muted }}>{active ? "Active" : "Inactive"}</span>{rem <= 0 && <span className="absolute top-2 right-2 text-[10px] px-1.5 py-0.5 rounded-full font-medium text-white" style={{ background: C.danger }}>Out</span>}</button>
      <div className="p-3 flex flex-col gap-1.5 flex-1">
        <button onClick={onOpen} className="text-left"><div className="font-semibold leading-snug line-clamp-2" style={{ fontSize: 13.5 }}>{p.name || "Untitled"}</div></button>
        <div className="flex items-center gap-1.5 flex-wrap">{p.sku && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: C.bg, color: C.muted, ...mono }}>{p.sku}</span>}{p.mrp && <span className="text-[11px] font-semibold" style={{ ...mono, color: C.ink }}>{inr(p.mrp)}</span>}</div>
        <div className="mt-1"><div className="h-1.5 rounded-full overflow-hidden" style={{ background: C.line }}><div className="h-full rounded-full" style={{ width: `${soldPct}%`, background: C.accentDeep }} /></div><div className="flex justify-between mt-1 text-[10.5px]" style={{ color: C.muted }}><span style={mono}>Sold {qty(p.sold)}</span><span style={{ ...mono, color: low === "out" ? C.danger : low === "low" ? C.remain : C.muted, fontWeight: 600 }}>{rem <= 0 ? "Out" : `${qty(rem)} left`}</span></div></div>
        <div className="mt-1.5 flex gap-1.5"><button onClick={onEdit} className="flex-1 text-xs px-2 py-1 rounded-lg flex items-center justify-center gap-1 font-medium" style={{ background: C.brandSoft, color: C.ink }}><Pencil size={12} /> Edit</button><button onClick={onToggle} title={active ? "Set inactive" : "Set active"} className="grid place-items-center rounded-lg" style={{ width: 30, background: C.bg, color: active ? C.accentDeep : C.muted }}>{active ? <Eye size={14} /> : <EyeOff size={14} />}</button></div>
      </div>
    </div>
  );
}

/* ---------------- Landing editor ---------------- */
function LandingEditor({ settings, products, saveSettings, flash }) {
  const [L, setL] = useState(() => ({ ...defaultLanding, ...(settings.landing || {}), showcase: { ...defaultLanding.showcase, ...((settings.landing || {}).showcase || {}) } }));
  const heroRef = useRef(); const scRef = useRef();
  const set = (k, v) => setL((s) => ({ ...s, [k]: v }));
  const setSc = (k, v) => setL((s) => ({ ...s, showcase: { ...s.showcase, [k]: v } }));
  const pickImg = async (file, cb, dim = 1000) => { if (!file) return; const dd = await fileToDataURL(file); const t = await makeThumb(dd, dim, 0.8); cb(t); };
  const addCat = () => set("categories", [...(L.categories || []), { id: uid(), label: "New category", image: null }]);
  const setCat = (id, k, v) => set("categories", L.categories.map((c) => (c.id === id ? { ...c, [k]: v } : c)));
  const delCat = (id) => set("categories", L.categories.filter((c) => c.id !== id));
  const save = async () => { await saveSettings({ ...settings, landing: L }); flash("Landing page saved"); };
  return (
    <div className="max-w-2xl">
      <div className="rounded-xl p-3 mb-4 flex items-center gap-2 text-xs" style={{ background: C.brandSoft, color: C.ink2 }}><LayoutTemplate size={14} /> Edit what customers see on your storefront landing page.</div>
      <Card title="Announcement bar"><Input label="Text (leave empty to hide)" value={L.announcement} onChange={(v) => set("announcement", v)} full /></Card>
      <Card title="Hero section">
        <div className="grid grid-cols-2 gap-3"><Input label="Eyebrow" value={L.heroEyebrow} onChange={(v) => set("heroEyebrow", v)} /><Input label="CTA button text" value={L.heroCtaText} onChange={(v) => set("heroCtaText", v)} /><Input label="Big headline (shown large & uppercase)" value={L.heroTitle} onChange={(v) => set("heroTitle", v)} full /><Input label="Paragraph text" value={L.heroText} onChange={(v) => set("heroText", v)} full textarea /></div>
        <div className="mt-3"><Label>Hero image</Label><div className="flex items-center gap-3">{L.heroImage ? <img src={L.heroImage} className="rounded-lg object-cover" style={{ width: 120, height: 72 }} /> : <div className="grid place-items-center rounded-lg" style={{ width: 120, height: 72, background: C.bg }}><ImageIcon size={20} color={C.line} /></div>}<button onClick={() => heroRef.current?.click()} className="text-sm px-3 py-1.5 rounded-lg flex items-center gap-1.5" style={{ border: `1px solid ${C.line}` }}><Upload size={14} /> Upload</button>{L.heroImage && <button onClick={() => set("heroImage", null)} className="text-sm px-3 py-1.5 rounded-lg" style={{ color: C.danger }}>Remove</button>}<input ref={heroRef} type="file" accept="image/*" hidden onChange={(e) => pickImg(e.target.files[0], (t) => set("heroImage", t))} /></div></div>
      </Card>
      <Card title="Press / “As featured in”"><Input label="Comma-separated names (leave empty to hide)" value={L.featuredIn} onChange={(v) => set("featuredIn", v)} full /></Card>
      <Card title="About / brand mission"><Input label="Heading" value={L.aboutHeading} onChange={(v) => set("aboutHeading", v)} full /><Input label="Text" value={L.aboutText} onChange={(v) => set("aboutText", v)} full textarea /></Card>
      <Card title="Category tiles"><p className="text-[11px] mb-2" style={{ color: C.muted }}>First two appear as the big #hashtag tiles in the hero.</p><div className="flex flex-col gap-2">{(L.categories || []).map((c) => (<div key={c.id} className="flex items-center gap-2">{c.image ? <img src={c.image} className="rounded-lg object-cover" style={{ width: 44, height: 44 }} /> : <div className="grid place-items-center rounded-lg" style={{ width: 44, height: 44, background: C.bg }}><ImageIcon size={16} color={C.line} /></div>}<input value={c.label} onChange={(e) => setCat(c.id, "label", e.target.value)} className="flex-1 rounded-lg px-3 py-2 text-sm outline-none" style={{ border: `1px solid ${C.line}`, background: C.bg }} /><label className="text-xs px-3 py-2 rounded-lg cursor-pointer" style={{ border: `1px solid ${C.line}` }}>Image<input type="file" accept="image/*" hidden onChange={(e) => pickImg(e.target.files[0], (t) => setCat(c.id, "image", t), 700)} /></label><button onClick={() => delCat(c.id)} className="grid place-items-center rounded-lg" style={{ width: 36, height: 36, background: C.dangerSoft, color: C.danger }}><Trash2 size={15} /></button></div>))}<button onClick={addCat} className="text-sm px-3 py-2 rounded-lg flex items-center justify-center gap-1.5 font-medium" style={{ background: C.brandSoft, color: C.ink }}><Plus size={15} /> Add category tile</button></div></Card>
      <Card title="Showcase band (big feature near footer)">
        <div className="grid grid-cols-2 gap-3"><Input label="Eyebrow" value={L.showcase.eyebrow} onChange={(v) => setSc("eyebrow", v)} /><Input label="Price text (e.g. ₹1,299)" value={L.showcase.price} onChange={(v) => setSc("price", v)} mono /><Input label="Title (leave empty to hide band)" value={L.showcase.title} onChange={(v) => setSc("title", v)} full /></div>
        <div className="mt-3"><Label>Link to a product (optional — powers Buy now)</Label><select value={L.showcase.productId || ""} onChange={(e) => setSc("productId", e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={{ border: `1px solid ${C.line}`, background: C.bg }}><option value="">— none —</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name || "Untitled"}</option>)}</select></div>
        <div className="mt-3"><Label>Showcase image (optional)</Label><div className="flex items-center gap-3">{L.showcase.image ? <img src={L.showcase.image} className="rounded-lg object-cover" style={{ width: 120, height: 72 }} /> : <div className="grid place-items-center rounded-lg" style={{ width: 120, height: 72, background: C.bg }}><ImageIcon size={20} color={C.line} /></div>}<button onClick={() => scRef.current?.click()} className="text-sm px-3 py-1.5 rounded-lg flex items-center gap-1.5" style={{ border: `1px solid ${C.line}` }}><Upload size={14} /> Upload</button>{L.showcase.image && <button onClick={() => setSc("image", null)} className="text-sm px-3 py-1.5 rounded-lg" style={{ color: C.danger }}>Remove</button>}<input ref={scRef} type="file" accept="image/*" hidden onChange={(e) => pickImg(e.target.files[0], (t) => setSc("image", t))} /></div></div>
      </Card>
      <button onClick={save} className="mt-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: C.ink }}>Save landing page</button>
    </div>
  );
}

/* ---------------- Settings ---------------- */
function SettingsPanel({ settings, saveSettings, flash }) {
  const [storeName, setStoreName] = useState(settings.storeName);
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp);
  const [pc, setPc] = useState(""); const [pc2, setPc2] = useState("");
  const save = async () => { await saveSettings({ ...settings, storeName, whatsapp }); flash("Settings saved"); };
  const savePc = async () => { if (pc.length < 4) return flash("Passcode too short", "warn"); if (pc !== pc2) return flash("Passcodes don't match", "warn"); await saveSettings({ ...settings, passcode: pc }); setPc(""); setPc2(""); flash("Passcode updated"); };
  return (
    <div className="max-w-xl">
      <Card title="Store"><Input label="Store name" value={storeName} onChange={setStoreName} full /><Input label="WhatsApp number (with country code, e.g. 919876543210)" value={whatsapp} onChange={setWhatsapp} full mono /><p className="text-[11px] mt-1" style={{ color: C.muted }}>This powers every “Buy now” / “Order on WhatsApp” button.</p><button onClick={save} className="mt-3 px-5 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: C.ink }}>Save</button></Card>
      <Card title="Admin passcode"><div className="grid grid-cols-2 gap-3"><Input label="New passcode" value={pc} onChange={setPc} type="password" /><Input label="Confirm" value={pc2} onChange={setPc2} type="password" /></div><button onClick={savePc} className="mt-3 px-5 py-2.5 rounded-lg text-sm font-semibold" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}>Change passcode</button></Card>
    </div>
  );
}

/* ---------------- Passcode gate ---------------- */
function PasscodeGate({ settings, onClose, onSuccess }) {
  const firstRun = !settings?.passcode;
  const [p1, setP1] = useState(""); const [p2, setP2] = useState(""); const [err, setErr] = useState("");
  const submit = () => { setErr(""); if (firstRun) { if (p1.length < 4) return setErr("Use at least 4 characters."); if (p1 !== p2) return setErr("Passcodes don't match."); onSuccess({ ...settings, passcode: p1 }); } else { if (p1 === settings.passcode) onSuccess(null); else setErr("Wrong passcode."); } };
  return (
    <Overlay onClose={onClose}><div className="rounded-2xl p-6 w-full max-w-sm" style={{ background: C.surface }}>
      <div className="grid place-items-center mx-auto rounded-xl mb-3" style={{ width: 44, height: 44, background: C.brandSoft }}><ShieldCheck size={22} color={C.ink} /></div>
      <h3 className="text-center font-bold text-lg">{firstRun ? "Set an admin passcode" : "Enter admin passcode"}</h3>
      <p className="text-center text-sm mt-1 mb-4" style={{ color: C.muted }}>{firstRun ? "Protects your inventory, vendor ledger and store settings." : "Unlock the admin dashboard."}</p>
      <input type="password" autoFocus value={p1} onChange={(e) => setP1(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !firstRun && submit()} placeholder="Passcode" className="w-full rounded-lg px-3 py-2.5 text-sm outline-none mb-2" style={{ border: `1px solid ${C.line}`, background: C.bg }} />
      {firstRun && <input type="password" value={p2} onChange={(e) => setP2(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="Confirm passcode" className="w-full rounded-lg px-3 py-2.5 text-sm outline-none mb-2" style={{ border: `1px solid ${C.line}`, background: C.bg }} />}
      {err && <div className="text-xs mb-2" style={{ color: C.danger }}>{err}</div>}
      <div className="flex gap-2 mt-2"><button onClick={onClose} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}>Cancel</button><button onClick={submit} className="flex-1 py-2.5 rounded-lg text-sm font-medium text-white" style={{ background: C.ink }}>{firstRun ? "Set & unlock" : "Unlock"}</button></div>
    </div></Overlay>
  );
}

/* ---------------- Scan / Sell (with phone camera) ---------------- */
function ScanSell({ products, onRecord, onClose }) {
  const [code, setCode] = useState(""); const [match, setMatch] = useState(null); const [q, setQ] = useState(1); const [msg, setMsg] = useState(null); const [session, setSession] = useState([]); const [camOn, setCamOn] = useState(false);
  const inputRef = useRef(); const videoRef = useRef(); const stopRef = useRef(null);
  useEffect(() => { if (!camOn) inputRef.current?.focus(); }, [match, camOn]);
  useEffect(() => () => stopCamera(), []);
  const lookup = (raw) => { const s = (raw || "").trim().toUpperCase(); if (!s) return; const p = products.find((x) => (x.barcode || x.sku || "").toUpperCase() === s); if (p) { setMatch(p); setQ(1); setMsg({ kind: "ok", text: `Found: ${p.name || raw}` }); } else { setMatch(null); setMsg({ kind: "err", text: `No product matches “${raw.trim()}”` }); } };
  const find = () => lookup(code);
  function stopCamera() { try { stopRef.current && stopRef.current(); } catch {} stopRef.current = null; setCamOn(false); }
  async function startCamera() {
    setMsg(null);
    try {
      if ("BarcodeDetector" in window) {
        const detector = new window.BarcodeDetector({ formats: ["code_39", "code_128", "ean_13", "ean_8", "upc_a", "upc_e", "qr_code"] });
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        videoRef.current.srcObject = stream; await videoRef.current.play(); setCamOn(true);
        let raf; const loop = async () => { if (!videoRef.current) return; try { const codes = await detector.detect(videoRef.current); if (codes && codes[0]) { onDetected(codes[0].rawValue); return; } } catch {} raf = requestAnimationFrame(loop); };
        raf = requestAnimationFrame(loop); stopRef.current = () => { cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); if (videoRef.current) videoRef.current.srcObject = null; };
      } else {
        const zx = await import("@zxing/browser");
        const reader = new zx.BrowserMultiFormatReader(); setCamOn(true);
        const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => { if (result) onDetected(result.getText()); });
        stopRef.current = () => controls.stop();
      }
    } catch (e) { setCamOn(false); setMsg({ kind: "err", text: "Camera unavailable in this preview. On your hosted (HTTPS) site it opens the rear camera. Use a USB scanner or type the SKU below." }); }
  }
  const onDetected = (value) => { stopCamera(); setCode(value); lookup(value); };
  const sell = (channel) => { if (!match) return; onRecord(match.id, channel, q); setSession((s) => [{ name: match.name, channel, qty: q }, ...s].slice(0, 12)); setMsg({ kind: "ok", text: `Sold ${q} × ${match.name || "item"} on ${CHANNELS.find((c) => c.id === channel).label}` }); setMatch(null); setCode(""); setTimeout(() => inputRef.current?.focus(), 50); };
  return (
    <Overlay onClose={() => { stopCamera(); onClose(); }}>
      <div className="rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" style={{ background: C.surface }}>
        <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: `1px solid ${C.line}` }}><div className="font-semibold flex items-center gap-2"><ScanLine size={18} /> Scan / Sell</div><button onClick={() => { stopCamera(); onClose(); }} className="grid place-items-center rounded-lg" style={{ width: 32, height: 32, background: C.bg }}><X size={18} color={C.ink2} /></button></div>
        <div className="p-5">
          <button onClick={() => (camOn ? stopCamera() : startCamera())} className="w-full py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 text-white mb-3" style={{ background: camOn ? C.danger : C.ink }}><Camera size={16} /> {camOn ? "Stop camera" : "Scan with camera"}</button>
          <div className="rounded-xl overflow-hidden mb-3" style={{ background: "#000", display: camOn ? "block" : "none" }}><video ref={videoRef} playsInline muted style={{ width: "100%", maxHeight: 260, objectFit: "cover" }} /><div className="text-center text-[11px] py-1.5" style={{ color: "#fff", background: "rgba(0,0,0,0.6)" }}>Point the rear camera at a barcode</div></div>
          <label className="text-xs font-semibold mb-1.5 block" style={{ color: C.ink2 }}>…or scan with a USB scanner / type the SKU, then Enter</label>
          <div className="flex gap-2"><input ref={inputRef} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && find()} placeholder="Waiting for scan…" className="flex-1 rounded-lg px-3 py-2.5 text-sm outline-none" style={{ border: `1px solid ${C.line}`, background: C.bg, ...mono }} /><button onClick={find} className="px-4 rounded-lg text-sm font-medium text-white" style={{ background: C.ink }}>Find</button></div>
          {msg && <div className="mt-3 text-sm px-3 py-2 rounded-lg flex items-start gap-2" style={{ background: msg.kind === "err" ? C.dangerSoft : C.successSoft, color: msg.kind === "err" ? C.danger : C.success }}>{msg.kind === "err" ? <AlertCircle size={15} className="mt-0.5 flex-shrink-0" /> : <CheckCircle2 size={15} className="mt-0.5 flex-shrink-0" />}<span>{msg.text}</span></div>}
          {match && (<div className="mt-4 rounded-xl p-4" style={{ border: `1px solid ${C.line}` }}>
            <div className="flex items-center gap-3 mb-3">{match.thumb ? <img src={match.thumb} className="rounded-lg object-cover" style={{ width: 48, height: 48 }} /> : <div className="grid place-items-center rounded-lg" style={{ width: 48, height: 48, background: C.bg }}><ImageIcon size={20} color={C.line} /></div>}<div className="min-w-0"><div className="font-semibold truncate">{match.name || "Untitled"}</div><div className="text-xs" style={{ color: C.muted, ...mono }}>{match.barcode || match.sku} · {qty(remaining(match))} left</div></div></div>
            <div className="flex items-center gap-2 mb-3"><span className="text-xs font-medium" style={{ color: C.ink2 }}>Quantity</span><button onClick={() => setQ((n) => Math.max(1, n - 1))} className="grid place-items-center rounded-lg" style={{ width: 30, height: 30, background: C.bg }}><Minus size={14} /></button><span className="font-bold w-8 text-center" style={mono}>{q}</span><button onClick={() => setQ((n) => n + 1)} className="grid place-items-center rounded-lg" style={{ width: 30, height: 30, background: C.bg }}><Plus size={14} /></button></div>
            <div className="text-xs font-semibold mb-1.5" style={{ color: C.ink2 }}>Where was it sold?</div>
            <div className="grid grid-cols-2 gap-2">{CHANNELS.map((ch) => <button key={ch.id} onClick={() => sell(ch.id)} className="py-2.5 rounded-lg text-sm font-semibold text-white flex items-center justify-center gap-2" style={{ background: ch.color }}><ShoppingCart size={15} /> {ch.label}</button>)}</div>
          </div>)}
          {session.length > 0 && <div className="mt-4"><div className="text-xs font-semibold mb-1.5" style={{ color: C.muted }}>This session</div><div className="flex flex-col gap-1">{session.map((s, i) => <div key={i} className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg" style={{ background: C.bg }}><span style={{ width: 7, height: 7, borderRadius: 99, background: CHANNELS.find((c) => c.id === s.channel).color }} /><span className="truncate flex-1">{s.name || "Item"}</span><span style={{ color: C.muted }}>{CHANNELS.find((c) => c.id === s.channel).label}</span><b style={mono}>×{s.qty}</b></div>)}</div></div>}
        </div>
      </div>
    </Overlay>
  );
}

/* ---------------- Admin detail ---------------- */
function AdminDetail({ product, onClose, onEdit, onDelete }) {
  const [images, setImages] = useState([]); const [confirm, setConfirm] = useState(false); const [printing, setPrinting] = useState(false);
  useEffect(() => { store.loadImages(product).then((imgs) => setImages(imgs.length ? imgs : (product.thumb ? [{ dataUrl: product.thumb, name: "image.jpg" }] : []))); }, [product.id]);
  const rem = remaining(product), paid = totalPaid(product), due = totalDue(product), cs = chan(product);
  const dl = (img) => { const a = document.createElement("a"); a.href = img.dataUrl; a.download = img.name || "image"; a.click(); };
  return (
    <Overlay onClose={onClose}>
      <div className="rounded-2xl w-full max-w-2xl max-h-[88vh] overflow-y-auto" style={{ background: C.surface }}>
        <div className="sticky top-0 flex items-center justify-between px-5 py-3.5 z-10" style={{ background: C.surface, borderBottom: `1px solid ${C.line}` }}><div className="font-semibold truncate pr-3 flex items-center gap-2">{product.name || "Untitled"}<span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium text-white" style={{ background: isActive(product) ? C.accentDeep : C.muted }}>{isActive(product) ? "Active" : "Inactive"}</span></div><div className="flex items-center gap-2"><button onClick={onEdit} className="text-sm px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5" style={{ background: C.brandSoft, color: C.ink }}><Pencil size={14} /> Edit</button><button onClick={onClose} className="grid place-items-center rounded-lg" style={{ width: 32, height: 32, background: C.bg }}><X size={18} color={C.ink2} /></button></div></div>
        <div className="p-5">
          <div className="flex gap-2 overflow-x-auto pb-2 mb-4">{images.length ? images.map((img, i) => <div key={i} className="relative flex-shrink-0"><img src={img.dataUrl} alt="" className="rounded-lg object-cover" style={{ width: 130, height: 130, border: `1px solid ${C.line}` }} /><button onClick={() => dl(img)} title="Download original" className="absolute bottom-1.5 right-1.5 grid place-items-center rounded-lg text-white" style={{ width: 28, height: 28, background: "rgba(15,15,15,0.85)" }}><Download size={14} /></button></div>) : <div className="grid place-items-center rounded-lg" style={{ width: 130, height: 130, background: C.bg }}><ImageIcon size={26} color={C.line} /></div>}</div>
          <SectionLabel icon={<Package size={14} />} text="Product details" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5"><Field k="SKU" v={product.sku} mono /><Field k="HSN code" v={product.hsn} mono /><Field k="GST" v={product.gst ? product.gst + "%" : ""} mono /><Field k="MRP" v={product.mrp ? inr(product.mrp) : ""} mono /><Field k="Compare-at" v={product.compareAt ? inr(product.compareAt) : ""} mono /><Field k="Bank settlement" v={product.bankSettlement ? inr(product.bankSettlement) : ""} mono /><Field k="In stock" v={qty(product.inventory)} mono /><Field k="Sold" v={qty(product.sold)} mono /><Field k="Remaining" v={qty(rem)} mono tint={rem <= 0 ? C.danger : rem <= 5 ? C.remain : C.ink} /><Field k="Address" v={product.address} full /></div>
          <SectionLabel icon={<BarcodeIcon size={14} />} text="Barcode" />
          <div className="rounded-xl p-4 mb-5 flex flex-col items-center gap-3" style={{ border: `1px solid ${C.line}` }}><BarcodeSVG value={product.barcode || product.sku} />{(product.barcode || product.sku) && <div className="flex items-center gap-2"><button onClick={() => downloadBarcodePNG(product.barcode || product.sku)} className="text-xs px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 text-white" style={{ background: C.ink }}><Download size={13} /> Download PNG</button><button onClick={() => setPrinting(true)} className="text-xs px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}><Printer size={13} /> Print label</button></div>}</div>
          <SectionLabel icon={<ShoppingCart size={14} />} text="Sales by channel" />
          <div className="grid grid-cols-5 gap-2 mb-5">{CHANNELS.map((ch) => <div key={ch.id} className="rounded-lg p-2 text-center" style={{ background: C.bg }}><div className="text-[9.5px] mb-0.5 flex items-center justify-center gap-1" style={{ color: C.muted }}><span style={{ width: 6, height: 6, borderRadius: 99, background: ch.color }} />{ch.label}</div><div className="font-bold" style={{ ...mono, fontSize: 14 }}>{qty(cs[ch.id])}</div></div>)}</div>
          <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${C.goldSoft}` }}>
            <div className="px-4 py-2.5 flex items-center gap-2" style={{ background: C.goldSoft }}><Receipt size={15} color={C.gold} /><span className="font-semibold text-sm" style={{ color: C.gold }}>Vendor ledger</span><span className="ml-auto text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ background: "#fff", color: C.gold }}>Admin only</span></div>
            <div className="p-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4"><Field k="Vendor name" v={product.vendor?.name} /><Field k="Bill no." v={product.vendor?.billNo} mono /><Field k="Received qty" v={qty(product.vendor?.receivedQty)} mono /><Field k="Logistics" v={product.vendor?.logisticProvider} /><Field k="Logistic amount" v={product.vendor?.logisticAmount ? inr(product.vendor.logisticAmount) : ""} mono /><Field k="Logistic bill" v={product.vendor?.logisticBill} mono /></div>
              <div className="grid grid-cols-3 gap-2 mb-4"><Money label="Bill credit" value={inr(product.vendor?.billCreditAmount)} tint={C.gold} /><Money label="Total paid" value={inr(paid)} tint={C.success} /><Money label="Remaining due" value={inr(due)} tint={due > 0 ? C.danger : C.success} /></div>
              <div className="text-xs font-semibold mb-1.5" style={{ color: C.ink2 }}>Payments</div>
              {(product.vendor?.payments || []).length === 0 ? <div className="text-xs py-3 text-center rounded-lg" style={{ background: C.bg, color: C.muted }}>No payments recorded yet.</div> : (<div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${C.line}` }}><div className="grid grid-cols-12 px-3 py-2 text-[11px] font-semibold" style={{ background: C.bg, color: C.muted }}><div className="col-span-3">Date</div><div className="col-span-4">Transaction ID</div><div className="col-span-5 text-right">Amount</div></div>{product.vendor.payments.map((pay, i) => <div key={pay.id || i} className="grid grid-cols-12 px-3 py-2 text-xs items-center" style={{ borderTop: `1px solid ${C.line}` }}><div className="col-span-3" style={mono}>{fmtDate(pay.date)}</div><div className="col-span-4 truncate" style={{ ...mono, color: C.muted }}>{pay.txnId || "—"}</div><div className="col-span-5 text-right font-semibold" style={mono}>{inr(pay.amount)}</div></div>)}</div>)}
            </div>
          </div>
          <div className="mt-5 flex justify-end">{confirm ? <div className="flex items-center gap-2"><span className="text-xs" style={{ color: C.danger }}>Delete this product?</span><button onClick={() => setConfirm(false)} className="text-xs px-3 py-1.5 rounded-lg" style={{ border: `1px solid ${C.line}` }}>Cancel</button><button onClick={onDelete} className="text-xs px-3 py-1.5 rounded-lg text-white font-medium" style={{ background: C.danger }}>Delete</button></div> : <button onClick={() => setConfirm(true)} className="text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5" style={{ color: C.danger, border: `1px solid ${C.dangerSoft}` }}><Trash2 size={13} /> Delete product</button>}</div>
        </div>
      </div>
      {printing && <PrintLabelModal product={product} onClose={() => setPrinting(false)} />}
    </Overlay>
  );
}
function Money({ label, value, tint }) { return <div className="rounded-lg p-2.5 text-center" style={{ background: C.bg }}><div className="text-[10.5px] mb-0.5" style={{ color: C.muted }}>{label}</div><div className="font-bold" style={{ ...mono, fontSize: 14, color: tint }}>{value}</div></div>; }

/* ---------------- Edit / Add ---------------- */
function EditModal({ initial, onCancel, onSave }) {
  const [p, setP] = useState(() => JSON.parse(JSON.stringify(initial)));
  const [images, setImages] = useState([]); const [busy, setBusy] = useState(false); const [tab, setTab] = useState("product"); const [err, setErr] = useState(""); const fileRef = useRef();
  useEffect(() => { store.loadImages(initial).then(setImages); }, [initial.id]);
  const setF = (k, v) => setP((s) => ({ ...s, [k]: v })); const setV = (k, v) => setP((s) => ({ ...s, vendor: { ...s.vendor, [k]: v } }));
  const addImages = async (files) => { const arr = Array.from(files).slice(0, 8); const added = []; for (const f of arr) { try { const dataUrl = await fileToDataURL(f); added.push({ id: uid(), name: f.name, type: f.type, dataUrl }); } catch {} } setImages((cur) => [...cur, ...added].slice(0, 10)); };
  const addPayment = () => setV("payments", [...(p.vendor.payments || []), { id: uid(), amount: "", date: today(), txnId: "" }]);
  const setPayment = (id, k, v) => setV("payments", p.vendor.payments.map((x) => (x.id === id ? { ...x, [k]: v } : x)));
  const delPayment = (id) => setV("payments", p.vendor.payments.filter((x) => x.id !== id));
  const submit = async () => { if (!p.name.trim()) { setTab("product"); return setErr("Product name is required."); } setErr(""); setBusy(true); await onSave(p, images); setBusy(false); };
  const paid = totalPaid(p), due = totalDue(p), active = isActive(p);
  return (
    <Overlay onClose={onCancel}>
      <div className="rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col" style={{ background: C.surface }}>
        <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: `1px solid ${C.line}` }}><div className="font-semibold">{initial.name ? "Edit product" : "Add product"}</div><button onClick={onCancel} className="grid place-items-center rounded-lg" style={{ width: 32, height: 32, background: C.bg }}><X size={18} color={C.ink2} /></button></div>
        <div className="flex gap-1 px-5 pt-3">{[["product", "Product", <Package size={14} />], ["vendor", "Vendor ledger", <Receipt size={14} />]].map(([id, lbl, ic]) => <button key={id} onClick={() => setTab(id)} className="px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5" style={tab === id ? { background: id === "vendor" ? C.goldSoft : C.brandSoft, color: id === "vendor" ? C.gold : C.ink } : { color: C.muted }}>{ic} {lbl}</button>)}</div>
        <div className="p-5 overflow-y-auto flex-1">
          {tab === "product" ? (<>
            <div className="mb-4"><Label>Product images <span style={{ fontWeight: 400, color: C.muted }}>· full quality</span></Label><div className="flex gap-2 flex-wrap">{images.map((img, i) => <div key={i} className="relative"><img src={img.dataUrl} className="rounded-lg object-cover" style={{ width: 76, height: 76, border: `1px solid ${C.line}` }} /><button onClick={() => setImages(images.filter((_, j) => j !== i))} className="absolute -top-1.5 -right-1.5 grid place-items-center rounded-full text-white" style={{ width: 20, height: 20, background: C.danger }}><X size={12} /></button></div>)}{images.length < 10 && <button onClick={() => fileRef.current?.click()} className="grid place-items-center rounded-lg" style={{ width: 76, height: 76, border: `1px dashed ${C.line}`, background: C.bg, color: C.muted }}><Upload size={18} /></button>}<input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addImages(e.target.files)} /></div><p className="text-[11px] mt-1.5" style={{ color: C.muted }}>Originals kept uncompressed & downloadable. Max ~3.5MB each in this preview.</p></div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Product name *" value={p.name} onChange={(v) => setF("name", v)} full />
              <Input label="Subtitle (e.g. Men's Sneakers)" value={p.subtitle} onChange={(v) => setF("subtitle", v)} full />
              <Input label="Description" value={p.description} onChange={(v) => setF("description", v)} full textarea />
              <Input label="SKU" value={p.sku} onChange={(v) => setF("sku", v)} mono />
              <Input label="Barcode value (defaults to SKU)" value={p.barcode} onChange={(v) => setF("barcode", v)} mono />
              <Input label="HSN code" value={p.hsn} onChange={(v) => setF("hsn", v)} mono />
              <Input label="MRP / selling price (₹)" value={p.mrp} onChange={(v) => setF("mrp", v)} type="number" mono />
              <Input label="Compare-at price (₹, optional)" value={p.compareAt} onChange={(v) => setF("compareAt", v)} type="number" mono />
              <Input label="GST (%)" value={p.gst} onChange={(v) => setF("gst", v)} type="number" mono />
              <Input label="Bank settlement (₹)" value={p.bankSettlement} onChange={(v) => setF("bankSettlement", v)} type="number" mono />
              <Input label="Inventory count" value={p.inventory} onChange={(v) => setF("inventory", v)} type="number" mono />
              <Input label="Sold items" value={p.sold} onChange={(v) => setF("sold", v)} type="number" mono />
              <div className="col-span-2 rounded-lg px-3 py-2 flex items-center justify-between text-sm" style={{ background: C.bg }}><span style={{ color: C.muted }}>Remaining (auto)</span><span className="font-bold" style={{ ...mono, color: remaining(p) <= 0 ? C.danger : C.ink }}>{qty(remaining(p))}{remaining(p) <= 0 && " · out of stock"}</span></div>
              <Input label="Sizes (comma separated, optional)" value={p.sizes} onChange={(v) => setF("sizes", v)} full />
              <Input label="Colors (comma separated, optional)" value={p.colors} onChange={(v) => setF("colors", v)} full />
              <Input label="Rating (0–5, optional)" value={p.rating} onChange={(v) => setF("rating", v)} type="number" mono />
              <Input label="Reviews count (optional)" value={p.reviews} onChange={(v) => setF("reviews", v)} type="number" mono />
              <Input label="Address" value={p.address} onChange={(v) => setF("address", v)} full textarea />
              <div className="col-span-2 flex items-center gap-4 pt-1 flex-wrap"><div className="flex items-center gap-2"><Label style={{ margin: 0 }}>Status</Label><div className="flex rounded-lg overflow-hidden" style={{ border: `1px solid ${C.line}` }}><button onClick={() => setF("status", "active")} className="px-3 py-1.5 text-sm font-medium" style={active ? { background: C.accentDeep, color: "#fff" } : { color: C.muted }}>Active</button><button onClick={() => setF("status", "inactive")} className="px-3 py-1.5 text-sm font-medium" style={!active ? { background: C.muted, color: "#fff" } : { color: C.muted }}>Inactive</button></div></div><Toggle label="Best seller" on={!!p.bestSeller} onChange={(v) => setF("bestSeller", v)} /></div>
              <p className="col-span-2 text-[11px]" style={{ color: C.muted }}>Inactive products are hidden from the storefront. Out-of-stock (remaining ≤ 0) products stay visible but show “Out of stock”.</p>
            </div>
            {(p.barcode || p.sku) && <div className="mt-4 rounded-xl p-3 flex flex-col items-center gap-2" style={{ background: C.bg }}><div className="text-[11px] font-medium self-start" style={{ color: C.muted }}>Barcode preview</div><BarcodeSVG value={p.barcode || p.sku} /></div>}
          </>) : (<>
            <div className="rounded-lg px-3 py-2 mb-4 flex items-center gap-2 text-xs" style={{ background: C.goldSoft, color: C.gold }}><Lock size={13} /> Everything on this tab stays in the admin area only.</div>
            <div className="grid grid-cols-2 gap-3"><Input label="Vendor name" value={p.vendor.name} onChange={(v) => setV("name", v)} full /><Input label="Vendor bill no." value={p.vendor.billNo} onChange={(v) => setV("billNo", v)} mono /><Input label="Products received (qty)" value={p.vendor.receivedQty} onChange={(v) => setV("receivedQty", v)} type="number" mono /><Input label="Logistics provider" value={p.vendor.logisticProvider} onChange={(v) => setV("logisticProvider", v)} /><Input label="Logistic amount (₹)" value={p.vendor.logisticAmount} onChange={(v) => setV("logisticAmount", v)} type="number" mono /><Input label="Logistic bill no." value={p.vendor.logisticBill} onChange={(v) => setV("logisticBill", v)} mono /><Input label="Bill credit amount (₹)" value={p.vendor.billCreditAmount} onChange={(v) => setV("billCreditAmount", v)} type="number" mono full /></div>
            <div className="flex items-center justify-between mt-5 mb-2"><Label style={{ margin: 0 }}>Payments (amount · date · transaction id)</Label><button onClick={addPayment} className="text-xs px-2.5 py-1 rounded-lg font-medium flex items-center gap-1" style={{ background: C.goldSoft, color: C.gold }}><Plus size={13} /> Add payment</button></div>
            {(p.vendor.payments || []).length === 0 && <div className="text-xs py-3 text-center rounded-lg" style={{ background: C.bg, color: C.muted }}>No payments yet.</div>}
            <div className="flex flex-col gap-2">{(p.vendor.payments || []).map((pay) => <div key={pay.id} className="grid grid-cols-12 gap-2 items-center"><input type="number" placeholder="Amount" value={pay.amount} onChange={(e) => setPayment(pay.id, "amount", e.target.value)} className="col-span-3 rounded-lg px-2 py-2 text-sm outline-none" style={{ border: `1px solid ${C.line}`, ...mono }} /><input type="date" value={pay.date} onChange={(e) => setPayment(pay.id, "date", e.target.value)} className="col-span-4 rounded-lg px-2 py-2 text-sm outline-none" style={{ border: `1px solid ${C.line}`, ...mono }} /><input placeholder="Txn ID" value={pay.txnId} onChange={(e) => setPayment(pay.id, "txnId", e.target.value)} className="col-span-4 rounded-lg px-2 py-2 text-sm outline-none" style={{ border: `1px solid ${C.line}`, ...mono }} /><button onClick={() => delPayment(pay.id)} className="col-span-1 grid place-items-center rounded-lg py-2" style={{ background: C.dangerSoft, color: C.danger }}><Trash2 size={14} /></button></div>)}</div>
            <div className="grid grid-cols-3 gap-2 mt-4"><Money label="Bill credit" value={inr(p.vendor.billCreditAmount)} tint={C.gold} /><Money label="Total paid" value={inr(paid)} tint={C.success} /><Money label="Remaining due" value={inr(due)} tint={due > 0 ? C.danger : C.success} /></div>
          </>)}
          {err && <div className="text-xs mt-3" style={{ color: C.danger }}>{err}</div>}
        </div>
        <div className="flex gap-2 px-5 py-3.5" style={{ borderTop: `1px solid ${C.line}` }}><button onClick={onCancel} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}>Cancel</button><button onClick={submit} disabled={busy} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: C.ink, opacity: busy ? 0.6 : 1 }}>{busy ? "Saving…" : "Save product"}</button></div>
      </div>
    </Overlay>
  );
}

/* ---------------- blocks ---------------- */
function Overlay({ children, onClose }) { return <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5" style={{ background: "rgba(15,15,15,0.5)" }} onClick={onClose}><div onClick={(e) => e.stopPropagation()} className="w-full flex justify-center">{children}</div></div>; }
function SectionLabel({ icon, text }) { return <div className="flex items-center gap-1.5 mb-2.5 text-xs font-semibold uppercase tracking-wide" style={{ color: C.muted }}>{icon}{text}</div>; }
function Field({ k, v, mono: m, full, tint }) { return <div className={full ? "col-span-2 sm:col-span-3" : ""}><div className="text-[11px] mb-0.5" style={{ color: C.muted }}>{k}</div><div className="text-sm font-medium" style={{ ...(m ? mono : {}), color: tint || C.ink, wordBreak: "break-word" }}>{v || "—"}</div></div>; }
function Label({ children, style }) { return <div className="text-xs font-semibold mb-1.5" style={{ color: C.ink2, ...style }}>{children}</div>; }
function Card({ title, children }) { return <div className="rounded-xl p-4 mb-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}><div className="font-semibold text-sm mb-3">{title}</div>{children}</div>; }
function Toggle({ label, on, onChange }) { return <button onClick={() => onChange(!on)} className="flex items-center gap-2 text-sm"><span className="rounded-full transition-colors" style={{ width: 38, height: 22, background: on ? C.ink : C.line, position: "relative" }}><span style={{ position: "absolute", top: 2, left: on ? 18 : 2, width: 18, height: 18, borderRadius: 99, background: "#fff", transition: "left .15s" }} /></span><span style={{ color: C.ink2, fontWeight: 500 }}>{label}</span></button>; }
function Input({ label, value, onChange, type = "text", mono: m, full, textarea }) { return <div className={full ? "col-span-2" : ""}><Label>{label}</Label>{textarea ? <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2} className="w-full rounded-lg px-3 py-2 text-sm outline-none resize-none" style={{ border: `1px solid ${C.line}`, background: C.bg }} /> : <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={{ border: `1px solid ${C.line}`, background: C.bg, ...(m ? mono : {}) }} />}</div>; }
