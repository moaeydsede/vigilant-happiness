// App logic for storefront
import { firebaseConfig, ADMIN_UID } from "./firebase-config.js";
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getFirestore, collection, getDocs, query, orderBy, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

const $ = (id) => document.getElementById(id);

function toast(msg){
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(()=>t.classList.remove("show"), 2200);
}

function safeInit(){
  try{
    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    const db = getFirestore(app);
    const auth = getAuth(app);
    return { app, db, auth };
  }catch(e){
    console.error(e);
    $("status").innerHTML = `<div class="notice">حدث خطأ في تهيئة Firebase: <b>${e?.message ?? e}</b></div>`;
    throw e;
  }
}

const { db, auth } = safeInit();

// ===== Cart (localStorage) =====
const CART_KEY = "joodkids_cart_v1";
function readCart(){
  try{ return JSON.parse(localStorage.getItem(CART_KEY) || "[]"); }catch{ return []; }
}
function writeCart(items){
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  renderCart();
}
function cartCount(items){ return items.reduce((s,i)=>s+(i.qty||0),0); }
function cartTotal(items){ return items.reduce((s,i)=>s+(i.qty||0)*(i.priceRetail||0),0); }

// ===== Products state =====
let allProducts = [];
let categories = [];

function money(n){
  const v = Number(n||0);
  return v.toLocaleString("ar-EG") + " ج";
}

function normalize(str){ return (str||"").toString().trim().toLowerCase(); }

