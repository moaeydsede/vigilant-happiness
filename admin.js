import { firebaseConfig, ADMIN_UID } from "./firebase-config.js";
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, getDocs, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js";

const $ = (id)=>document.getElementById(id);

function safeInit(){
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  return { app, db:getFirestore(app), auth:getAuth(app), storage:getStorage(app) };
}
const { db, auth, storage } = safeInit();

function toast(msg){
  const t=$("toast"); t.textContent=msg; t.classList.add("show");
  setTimeout(()=>t.classList.remove("show"), 2200);
}

function escapeHtml(s){
  return (s||"").toString()
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

let editingId = null;
let products = [];

async function load(){
  $("status").innerHTML = `<span class="badge">تحميل...</span>`;
  const qy = query(collection(db,"products"), orderBy("createdAt","desc"));
  const snap = await getDocs(qy);
  products = snap.docs.map(d=>({id:d.id, ...d.data()}));
  render();
  $("status").innerHTML = `<span class="badge">عدد المنتجات: <b>${products.length}</b></span>`;
}

function render(){
  const tbody = $("tbody");
  tbody.innerHTML = "";
  for(const p of products){
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(p.name||"")}</td>
      <td>${escapeHtml(p.model||"")}</td>
      <td>${escapeHtml(p.category||"")}</td>
      <td>${Number(p.priceRetail||0)}</td>
      <td style="display:flex;gap:6px;justify-content:flex-start">
        <button class="btn2" data-edit="${p.id}">تعديل</button>
        <button class="btn2" data-del="${p.id}" style="border-color: rgba(255,107,107,.35);">حذف</button>
      </td>
    `;
    tbody.appendChild(tr);
  }

  tbody.querySelectorAll("button[data-edit]").forEach(b=>b.addEventListener("click", ()=>{
    const id=b.getAttribute("data-edit");
    const p=products.find(x=>x.id===id);
    if(!p) return;
    editingId=id;
    $("pName").value=p.name||"";
    $("pModel").value=p.model||"";
    $("pCategory").value=p.category||"";
    $("pPriceRetail").value=Number(p.priceRetail||0);
    $("pImageUrl").value=p.imageUrl||"";
    $("formTitle").textContent="تعديل منتج";
    toast("تم تحميل البيانات للتعديل");
    window.scrollTo({top:0, behavior:"smooth"});
  }));

  tbody.querySelectorAll("button[data-del]").forEach(b=>b.addEventListener("click", async ()=>{
    const id=b.getAttribute("data-del");
    if(!confirm("تأكيد الحذف؟")) return;
    await deleteDoc(doc(db,"products",id));
    toast("تم الحذف");
    await load();
  }));
}

async function uploadImageIfAny(){
  const file = $("pImageFile").files?.[0];
  if(!file) return null;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
  const path = `products/${Date.now()}_${safeName}`;
  const r = ref(storage, path);
  await uploadBytes(r, file, { contentType: file.type });
  const url = await getDownloadURL(r);
  return url;
}

function resetForm(){
  editingId=null;
  $("pName").value="";
  $("pModel").value="";
  $("pCategory").value="";
  $("pPriceRetail").value="";
  $("pImageUrl").value="";
  $("pImageFile").value="";
  $("formTitle").textContent="إضافة منتج";
}

$("save").addEventListener("click", async ()=>{
  const name=$("pName").value.trim();
  const model=$("pModel").value.trim();
  const category=$("pCategory").value.trim();
  const priceRetail=Number($("pPriceRetail").value||0);
  let imageUrl=$("pImageUrl").value.trim();

  if(!name || !model){ toast("الاسم والموديل مطلوبين"); return; }
  if(priceRetail < 0){ toast("السعر غير صحيح"); return; }

  try{
    const uploaded = await uploadImageIfAny().catch(e=>{
      console.warn("Upload failed:", e);
      toast("تعذر رفع الصورة - أكملنا بدون رفع");
      return null;
    });
    if(uploaded) imageUrl = uploaded;

    const data = { name, model, category, priceRetail, imageUrl, updatedAt: serverTimestamp() };

    if(editingId){
      await updateDoc(doc(db,"products",editingId), data);
      toast("تم التعديل ✅");
    }else{
      await addDoc(collection(db,"products"), { ...data, createdAt: serverTimestamp() });
      toast("تمت الإضافة ✅");
    }
    resetForm();
    await load();
  }catch(e){
    console.error(e);
    toast("فشل الحفظ (تحقق من Rules والأدمن)");
  }
});

$("cancel").addEventListener("click", ()=>{
  resetForm();
  toast("تم الإلغاء");
});

// ===== Export/Import CSV (Excel friendly) =====
$("exportCsv").addEventListener("click", ()=>{
  const header = ["name","model","category","priceRetail","imageUrl"];
  const rows = products.map(p=>header.map(k=>String(p[k]??"")).map(v=>v.replaceAll('"','""')));
  const csv = [header.join(","), ...rows.map(r=>r.map(v=>`"${v}"`).join(","))].join("\n");
  const blob = new Blob([csv], {type:"text/csv;charset=utf-8"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download="products.csv";
  a.click();
  URL.revokeObjectURL(a.href);
});

$("importCsv").addEventListener("change", async (e)=>{
  const file = e.target.files?.[0];
  if(!file) return;
  const text = await file.text();
  const lines = text.split(/\r?\n/).filter(Boolean);
  if(lines.length<2){ toast("ملف CSV فارغ"); return; }
  const header = lines[0].split(",").map(x=>x.trim().replaceAll('"',""));
  const idx = (k)=>header.indexOf(k);

  const addList = [];
  for(let i=1;i<lines.length;i++){
    const line=lines[i];
    const cols = parseCsvLine(line);
    const obj = {
      name: cols[idx("name")]||"",
      model: cols[idx("model")]||"",
      category: cols[idx("category")]||"",
      priceRetail: Number(cols[idx("priceRetail")]||0),
      imageUrl: cols[idx("imageUrl")]||""
    };
    if(!obj.name || !obj.model) continue;
    addList.push(obj);
  }

  if(!addList.length){ toast("لا توجد بيانات صالحة"); return; }
  if(!confirm(`سيتم إضافة ${addList.length} منتج. متابعة؟`)) return;

  for(const p of addList){
    await addDoc(collection(db,"products"), { ...p, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  }
  toast("تم الاستيراد ✅");
  await load();
  e.target.value="";
});

function parseCsvLine(line){
  // minimal CSV parser for quoted values
  const out=[];
  let cur="", inQ=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(ch === '"' ){
      if(inQ && line[i+1]==='"'){ cur+='"'; i++; }
      else inQ=!inQ;
    }else if(ch===',' && !inQ){
      out.push(cur); cur="";
    }else{
      cur+=ch;
    }
  }
  out.push(cur);
  return out.map(s=>s.trim());
}

// ===== Auth =====
$("login").addEventListener("click", async ()=>{
  const provider = new GoogleAuthProvider();
  await signInWithPopup(auth, provider);
});
$("logout").addEventListener("click", async ()=>{
  await signOut(auth);
});

onAuthStateChanged(auth, async (user)=>{
  if(!user){
    $("who").textContent="غير مسجل";
    $("lock").style.display="block";
    $("panel").style.display="none";
    return;
  }
  const isAdmin = user.uid === ADMIN_UID;
  $("who").textContent = `${user.displayName||"مستخدم"} • ${user.email||""}`;
  if(!isAdmin){
    $("lock").style.display="block";
    $("lock").innerHTML = `<div class="notice">هذا الحساب ليس أدمن. UID الحالي: <b>${escapeHtml(user.uid)}</b></div>`;
    $("panel").style.display="none";
    return;
  }
  $("lock").style.display="none";
  $("panel").style.display="block";
  await load();
});
