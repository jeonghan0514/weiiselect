  import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
  import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, sendPasswordResetEmail } 
    from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
  import { getDatabase, ref, push, onValue, remove, update } 
    from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

  const firebaseConfig = {
    apiKey: "AIzaSyBgm9M8aCSJH8iOf1_X-ZKSX4k9iiSyX1U",
    authDomain: "weiiselect.firebaseapp.com",
    databaseURL: "https://weiiselect-default-rtdb.firebaseio.com",
    projectId: "weiiselect",
    storageBucket: "weiiselect.firebasestorage.app",
    messagingSenderId: "379762570674",
    appId: "1:379762570674:web:2d45f355e153381ff060ab",
    measurementId: "G-MTYYGM67Y9"
  };

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getDatabase(app);
  const productsRef = ref(db, 'products');

  let currentProducts = [];
  let editingKey = null;

  function formatMoney(num) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    return Number(num).toLocaleString('en-US');
  }

  const gachaponTable = {
    100: 40, 200: 70, 300: 100, 400: 130, 500: 160,
    600: 200, 700: 220, 800: 250, 1000: 300, 2000: 580
  };

  const typeMap = {
    merch: { name: '商品', icon: '🛍️', catClass: 'cat-merch', color: '#90CAF9' },
    custom: { name: '商品', icon: '🌸', catClass: 'cat-merch', color: '#90CAF9' },
    gachapon: { name: '扭蛋', icon: '🎰', catClass: 'cat-gachapon', color: '#A5D6A7' },
    ichiban: { name: '一番賞', icon: '🎟️', catClass: 'cat-ichiban', color: '#FFCC80' }
  };

  window.setBuyer = function(name) { document.getElementById('buyer').value = name; };

  window.onTypeChange = function(prefix = '') {
    const type = document.getElementById(prefix + 'type').value;
    document.getElementById(prefix + 'customPriceGroup').style.display = (type === 'custom') ? 'block' : 'none';

    if (type === 'gachapon') {
      document.getElementById(prefix + 'payMethod').value = 'cash';
      onPayMethodChange(prefix);
    }
    calcPrice(prefix);
  };

  window.onPayMethodChange = function(prefix = '') {
    const method = document.getElementById(prefix + 'payMethod').value;
    document.getElementById(prefix + 'cardInputBlock').style.display = (method === 'card') ? 'block' : 'none';
    document.getElementById(prefix + 'cashInputBlock').style.display = (method === 'cash') ? 'block' : 'none';
    calcPrice(prefix);
  };

  window.calcPrice = function(prefix = '') {
    const type = document.getElementById(prefix + 'type').value;
    const singleJpy = Number(document.getElementById(prefix + 'priceJpy').value) || 0;
    const qty = Math.max(1, Number(document.getElementById(prefix + 'qty').value) || 1);
    const extraFee = Number(document.getElementById(prefix + 'extraFee').value) || 0;
    const payMethod = document.getElementById(prefix + 'payMethod').value;

    const totalJpy = singleJpy * qty;

    let baseSingleTwd = 0;
    if (type === 'gachapon') {
      baseSingleTwd = gachaponTable[singleJpy] || Math.ceil(singleJpy * 0.27);
    } else if (type === 'custom') {
      baseSingleTwd = Number(document.getElementById(prefix + 'customTwd').value) || 0;
    } else {
      baseSingleTwd = Math.ceil(singleJpy * 0.27);
    }

    const twd = (baseSingleTwd * qty) + extraFee;

    let costTwd = 0;
    if (payMethod === 'card') {
      const cardInput = document.getElementById(prefix + 'cardTwdInput');
      const rawCardTwd = Number(cardInput.value) || 0;
      costTwd = rawCardTwd > 0 ? Math.ceil(rawCardTwd * 1.015) : 0;
    } else {
      costTwd = Math.ceil(totalJpy * 0.2);
    }

    const profitTwd = twd - costTwd;

    document.getElementById(prefix + 'priceTwd').innerText = `NT$ ${formatMoney(twd)}`;
    document.getElementById(prefix + 'costTwd').innerText = `NT$ ${formatMoney(costTwd)}`;
    document.getElementById(prefix + 'profitTwd').innerText = `NT$ ${formatMoney(profitTwd)}`;

    return { twd, costTwd, profitTwd, extraFee, qty, singleJpy, baseSingleTwd };
  };

  window.submitProduct = async function() {
    if (!canWrite()) return;
    const purchaseDate = document.getElementById('purchaseDate').value;
    const payer = document.getElementById('payer').value.trim();
    const buyer = document.getElementById('buyer').value.trim();
    const title = document.getElementById('title').value.trim();
    const priceJpy = Number(document.getElementById('priceJpy').value) || 0;
    const qty = Math.max(1, Number(document.getElementById('qty').value) || 1);
    const type = document.getElementById('type').value;
    const payMethod = document.getElementById('payMethod').value;
    const cardTwdInput = document.getElementById('cardTwdInput').value;
    const customTwd = document.getElementById('customTwd').value;
    const { twd, costTwd, profitTwd, extraFee, baseSingleTwd } = window.calcPrice('');

    if (!buyer || !title || !payer || !purchaseDate) {
      alert('請填寫購買日期、代墊人、購買人及商品名稱！');
      return;
    }

    const btn = document.getElementById('submitBtn');
    btn.disabled = true;

    try {
      await push(productsRef, {
        purchaseDate, payer, buyer, title, type, priceJpy, qty, payMethod, extraFee,
        cardTwdInput, customTwd, baseSingleTwd,
        priceTwd: twd, costTwd: costTwd, profitTwd: profitTwd,
        createdAt: Date.now()
      });

      document.getElementById('title').value = '';
      document.getElementById('priceJpy').value = '';
      document.getElementById('qty').value = '1';
      document.getElementById('customTwd').value = '';
      document.getElementById('extraFee').value = '';
      document.getElementById('cardTwdInput').value = '';
      window.calcPrice('');
      alert('紀錄新增成功！');
    } catch (e) {
      console.error(e);
      alert('儲存失敗！');
    } finally {
      btn.disabled = false;
    }
  };

  window.editProductModal = function(key) {
    const item = currentProducts.find(p => p.key === key);
    if (!item) return;

    editingKey = key;

    document.getElementById('m_purchaseDate').value = item.purchaseDate || '';
    document.getElementById('m_payer').value = item.payer || '一修';
    document.getElementById('m_buyer').value = item.buyer || '';
    document.getElementById('m_title').value = item.title || '';
    document.getElementById('m_type').value = item.type || 'merch';
    document.getElementById('m_priceJpy').value = item.priceJpy || '';
    document.getElementById('m_qty').value = item.qty || 1;
    document.getElementById('m_customTwd').value = item.customTwd || '';
    document.getElementById('m_extraFee').value = item.extraFee || '';
    document.getElementById('m_payMethod').value = item.payMethod || 'card';
    document.getElementById('m_cardTwdInput').value = item.cardTwdInput || '';

    document.getElementById('m_customPriceGroup').style.display = (item.type === 'custom') ? 'block' : 'none';
    onPayMethodChange('m_');
    calcPrice('m_');

    document.getElementById('editModal').style.display = 'flex';
  };

  window.closeEditModal = function() {
    editingKey = null;
    document.getElementById('editModal').style.display = 'none';
  };

  window.closeImgModal = function() {
    document.getElementById('imgPreviewModal').style.display = 'none';
  };

  window.saveModalEdit = async function() {
    if (!editingKey || !canWrite()) return;
    const saveBtn = document.getElementById('editSaveBtn');
    if (saveBtn.disabled) return;

    const purchaseDate = document.getElementById('m_purchaseDate').value;
    const payer = document.getElementById('m_payer').value.trim();
    const buyer = document.getElementById('m_buyer').value.trim();
    const title = document.getElementById('m_title').value.trim();
    const priceJpy = Number(document.getElementById('m_priceJpy').value) || 0;
    const qty = Math.max(1, Number(document.getElementById('m_qty').value) || 1);
    const type = document.getElementById('m_type').value;
    const payMethod = document.getElementById('m_payMethod').value;
    const cardTwdInput = document.getElementById('m_cardTwdInput').value;
    const customTwd = document.getElementById('m_customTwd').value;
    const { twd, costTwd, profitTwd, extraFee, baseSingleTwd } = window.calcPrice('m_');

    if (!buyer || !title || !payer || !purchaseDate) {
      alert('請填寫購買日期、代墊人、購買人及商品名稱！');
      return;
    }

    saveBtn.disabled = true;
    try {
      await update(ref(db, `products/${editingKey}`), {
        purchaseDate, payer, buyer, title, type, priceJpy, qty, payMethod, extraFee,
        cardTwdInput, customTwd, baseSingleTwd,
        priceTwd: twd, costTwd: costTwd, profitTwd: profitTwd,
        updatedAt: Date.now()
      });
      alert('更新成功！');
      closeEditModal();
    } catch (e) {
      console.error(e);
      alert('更新失敗！');
    } finally { saveBtn.disabled = false; }
  };

  window.deleteProduct = async function(key) {
    if (!canWrite() || !currentProducts.some(p => p.key===key)) return;
    if (confirm('確定要刪除這筆紀錄嗎？此操作會同步所有成員。')) {
      try { await remove(ref(db, `products/${key}`)); toast('紀錄已刪除'); } catch(e) { toast('刪除失敗，請稍後再試',true); }
    }
  };

  function isMobileDevice() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || (window.innerWidth <= 768);
  }

  // 🎨 v3.12：圖片對帳單繪製
  window.downloadCanvasDirect_v3_12 = function(buyerName) {
    const isMobile = isMobileDevice();

    if (isMobile) {
      document.getElementById('previewTitle').innerText = `📷 ${buyerName} 的對帳單`;
      document.getElementById('previewTip').innerText = `⏳ 正在繪製高清圖片，請稍候...`;
      document.getElementById('previewImg').style.display = 'none';
      document.getElementById('imgPreviewModal').style.display = 'flex';
    }

    if (!signedInUser || !dataReady) return;
    const buyerItems = currentProducts.filter(p => String(p.buyer||'') === buyerName);
    const grouped = { merch: [], gachapon: [], ichiban: [] };
    let grandTotal = 0;

    buyerItems.forEach(it => {
      let t = it.type || 'merch';
      if (t === 'custom') t = 'merch';
      if (!grouped[t]) t = 'merch';
      grouped[t].push(it);
      grandTotal += numeric(it.priceTwd);
    });

    const W = 1000;
    const header_h = 105;
    const banner_bar_h = 8;
    const right_margin = 55;

    const buyer_padding_top = 40;
    const buyer_text_h = 45;
    const buyer_padding_bottom = 35;
    const buyer_row_total_h = buyer_padding_top + buyer_text_h + buyer_padding_bottom;

    const dash_y = header_h + banner_bar_h + buyer_row_total_h;

    const card_top_gap = 35;
    const cat_padding_top = 35;
    const gap_title_to_item = 25;
    const item_row_h = 55;
    const cat_padding_bottom = 35;

    let total_cards_h = 0;
    const validCatKeys = ['merch', 'gachapon', 'ichiban'].filter(k => grouped[k].length > 0);
    
    validCatKeys.forEach((catKey, idx) => {
      const list = grouped[catKey];
      const bh = cat_padding_top + 34 + gap_title_to_item + (list.length * item_row_h) + cat_padding_bottom;
      total_cards_h += bh;
      if (idx < validCatKeys.length - 1) total_cards_h += 30;
    });

    const cards_bottom_gap = 35;
    const footer_padding_top = 40;
    const footer_text_h = 80;
    const footer_padding_bottom = 40;

    const H = dash_y + card_top_gap + total_cards_h + cards_bottom_gap + footer_padding_top + footer_text_h + footer_padding_bottom;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // 1. 背景純白
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // 2. Header Banner
    ctx.fillStyle = '#E53935';
    ctx.fillRect(0, 0, W, header_h);
    ctx.fillStyle = '#FFC107';
    ctx.fillRect(0, header_h, W, banner_bar_h);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 38px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('✨ 微物所 weii select ｜ ' + activityName, W / 2, 33, W-70);

    // 3. 買家資訊列：🛒
    const y_buyer = header_h + banner_bar_h + buyer_padding_top;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1A252C';
    ctx.font = 'bold 38px "Noto Sans TC", sans-serif';
    ctx.fillText(`🛒 ${buyerName}`, 45, y_buyer);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#E53935';
    ctx.font = 'bold 38px "Noto Sans TC", sans-serif';
    ctx.fillText(`總計 NT$ ${formatMoney(grandTotal)}`, W - right_margin, y_buyer);

    // 4. 粗黃虛線
    ctx.strokeStyle = '#FFE082';
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.moveTo(45, dash_y);
    ctx.lineTo(W - 45, dash_y);
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. 商品卡片
    let y_card = dash_y + card_top_gap;
    validCatKeys.forEach(catKey => {
      const list = grouped[catKey];
      const tInfo = typeMap[catKey];
      let catTotal = 0;
      list.forEach(i => catTotal += numeric(i.priceTwd));

      const blockHeight = cat_padding_top + 34 + gap_title_to_item + (list.length * item_row_h) + cat_padding_bottom;

      ctx.fillStyle = '#FAFAFA';
      ctx.beginPath();
      ctx.roundRect(45, y_card, W - 90, blockHeight, 20);
      ctx.fill();

      ctx.fillStyle = tInfo.color;
      ctx.beginPath();
      ctx.roundRect(45, y_card, 12, blockHeight, [20, 0, 0, 20]);
      ctx.fill();

      let innerY = y_card + cat_padding_top;
      
      ctx.textAlign = 'left';
      ctx.fillStyle = '#7F8C8D';
      ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
      ctx.fillText(`${tInfo.icon} ${tInfo.name} (${list.length}筆)`, 85, innerY);

      ctx.textAlign = 'right';
      ctx.fillText(`小計 NT$ ${formatMoney(catTotal)}`, W - right_margin, innerY);

      innerY += 34 + gap_title_to_item;

      list.forEach(item => {
        const qtyStr = (item.qty && item.qty > 1) ? ` x ${item.qty}` : '';
        const extraStr = item.extraFee ? ` (含加價$${formatMoney(item.extraFee)})` : '';

        ctx.textAlign = 'left';
        ctx.fillStyle = '#2C3E50';
        ctx.font = 'bold 27px "Noto Sans TC", sans-serif';
        ctx.fillText(`• ${item.title}${qtyStr}${extraStr}`, 100, innerY, W-410);

        ctx.textAlign = 'right';
        ctx.font = 'bold 28px "Noto Sans TC", sans-serif';
        ctx.fillText(`NT$ ${formatMoney(item.priceTwd)}`, W - right_margin, innerY);

        innerY += item_row_h;
      });

      y_card += blockHeight + 30;
    });

    // 6. 頁尾感謝區塊
    const footer_y = dash_y + card_top_gap + total_cards_h + cards_bottom_gap;
    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(0, footer_y, W, H - footer_y);

    ctx.strokeStyle = '#ECEFF1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, footer_y);
    ctx.lineTo(W, footer_y);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#78909C';
    ctx.font = '500 26px "Noto Sans TC", sans-serif';
    ctx.fillText('🌸 謝謝大家一路陪著「微物所」一起旅行 ✈️', W / 2, footer_y + footer_padding_top);
    ctx.fillText('這趟旅程也因為有大家，變得更加有意義 💕✨', W / 2, footer_y + footer_padding_top + 40);

    const receiptUser = signedInUser;
    setTimeout(() => {
      if (signedInUser !== receiptUser) return;
      const imgData = canvas.toDataURL('image/png');
      const fileName = `微物所對帳單_${buyerName}.png`;

      if (isMobile) {
        const previewImg = document.getElementById('previewImg');
        previewImg.src = imgData;
        previewImg.style.display = 'block';
        document.getElementById('previewTip').innerText = `👇 長按下方圖片即可「儲存照片」或「複製」：`;
      } else {
        const a = document.createElement('a');
        a.href = imgData;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    }, 100);
  };

  // 舊函式別名綁定
  window.downloadCanvasDirect_v3_1 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_2 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_3 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_4 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_5 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_6 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_7 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_8 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_9 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_10 = window.downloadCanvasDirect_v3_12;
  window.downloadCanvasDirect_v3_11 = window.downloadCanvasDirect_v3_12;

const $ = id => document.getElementById(id);
const numeric=v=>Number.isFinite(Number(v))?Number(v):0;
const dollars=v=>'NT$ '+formatMoney(numeric(v));
const categories=['merch','gachapon','ichiban'];
const typeOf=p=>categories.includes(p.type)?p.type:'merch';
const icons={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 list:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M16 3.2a4 4 0 0 1 0 7.6M21 21v-2a4 4 0 0 0-3-3.8"/><circle cx="9.5" cy="7" r="4"/>',
 trend:'<path d="M3 3v18h18M7 14l4-4 4 3 5-7M15 6h5v5"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.2h-2.6v-.2a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H6v-2.6h.2a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1L9.1 6l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V5h2.6v.2a1.7 1.7 0 0 0 1.1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.2v2.6h-.2a1.7 1.7 0 0 0-1.3 1.3z" transform="translate(-1 -1)"/>',
 shopping:'<path d="M4 7h16l1 14H3zM8 7V6a4 4 0 0 1 8 0v1"/>',
 wallet:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M21 10h-5a2 2 0 0 0 0 4h5M3 9V5l13-3"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>'
};
function icon(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||'')+'</svg>'}
const nav=[['tab-home','首頁','home'],['tab-entry','採購登記','plus'],['tab-list','採購明細','list'],['tab-summary','買家對帳','users'],['tab-profit','成本拆帳','trend']];
for(const id of ['sideNav','mobileNav']){
 for(const [tab,label,ico] of nav){
   const btn=document.createElement('button');btn.type='button';btn.className='nav-item';btn.dataset.tab=tab;btn.innerHTML=icon(ico)+'<span>'+label+'</span>';$(id).append(btn);
 }
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
let signedInUser=null, dataReady=false, rawProducts={}, unsubProducts=null, isSubmittingLogin=false;
let activityName='10/4-10/10 日本連線';
try{activityName=localStorage.getItem('weii_activity_title')||activityName}catch{}
$('activityTitle').textContent=activityName;
$('activityInput').value=activityName;
function setText(id,value){$(id).textContent=value}
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node}
function button(label,cls,handler){const b=el('button',cls,label);b.type='button';b.addEventListener('click',handler);return b}
function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
$('purchaseDate').value=localDate();
function switchTab(id){
 if(!nav.some(x=>x[0]===id)||!signedInUser)return;
 document.querySelectorAll('.tab-content').forEach(p=>p.classList.toggle('active',p.id===id));
 document.querySelectorAll('.nav-item').forEach(b=>{const active=b.dataset.tab===id;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 setText('breadcrumb',nav.find(x=>x[0]===id)[1]);
 window.scrollTo(0,0);
}
window.switchTab=switchTab;
document.addEventListener('click',e=>{const target=e.target.closest('[data-tab]');if(target){e.preventDefault();switchTab(target.dataset.tab)}});
let toastTimer;
function toast(message,error=false){const t=$('toast');t.textContent=message;t.className='toast active'+(error?' error':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='toast',3000)}
function canWrite(){if(signedInUser&&dataReady)return true;toast('尚未完成資料同步，請稍後再操作。',true);return false}
function setDataReady(ready,message){
 dataReady=ready;$('submitBtn').disabled=!ready;$('exportBackup').disabled=!ready;
 $('syncDot').classList.toggle('online',ready);setText('sideStatus',ready?'共用資料已讀取':message?'同步失敗':'資料連線中');
 setText('sideSubstatus',ready?'Firebase 即時帳本':'Firebase 共用帳本');
 $('dataWarning').hidden=!message;if(message)setText('dataWarning',message);
}
function clearData(){
 currentProducts=[];rawProducts={};renderAll();
 for(const id of ['homeRevenue','homeCost','homeProfit','homeCount','homeBuyers','homeQty','statTotalCount','statTotalRevenue','statTotalCost','statTotalProfit','statMargin'])setText(id,'—');
 for(const id of ['homeCategories','homeRecent','payerTotals','productList','buyerSummaryList'])setText(id,'載入中…');
 setText('homeMargin','毛利率 —');
}
function clearPrivateUI(){
 closeEditModal();closeImgModal();$('previewImg').removeAttribute('src');setText('previewTitle','對帳單圖片');
 if($('settingsDialog').open)$('settingsDialog').close();
 for(const id of ['buyer','title','priceJpy','customTwd','extraFee','cardTwdInput','listSearch','buyerSearch','m_buyer','m_title','m_priceJpy','m_customTwd','m_extraFee','m_cardTwdInput'])$(id).value='';
 $('qty').value='1';$('m_qty').value='1';$('m_payer').value='';$('m_type').value='merch';$('m_payMethod').value='card';$('m_purchaseDate').value='';$('payer').value='一修';$('purchaseDate').value=localDate();$('type').value='merch';$('payMethod').value='card';onTypeChange('');onPayMethodChange('');
}
function formatAuthError(e){
 if(e?.code==='auth/too-many-requests')return '嘗試次數過多，請稍後再試。';
 if(e?.code==='auth/network-request-failed')return '無法連線，請檢查網路後再試。';
 if(e?.code==='auth/user-disabled')return '此帳號已停用，請聯絡管理者。';
 return '登入失敗，請確認電子郵件及密碼。';
}
function showReset(show){
 $('loginForm').hidden=show;$('resetForm').hidden=!show;
 setText('authTitle',show?'重設密碼':'歡迎回來');
 setText('authDesc',show?'輸入你原本的帳號電子郵件':'登入你們的共用代購帳本');
 if(show)$('resetEmail').value=$('loginEmail').value;
 setText('resetMessage','');setText('loginMessage','');
}
$('forgotBtn').onclick=()=>showReset(true);$('backToLogin').onclick=()=>showReset(false);
$('loginForm').onsubmit=async e=>{
 e.preventDefault();if(isSubmittingLogin)return;isSubmittingLogin=true;$('loginBtn').disabled=true;setText('loginMessage','');
 try{await signInWithEmailAndPassword(auth,$('loginEmail').value.trim(),$('loginPassword').value);$('loginPassword').value=''}
 catch(e){setText('loginMessage',formatAuthError(e))}
 finally{isSubmittingLogin=false;$('loginBtn').disabled=false}
};
$('resetForm').onsubmit=async e=>{
 e.preventDefault();$('resetBtn').disabled=true;const out=$('resetMessage');out.className='auth-message';
 try{await sendPasswordResetEmail(auth,$('resetEmail').value.trim());out.classList.add('success');out.textContent='如果此電子郵件已建立帳號，系統將寄出密碼重設郵件。請查收信箱及垃圾郵件。'}
 catch(e){out.textContent=e?.code==='auth/user-not-found'?'如果此電子郵件已建立帳號，系統將寄出密碼重設郵件。':'無法寄送，請確認電子郵件格式或稍後再試。'}
 finally{$('resetBtn').disabled=false}
};
$('logoutBtn').onclick=async()=>{if(confirm('確定登出目前帳號？')){try{await signOut(auth)}catch{toast('登出失敗，請稍後再試。',true)}}};
$('settingsBtn').onclick=()=>{$('activityInput').value=activityName;$('settingsDialog').showModal()};
$('closeSettings').onclick=()=>$('settingsDialog').close();
$('saveActivity').onclick=()=>{const val=$('activityInput').value.trim();if(!val){toast('請輸入連線活動名稱',true);return}try{localStorage.setItem('weii_activity_title',val)}catch{toast('此瀏覽器不允許儲存顯示名稱',true);return}activityName=val;setText('activityTitle',val);toast('已儲存此裝置的顯示名稱')};
$('exportBackup').onclick=()=>{if(!canWrite())return;const blob=new Blob([JSON.stringify({products:rawProducts},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='微物所_採購備份_'+localDate()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$('dateFilter').onchange=()=>renderProductList();
$('listSearch').oninput=()=>renderProductList();
$('buyerSearch').oninput=()=>renderBuyerSummary();
function listenProducts(){
 setDataReady(false);clearData();
 const expected=signedInUser;
 unsubProducts=onValue(productsRef,snapshot=>{
   if(signedInUser!==expected)return;
   const data=snapshot.val();rawProducts=data&&typeof data==='object'?data:{};
   currentProducts=Object.entries(rawProducts).filter(([,v])=>v&&typeof v==='object').map(([key,v])=>({...v,key})).reverse();
   setDataReady(true);renderAll();
 },err=>{
   if(signedInUser!==expected)return;
   clearData();setDataReady(false,'目前無法讀取共用資料。請確認帳號權限與網路連線。');console.error('Firebase read failed',err?.code);
 });
}
onAuthStateChanged(auth,user=>{
 if(unsubProducts){unsubProducts();unsubProducts=null}
 signedInUser=user||null;setDataReady(false);clearPrivateUI();clearData();
 $('appView').hidden=!user;$('appView').inert=!user;$('loginView').hidden=!!user;$('loginBtn').disabled=false;
 if(user){setText('accountEmail',user.email||'管理員');setText('sideEmail',user.email||'管理員');switchTab('tab-home');listenProducts()}
 else{setText('accountEmail','');setText('sideEmail','');$('loginPassword').value='';showReset(false)}
},()=>{setText('loginMessage','登入系統暫時無法連線，請重新整理。');$('loginBtn').disabled=false});
function empty(parent,message){parent.replaceChildren(el('div','empty-state',message))}
function dateDisplay(date){return date?String(date).replaceAll('-','/'):'—'}
function recordCard(item,editable=true){
 const row=el('article','record-row');const day=el('div','record-date',dateDisplay(item.purchaseDate).slice(5)||'—');
 day.append(el('small','',item.purchaseDate?String(item.purchaseDate).slice(0,4):''));
 const information=el('div','record-info');
 const top=el('div','record-title');top.append(el('span','buyer-badge',item.buyer||'未填買家'),el('strong','',String(item.title||'未命名商品')+(numeric(item.qty)>1?' × '+item.qty:'')));
 const t=typeMap[item.type]||typeMap.merch;
 information.append(top,el('small','',t.name+' · ¥'+formatMoney(numeric(item.priceJpy)*(numeric(item.qty)||1))+' · '+(item.payMethod==='card'?'刷卡':'付現')+' '+dollars(item.costTwd)+' · '+(item.payer||'未填代墊人')));
 const amount=el('div','record-amount');amount.append(el('strong','',dollars(item.priceTwd)),el('small',numeric(item.profitTwd)<0?'negative':'positive','淨利 '+dollars(item.profitTwd)));
 row.append(day,information,amount);
 if(editable){const actions=el('div','action-btns');actions.append(button('修改','btn-edit',()=>editProductModal(item.key)),button('刪除','btn-delete',()=>deleteProduct(item.key)));row.append(actions)}
 else{row.append(button('查看','btn-edit',()=>{switchTab('tab-list');$('dateFilter').value='all';$('listSearch').value=item.title||'';renderProductList()}))}
 return row;
}
function renderProductList(){
 const target=$('productList'),query=$('listSearch').value.trim().toLowerCase(), date=$('dateFilter').value;
 const filtered=currentProducts.filter(p=>(date==='all'||p.purchaseDate===date)&&(!query||[p.buyer,p.title,p.payer].some(v=>String(v||'').toLowerCase().includes(query))));
 if(!filtered.length){empty(target,dataReady?'沒有符合條件的採購紀錄':'載入中…');return}
 target.replaceChildren(...filtered.map(p=>recordCard(p)));
}
window.renderProductList=renderProductList;
function renderBuyerSummary(){
 const target=$('buyerSummaryList'),q=$('buyerSearch').value.trim().toLowerCase(),buyers=new Map();
 for(const p of currentProducts){const name=String(p.buyer||'');if(!name.toLowerCase().includes(q))continue;if(!buyers.has(name))buyers.set(name,[]);buyers.get(name).push(p)}
 if(!buyers.size){empty(target,dataReady?'找不到買家對帳資料':'載入中…');return}
 target.replaceChildren();
 for(const [name,items] of buyers){
   const card=el('article','buyer-summary-card');const header=el('div','buyer-header');
   header.append(el('strong','buyer-name',name||'未填買家'),el('strong','buyer-total',dollars(items.reduce((s,p)=>s+numeric(p.priceTwd),0))));
   card.append(header);
   for(const c of categories){const list=items.filter(p=>typeOf(p)===c);if(!list.length)continue;
    const block=el('div','category-block '+typeMap[c].catClass);const label=el('div','category-title');label.append(el('span','',typeMap[c].name+' · '+list.length+' 筆'),el('strong','',dollars(list.reduce((s,p)=>s+numeric(p.priceTwd),0))));block.append(label);
    for(const p of list){const line=el('div','category-item');line.append(el('span','',String(p.title||'')+(numeric(p.qty)>1?' × '+p.qty:'')+(numeric(p.extraFee)?'（含加價 $'+formatMoney(p.extraFee)+'）':'')),el('strong','',dollars(p.priceTwd)));block.append(line)}
    card.append(block);
   }
   card.append(button('下載對帳圖片','btn-image',()=>downloadCanvasDirect_v3_12(name)));target.append(card);
 }
}
function renderAll(){
 const dates=[...new Set(currentProducts.map(p=>p.purchaseDate).filter(Boolean))].sort().reverse(),date=$('dateFilter').value;
 $('dateFilter').replaceChildren(new Option('全部日期','all'),...dates.map(d=>new Option(d,d)));if(dates.includes(date))$('dateFilter').value=date;
 const buyers=[...new Set(currentProducts.map(p=>p.buyer).filter(Boolean))];
 $('quickBuyerTags').replaceChildren(...buyers.map(name=>button('+ '+name,'tag-btn',()=>setBuyer(name))));
 const payers=[...new Set(['一修','大緯',...currentProducts.map(p=>p.payer).filter(Boolean)])];
 $('payerOptions').replaceChildren(...payers.map(name=>{const option=el('option');option.value=name;return option}));
 renderProductList();renderBuyerSummary();renderStats();
}
function renderStats(){
 const sum=(items,k)=>items.reduce((s,p)=>s+numeric(p[k]),0),revenue=sum(currentProducts,'priceTwd'),cost=sum(currentProducts,'costTwd'),profit=revenue-cost,margin=revenue>0?(profit/revenue*100).toFixed(1):'0.0';
 for(const id of ['homeRevenue','statTotalRevenue'])setText(id,dollars(revenue));
 for(const id of ['homeCost','statTotalCost'])setText(id,dollars(cost));
 for(const id of ['homeProfit','statTotalProfit']){$(id).className='metric-val '+(profit<0?'negative':'positive');setText(id,dollars(profit))}
 for(const id of ['homeCount','statTotalCount'])setText(id,currentProducts.length+' 筆');
 setText('homeMargin','毛利率 '+margin+'%');setText('statMargin',margin+'%');setText('homeBuyers',new Set(currentProducts.map(p=>p.buyer).filter(Boolean)).size+' 人');setText('homeQty',sum(currentProducts,'qty')+' 件');
 const bars=$('homeCategories');bars.replaceChildren();
 for(const c of categories){const total=sum(currentProducts.filter(p=>typeOf(p)===c),'priceTwd'),bar=el('div','category-bar');const top=el('div','bar-top');top.append(el('span','',typeMap[c].name),el('strong','',dollars(total)));const track=el('div','bar-track');const fill=el('div','bar-fill');fill.style.width=(revenue>0?Math.min(100,Math.max(0,total/revenue*100)):0)+'%';fill.style.background={merch:'#b8413d',gachapon:'#d7a445',ichiban:'#e88d69'}[c];track.append(fill);bar.append(top,track);bars.append(bar)}
 const payerTotals=new Map([['一修',0],['大緯',0]]);
 for(const p of currentProducts){const payer=p.payer||'未填代墊人';payerTotals.set(payer,(payerTotals.get(payer)||0)+numeric(p.costTwd))}
 $('payerTotals').replaceChildren(...[...payerTotals].map(([payer,total])=>{const line=el('div','mini-stat');line.append(el('span','',payer),el('strong','',dollars(total)));return line}));
 const recent=$('homeRecent');if(currentProducts.length)recent.replaceChildren(...currentProducts.slice(0,5).map(p=>recordCard(p,false)));else empty(recent,dataReady?'尚無採購紀錄':'載入中…');
}