function renderProducts(){
  const q = normalize($("search").value);
  const cat = $("category").value;

  const list = allProducts.filter(p=>{
    const okQ = !q || normalize(p.name).includes(q) || normalize(p.model).includes(q);
    const okC = (cat==="all") || (p.category===cat);
    return okQ && okC;
  });

  const grid = $("grid");
  grid.innerHTML = "";
  if(!list.length){
    grid.innerHTML = `<div class="notice" style="grid-column:1/-1">لا توجد منتجات مطابقة.</div>`;
    return;
  }
  for(const p of list){
    const card = document.createElement("div");
    card.className = "card";
    const img = p.imageUrl ? `<img src="${p.imageUrl}" alt="">` : `<div class="muted">بدون صورة</div>`;
    card.innerHTML = `
      <div class="img">${img}</div>
      <div class="body">
        <p class="title">${escapeHtml(p.name||"")}</p>
        <div class="meta">
          <span class="pill">موديل: ${escapeHtml(p.model||"-")}</span>
          <span class="price">${money(p.priceRetail)}</span>
        </div>
        <div class="meta" style="margin-top:8px">
          <span class="muted">${escapeHtml(p.category||"")}</span>
          <button class="btn" data-add="${p.id}">إضافة للسلة</button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  }

  grid.querySelectorAll("button[data-add]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const id = btn.getAttribute("data-add");
      const p = allProducts.find(x=>x.id===id);
      if(!p) return;
      const cart = readCart();
      const idx = cart.findIndex(i=>i.id===id);
      if(idx>=0) cart[idx].qty += 1;
      else cart.push({ id:p.id, name:p.name, model:p.model, imageUrl:p.imageUrl||"", priceRetail:Number(p.priceRetail||0), qty:1 });
      writeCart(cart);
      toast("تمت الإضافة ✅");
    });
  });
}

function renderCart(){
  const items = readCart();
  $("cartCount").textContent = cartCount(items);
  $("cartTotal").textContent = money(cartTotal(items));
  $("cartBtnCount").textContent = cartCount(items);

  const box = $("cartItems");
  box.innerHTML = "";
  if(!items.length){
    box.innerHTML = `<div class="notice">السلة فارغة.</div>`;
    return;
  }

  for(const it of items){
    const row = document.createElement("div");
    row.className = "cartitem";
    row.innerHTML = `
      ${it.imageUrl ? `<img src="${it.imageUrl}" alt="">` : `<img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect width='100' height='100' fill='%23111b2e'/%3E%3Ctext x='50' y='55' font-size='14' text-anchor='middle' fill='%238aa0c7'%3ENo%20Image%3C/text%3E%3C/svg%3E">`}
      <div class="grow">
        <div style="font-weight:800">${escapeHtml(it.name||"")}</div>
        <div class="muted">موديل: ${escapeHtml(it.model||"-")} • ${money(it.priceRetail)}</div>
      </div>
      <div class="qty">
        <button class="btn2" data-dec="${it.id}">-</button>
        <span style="min-width:22px;text-align:center">${it.qty}</span>
        <button class="btn2" data-inc="${it.id}">+</button>
      </div>
    `;
    box.appendChild(row);
  }

  box.querySelectorAll("button[data-inc]").forEach(b=>b.addEventListener("click", ()=>{
    const id=b.getAttribute("data-inc");
    const cart=readCart();
    const i=cart.find(x=>x.id===id);
    if(i){ i.qty+=1; writeCart(cart); }
  }));
  box.querySelectorAll("button[data-dec]").forEach(b=>b.addEventListener("click", ()=>{
    const id=b.getAttribute("data-dec");
    const cart=readCart();
    const i=cart.find(x=>x.id===id);
    if(i){
      i.qty-=1;
      const next=cart.filter(x=>x.qty>0);
      writeCart(next);
    }
  }));
}

function escapeHtml(s){
  return (s||"").toString()
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

// ===== Drawer controls =====
$("openCart").addEventListener("click", ()=>{
  $("drawer").classList.add("open");
  renderCart();
});
$("closeCart").addEventListener("click", ()=> $("drawer").classList.remove("open"));
$("backdrop").addEventListener("click", ()=> $("drawer").classList.remove("open"));

$("clearCart").addEventListener("click", ()=>{
  writeCart([]);
  toast("تم تفريغ السلة");
});

// ===== Checkout =====
$("checkout").addEventListener("click", async ()=>{
  const items = readCart();
  if(!items.length){ toast("السلة فارغة"); return; }

  const name = $("cName").value.trim();
  const phone = $("cPhone").value.trim();
  const address = $("cAddress").value.trim();
  const notes = $("cNotes").value.trim();

  if(!name || !phone){
    toast("اكتب الاسم ورقم الهاتف");
    return;
  }

  const total = cartTotal(items);
  const order = {
    customer: { name, phone, address, notes },
    items,
    total,
    status: "new",
    createdAt: serverTimestamp()
  };

  try{
    await addDoc(collection(db, "orders"), order);
  }catch(e){
    console.error(e);
    toast("تعذر حفظ الطلب (Firestore)");
    // نكمل للواتس حتى لو فشل الحفظ
  }

  // WhatsApp message
  const lines = [];
  lines.push("طلب جديد ✅");
  lines.push(`الاسم: ${name}`);
  lines.push(`الهاتف: ${phone}`);
  if(address) lines.push(`العنوان: ${address}`);
  if(notes) lines.push(`ملاحظات: ${notes}`);
  lines.push("—");
  for(const it of items){
    lines.push(`${it.name} (موديل ${it.model}) ×${it.qty} = ${money(it.qty*it.priceRetail)}`);
  }
  lines.push("—");
  lines.push(`الإجمالي: ${money(total)}`);

  const msg = encodeURIComponent(lines.join("\n"));

  // ✅ ضع رقم واتساب الاستلام هنا بصيغة دولية مثل: 201155590838
  const WHATSAPP_NUMBER = $("whNumber").value.trim() || "201155590838";
  const wa = `https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`;

  window.open(wa, "_blank");
  writeCart([]);
  $("drawer").classList.remove("open");
  toast("تم إرسال الطلب إلى واتساب");
});

// ===== Load products =====
async function loadProducts(){
  $("status").innerHTML = `<span class="badge">جاري تحميل المنتجات...</span>`;
  try{
    const qy = query(collection(db,"products"), orderBy("createdAt","desc"));
    const snap = await getDocs(qy);
    allProducts = snap.docs.map(d=>({ id:d.id, ...d.data() }));
    categories = Array.from(new Set(allProducts.map(p=>p.category).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"ar"));
    renderCategory();
    renderProducts();
    renderCart();
    $("status").innerHTML = `<span class="badge">عدد المنتجات: <b>${allProducts.length}</b></span>`;
  }catch(e){
    console.error(e);
    $("status").innerHTML = `<div class="notice">تعذر تحميل المنتجات. تأكد من:
      <ol style="margin:8px 0 0">
        <li>قواعد Firestore تسمح بالقراءة من products</li>
        <li>تم إنشاء Collection باسم products</li>
        <li>لا تفتح المشروع من file:// بل من GitHub Pages أو سيرفر</li>
      </ol>
      <div class="muted" style="margin-top:6px">الخطأ: ${escapeHtml(e?.message ?? e)}</div>
    </div>`;
  }
}

function renderCategory(){
  const sel = $("category");
  const prev = sel.value || "all";
  sel.innerHTML = `<option value="all">كل الأقسام</option>` + categories.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  sel.value = categories.includes(prev) ? prev : "all";
}

$("search").addEventListener("input", ()=> renderProducts());
$("category").addEventListener("change", ()=> renderProducts());

// ===== Admin link visibility =====
onAuthStateChanged(auth, (user)=>{
  const isAdmin = user && user.uid === ADMIN_UID;
  $("adminLink").style.display = isAdmin ? "inline-flex" : "none";
});

// ===== PWA =====
if("serviceWorker" in navigator){
  window.addEventListener("load", ()=>{
    navigator.serviceWorker.register("./sw.js").catch(()=>{});
  });
}

// Startup
loadProducts();
