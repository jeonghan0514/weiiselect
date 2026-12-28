  import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
  import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, sendPasswordResetEmail, createUserWithEmailAndPassword } 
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
  const managementRef = ref(db, 'weiiManagement');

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
    if (!canWrite() || productSaving || document.getElementById('submitBtn').disabled) return;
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
    btn.disabled = true;productSaving=true;
    const expectedUser=signedInUser,expectedCampaign=selectedCampaignId;

    try {
      await push(productsRef, {
        campaignId: selectedCampaignId, purchaseDate, payer, buyer, title, type, priceJpy, qty, payMethod, extraFee,
        cardTwdInput, customTwd, baseSingleTwd,
        priceTwd: twd, costTwd: costTwd, profitTwd: profitTwd,
        createdAt: Date.now()
      });

      if(signedInUser!==expectedUser||selectedCampaignId!==expectedCampaign)return;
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
      productSaving=false;btn.disabled = !dataReady;
    }
  };

  window.editProductModal = function(key) {
    const item = currentProducts.find(p => p.key === key);
    if (!item) return;

    editingKey = key;
    const currentId=campaignOf(item);
    const selector=document.getElementById("m_campaignId");
    selector.replaceChildren(...[...campaigns().values()].map(c=>new Option(c.name,c.id)));selector.value=currentId;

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

    const before=currentProducts.find(p=>p.key===editingKey);
    const destination=$('m_campaignId').value;
    if(!campaigns().has(destination)){toast('請重新選擇有效連線活動。',true);return;}
    if (!before) { toast('紀錄已不存在，請重新整理。',true); return; }
    const moved=destination!==campaignOf(before);
    const fieldsChanged=purchaseDate!==String(before.purchaseDate||'')||payer!==String(before.payer||'一修')||buyer!==String(before.buyer||'')||title!==String(before.title||'')||type!==(before.type||'merch')||priceJpy!==numeric(before.priceJpy)||qty!==(numeric(before.qty)||1)||payMethod!==(before.payMethod||'card')||extraFee!==numeric(before.extraFee)||String(cardTwdInput)!==String(before.cardTwdInput||'')||String(customTwd)!==String(before.customTwd||'');
    if(!fieldsChanged&&!moved){closeEditModal();toast('沒有需要更新的內容');return}
    if(moved&&!confirm('確定把這個商品移到「'+campaigns().get(destination).name+'」？原有收款不會一併移動。'))return;
    if ((moved || String(before.buyer||'')!==buyer || (fieldsChanged&&numeric(before.priceTwd)!==twd)) && currentPayments.some(p=>p.buyer===String(before.buyer||''))) {
      if(!confirm('此買家已有收款紀錄。修改買家或金額可能影響應收差額；原收款紀錄不會自動移轉。確定更新？'))return;
    }
    saveBtn.disabled = true;
    try {
      await update(ref(db, `products/${editingKey}`), {
        ...(moved?{campaignId:destination}:{}),
        ...(fieldsChanged?{purchaseDate,payer,buyer,title,type,priceJpy,qty,payMethod,extraFee,cardTwdInput,customTwd,baseSingleTwd,priceTwd:twd,costTwd:costTwd,profitTwd:profitTwd}:{}),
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
    const item=currentProducts.find(p=>p.key===key);
    const paid=currentPayments.some(p=>p.buyer===String(item?.buyer||''));
    if (confirm('確定要刪除這筆紀錄嗎？此操作會同步所有成員。'+(paid?' 此買家已有付款紀錄，刪除後請確認匯款對帳差額。':''))) {
      try { await remove(ref(db, `products/${key}`)); toast('紀錄已刪除'); } catch(e) { toast('刪除失敗，請稍後再試',true); }
    }
  };

  function isMobileDevice() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || (window.innerWidth <= 768);
  }

  // 🎨 v3.12：圖片對帳單繪製
  window.downloadCanvasDirect_v3_12 = function(buyerName) {
    if (!signedInUser || !approvedUser || !dataReady) { toast('活動及付款資料尚未同步，無法產出完整對帳單。',true); return; }
    const campaign=currentCampaign();
    const paySummary=buyerBalance(buyerName);
    const bankReady=hasBank(campaign);
    if (!bankReady && !confirm('此活動尚未設定完整的銀行資訊。仍要下載不含匯款帳號的對帳單嗎？')) return;
    const isMobile = isMobileDevice();

    if (isMobile) {
      document.getElementById('previewTitle').innerText = `📷 ${buyerName} 的對帳單`;
      document.getElementById('previewTip').innerText = `⏳ 正在繪製高清圖片，請稍候...`;
      document.getElementById('previewImg').style.display = 'none';
      document.getElementById('imgPreviewModal').style.display = 'flex';
    }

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
    // Add payment summary and one receiving account below the existing itemized statement.
    const settlementRows=[
      ['商品應收',dollars(paySummary.due/100)],
      ['已收金額',dollars(paySummary.paid/100)],
      [paySummary.over>0?'溢收金額':paySummary.outstanding>0?'尚需匯款':'付款狀態',paySummary.over>0?dollars(paySummary.over/100):paySummary.outstanding>0?dollars(paySummary.outstanding/100):paySummary.due>0?'已付清':'無應收']
    ];
    const bankRows=bankReady?[
      ['銀行代碼',campaign.bankCode],
      ['銀行名稱',campaign.bankName],
      ['匯款帳號',campaign.bankAccount],
      ...(campaign.accountHolder?[['戶名',campaign.accountHolder]]:[]),
      ...(campaign.contactName?[['收款聯絡人',campaign.contactName]]:[])
    ]:[];
    const reminder=paySummary.outstanding>0 && bankReady ? (campaign.paymentNote||'匯款完成後，請提供帳號末五碼及匯款金額。') : '';
    const reminderLines=reminder?Array.from(reminder.matchAll(/.{1,28}/gu),m=>m[0]):[];
    const extraHeight=64+settlementRows.length*49+(bankRows.length?76+bankRows.length*49+reminderLines.length*37:0)+30;
    const footer_text_h = 80+extraHeight;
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
    ctx.fillText(`🛒 ${buyerName}`, 45, y_buyer, 470);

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

    let lineY=footer_y+footer_padding_top;
    ctx.fillStyle='#B8413D';ctx.textAlign='left';ctx.font='bold 34px "Noto Sans TC", sans-serif';
    ctx.fillText('付款明細',65,lineY);lineY+=57;
    for(const [k,v] of settlementRows){
      ctx.textAlign='left';ctx.fillStyle='#63524B';ctx.font='500 31px "Noto Sans TC", sans-serif';ctx.fillText(k,65,lineY,380);
      ctx.textAlign='right';ctx.fillStyle=k==='尚需匯款'?'#B8413D':'#372C29';ctx.font='bold 34px "Noto Sans TC", sans-serif';ctx.fillText(v,W-65,lineY,490);lineY+=49;
    }
    if(bankRows.length){
      lineY+=21;ctx.strokeStyle='#E4C27D';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(65,lineY);ctx.lineTo(W-65,lineY);ctx.stroke();lineY+=19;
      ctx.textAlign='left';ctx.fillStyle='#B8413D';ctx.font='bold 34px "Noto Sans TC", sans-serif';ctx.fillText('匯款資訊',65,lineY);lineY+=48;
      for(const [k,v] of bankRows){
        ctx.textAlign='left';ctx.fillStyle='#63524B';ctx.font='500 30px "Noto Sans TC", sans-serif';ctx.fillText(k,65,lineY,255);
        ctx.textAlign='left';ctx.fillStyle='#372C29';ctx.font=(k==='匯款帳號'?'bold 34px':'500 31px')+' "Noto Sans TC", sans-serif';ctx.fillText(String(v||''),330,lineY,W-395);lineY+=49;
      }
      ctx.textAlign='left';ctx.fillStyle='#8D786B';ctx.font='500 27px "Noto Sans TC", sans-serif';
      for(const line of reminderLines){ctx.fillText(line,65,lineY,W-130);lineY+=37}
    }
    ctx.textAlign='center';ctx.fillStyle='#78909C';ctx.font='500 26px "Noto Sans TC", sans-serif';
    ctx.fillText('🌸 謝謝大家一路陪著「微物所」一起旅行 ✈️', W/2, lineY+18,W-80);
    ctx.fillText('這趟旅程也因為有大家，變得更加有意義 💕✨', W/2, lineY+58,W-80);

    const receiptUser = signedInUser, receiptCampaign=selectedCampaignId;
    setTimeout(() => {
      if (signedInUser !== receiptUser || !approvedUser || selectedCampaignId!==receiptCampaign) return;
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
const nav=[['tab-home','首頁','home'],['tab-entry','採購登記','plus'],['tab-list','採購明細','list'],['tab-summary','買家對帳','users'],['tab-payments','匯款對帳','wallet'],['tab-profit','成本拆帳','trend']];
for(const id of ['sideNav','mobileNav']){
 for(const [tab,label,ico] of nav){
   const btn=document.createElement('button');btn.type='button';btn.className='nav-item';btn.dataset.tab=tab;btn.innerHTML=icon(ico)+'<span>'+label+'</span>';$(id).append(btn);
 }
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
let signedInUser=null, approvedUser=false, unsubAccess=null, accessEpoch=0, dataEpoch=0, isSubmittingRegister=false, currentAuthMode='login', dataReady=false, rawProducts={}, rawManagement={}, allProducts=[], currentPayments=[], unsubProducts=null, unsubManagement=null, isSubmittingLogin=false;
const LEGACY='legacy';
const legacyCampaign={name:'10/4-10/10 日本連線',status:'closed'};
let productReady=false, managementReady=false, productError=false, managementError=false, selectedCampaignId=LEGACY, activityName=legacyCampaign.name;
let campaignEditId=null, paymentEditKey=null, paymentEditCampaign=null, campaignSaving=false, paymentSaving=false, productSaving=false;
function setText(id,value){$(id).textContent=value}
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node}
function button(label,cls,handler){const b=el('button',cls,label);b.type='button';b.addEventListener('click',handler);return b}
function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
$('purchaseDate').value=localDate();
function switchTab(id){
 if(!nav.some(x=>x[0]===id)||!signedInUser||!approvedUser)return;
 document.querySelectorAll('.tab-content').forEach(p=>p.classList.toggle('active',p.id===id));
 document.querySelectorAll('.nav-item').forEach(b=>{const active=b.dataset.tab===id;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 setText('breadcrumb',nav.find(x=>x[0]===id)[1]);
 window.scrollTo(0,0);
}
window.switchTab=switchTab;
document.addEventListener('click',e=>{const target=e.target.closest('[data-tab]');if(target){e.preventDefault();switchTab(target.dataset.tab)}});
let toastTimer;
function toast(message,error=false){const t=$('toast');t.textContent=message;t.className='toast active'+(error?' error':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='toast',3000)}
function canWrite(){if(signedInUser&&approvedUser&&dataReady)return true;toast('尚未完成資料同步，請稍後再操作。',true);return false}
function setDataReady(ready,message){
 dataReady=ready;$('submitBtn').disabled=!ready||productSaving;$('exportBackup').disabled=!ready;
 for(const id of ['manageCampaigns','newPaymentBtn','mobilePaymentBtn','settingsCampaigns','newCampaign'])$(id).disabled=!ready;
 $('campaignSelect').disabled=!productReady;
 $('syncDot').classList.toggle('online',ready);setText('sideStatus',ready?'共用資料已讀取':message?'同步失敗':'資料連線中');
 setText('sideSubstatus',ready?'Firebase 即時帳本':'Firebase 共用帳本');
 $('dataWarning').hidden=!message;if(message)setText('dataWarning',message);
}
function clearData(){
 currentProducts=[];allProducts=[];currentPayments=[];rawProducts={};rawManagement={};selectedCampaignId=LEGACY;productReady=false;managementReady=false;productError=false;managementError=false;renderCampaignSelector();renderAll();
 for(const id of ['homeRevenue','homeCost','homeProfit','homeCount','homeBuyers','homeQty','statTotalCount','statTotalRevenue','statTotalCost','statTotalProfit','statMargin','homeReceivable','homeReceived','homeOutstanding','payReceivable','payReceived','payOutstanding'])setText(id,'—');
 for(const id of ['homeCategories','homeRecent','payerTotals','productList','buyerSummaryList','paymentList'])setText(id,'載入中…');
 setText('homeMargin','毛利率 —');
}
function clearPrivateUI(){
 closeEditModal();closeImgModal();$('previewImg').removeAttribute('src');setText('previewTitle','對帳單圖片');
 for(const id of ['settingsDialog','campaignDialog','campaignEditDialog','paymentDialog'])if($(id).open)$(id).close();
 for(const id of ['cName','cStart','cEnd','cContact','cBankName','cBankCode','cBankAccount','cHolder','cNote','pBuyer','pAmount','pDate','pLast5','pNote','paySearch'])$(id).value='';
 for(const id of ['campaignList','campaignError','paymentError','paymentDueText'])setText(id,'');
 campaignEditId=null;paymentEditKey=null;paymentEditCampaign=null;
 for(const id of ['buyer','title','priceJpy','customTwd','extraFee','cardTwdInput','listSearch','buyerSearch','m_buyer','m_title','m_priceJpy','m_customTwd','m_extraFee','m_cardTwdInput'])$(id).value='';
 $('qty').value='1';$('m_qty').value='1';$('m_payer').value='';$('m_type').value='merch';$('m_payMethod').value='card';$('m_purchaseDate').value='';$('payer').value='一修';$('purchaseDate').value=localDate();$('type').value='merch';$('payMethod').value='card';onTypeChange('');onPayMethodChange('');
}
function formatAuthError(e){
 if(e?.code==='auth/too-many-requests')return '嘗試次數過多，請稍後再試。';
 if(e?.code==='auth/network-request-failed')return '無法連線，請檢查網路後再試。';
 if(e?.code==='auth/user-disabled')return '此帳號已停用，請聯絡管理者。';
 return '登入失敗，請確認電子郵件及密碼。';
}
function showAuth(mode='login'){
 currentAuthMode=mode;
 $('loginForm').hidden=mode!=='login';$('registerForm').hidden=mode!=='register';$('resetForm').hidden=mode!=='reset';
 for(const [id,active] of [['loginTab',mode==='login'],['registerTab',mode==='register']]){
  $(id).classList.toggle('active',active);$(id).setAttribute('aria-pressed',String(active));
 }
 const titles={login:'歡迎回來',register:'建立成員帳號',reset:'重設密碼'};
 const descriptions={login:'登入你們的共用代購帳本',register:'請使用自己的電子郵件，註冊後等待核准。',reset:'輸入你原本的帳號電子郵件'};
 setText('authTitle',titles[mode]);setText('authDesc',descriptions[mode]);
 if(mode==='reset')$('resetEmail').value=$('loginEmail').value;
 if(mode==='register'&&!$('registerEmail').value)$('registerEmail').value=$('loginEmail').value;
 for(const id of ['loginMessage','registerMessage','resetMessage'])setText(id,'');
 $('registerPassword').value='';$('registerConfirm').value='';$('loginPassword').value='';
}
function showReset(show){showAuth(show?'reset':'login')}
$('loginTab').onclick=()=>showAuth('login');$('registerTab').onclick=()=>showAuth('register');
$('forgotBtn').onclick=()=>showAuth('reset');$('backToLogin').onclick=()=>showAuth('login');
$('loginForm').onsubmit=async e=>{
 e.preventDefault();if(isSubmittingLogin||isSubmittingRegister)return;isSubmittingLogin=true;$('loginBtn').disabled=true;setText('loginMessage','');
 try{await signInWithEmailAndPassword(auth,$('loginEmail').value.trim(),$('loginPassword').value);$('loginPassword').value=''}
 catch(e){setText('loginMessage',formatAuthError(e))}
 finally{isSubmittingLogin=false;$('loginBtn').disabled=false}
};
function registrationError(e){
 if(e?.code==='auth/email-already-in-use')return '這個電子郵件已建立過帳號，請直接登入或重設密碼。';
 if(e?.code==='auth/invalid-email')return '請輸入有效的電子郵件。';
 if(e?.code==='auth/weak-password'||e?.code==='auth/password-does-not-meet-requirements')return '密碼不符合安全要求，請使用較長且包含不同字元的密碼。';
 if(e?.code==='auth/operation-not-allowed'||e?.code==='auth/admin-restricted-operation')return 'Firebase 目前未開放自行註冊，請聯絡管理員。';
 if(e?.code==='auth/too-many-requests')return '嘗試次數過多，請稍後再試。';
 return '無法建立帳號，請確認網路及電子郵件後再試。';
}
$('registerForm').onsubmit=async e=>{
 e.preventDefault();if(isSubmittingRegister||isSubmittingLogin)return;
 const email=$('registerEmail').value.trim(),pw=$('registerPassword').value;
 if(pw.length<8){setText('registerMessage','請使用至少 8 個字元的密碼。');return}
 if(pw!==$('registerConfirm').value){setText('registerMessage','兩次輸入的密碼不一致。');return}
 isSubmittingRegister=true;$('registerBtn').disabled=true;setText('registerMessage','');
 try{
   await createUserWithEmailAndPassword(auth,email,pw);
   $('registerPassword').value='';$('registerConfirm').value='';
   // Firebase signs the new account in; the approval listener must authorize it before any data query.
 }catch(e){setText('registerMessage',registrationError(e))}
 finally{isSubmittingRegister=false;$('registerBtn').disabled=false}
};
$('resetForm').onsubmit=async e=>{
 e.preventDefault();$('resetBtn').disabled=true;const out=$('resetMessage');out.className='auth-message';
 try{await sendPasswordResetEmail(auth,$('resetEmail').value.trim());out.classList.add('success');out.textContent='如果此電子郵件已建立帳號，系統將寄出密碼重設郵件。請查收信箱及垃圾郵件。'}
 catch(e){out.textContent=e?.code==='auth/user-not-found'?'如果此電子郵件已建立帳號，系統將寄出密碼重設郵件。':'無法寄送，請確認電子郵件格式或稍後再試。'}
 finally{$('resetBtn').disabled=false}
};
$('logoutBtn').onclick=async()=>{if(confirm('確定登出目前帳號？')){try{await signOut(auth)}catch{toast('登出失敗，請稍後再試。',true)}}};
$('settingsBtn').onclick=()=>{$('settingsDialog').showModal()};
$('closeSettings').onclick=()=>$('settingsDialog').close();
$('exportBackup').onclick=()=>{if(!canWrite())return;if(!confirm('備份包含所有活動、買家、收款紀錄及銀行帳號，請只儲存在你們的私人裝置。確定下載？'))return;const blob=new Blob([JSON.stringify({products:rawProducts,weiiManagement:rawManagement},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='微物所_完整備份_'+localDate()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$('dateFilter').onchange=()=>renderProductList();
$('listSearch').oninput=()=>renderProductList();
$('buyerSearch').oninput=()=>renderBuyerSummary();
function listenProducts(){
 const expected=signedInUser, epoch=++dataEpoch;
 unsubProducts=onValue(productsRef,snapshot=>{
   if(signedInUser!==expected||!approvedUser||dataEpoch!==epoch)return;
   const data=snapshot.val();rawProducts=data&&typeof data==='object'?data:{};
   allProducts=Object.entries(rawProducts).filter(([,v])=>v&&typeof v==='object').map(([key,v])=>({...v,key})).reverse();
   productReady=true;productError=false;refreshData();
 },err=>{
   if(signedInUser!==expected||!approvedUser||dataEpoch!==epoch)return;
   rawProducts={};allProducts=[];productReady=false;productError=true;refreshData();
 });
 unsubManagement=onValue(managementRef,snapshot=>{
   if(signedInUser!==expected||!approvedUser||dataEpoch!==epoch)return;
   const data=snapshot.val();rawManagement=data&&typeof data==='object'?data:{};
   managementReady=true;managementError=false;refreshData();
 },err=>{
   if(signedInUser!==expected||!approvedUser||dataEpoch!==epoch)return;
   rawManagement={};managementReady=false;managementError=true;refreshData();
 });
}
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
 if(!filtered.length){empty(target,productReady?'沒有符合條件的採購紀錄':'載入中…');return}
 target.replaceChildren(...filtered.map(p=>recordCard(p)));
}
window.renderProductList=renderProductList;
function renderBuyerSummary(){
 const target=$('buyerSummaryList'),q=$('buyerSearch').value.trim().toLowerCase(),buyers=new Map();
 for(const p of currentProducts){const name=String(p.buyer||'');if(!name.toLowerCase().includes(q))continue;if(!buyers.has(name))buyers.set(name,[]);buyers.get(name).push(p)}
 if(!buyers.size){empty(target,productReady?'找不到買家對帳資料':'載入中…');return}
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
   if(dataReady){
     const balance=buyerBalance(name);const status=el('div','buyer-payment-status');status.append(createStatusBadge(balance),el('strong','',balance.over>0?'溢收 '+dollars(balance.over/100):balance.outstanding>0?'未收 '+dollars(balance.outstanding/100):'已收 '+dollars(balance.paid/100)));card.append(status);
     const actions=el('div','buyer-actions');actions.append(button('下載對帳圖片','btn-image',()=>downloadCanvasDirect_v3_12(name)),button('匯款對帳','btn secondary',()=>{switchTab('tab-payments');$('payFilter').value='all';$('paySearch').value=name;renderPayments()}));card.append(actions);
   }else{card.append(el('small','muted','活動及付款資料尚未同步，暫停匯出。'))}
   target.append(card);
 }
}
function renderAll(){
 const dates=[...new Set(currentProducts.map(p=>p.purchaseDate).filter(Boolean))].sort().reverse(),date=$('dateFilter').value;
 $('dateFilter').replaceChildren(new Option('全部日期','all'),...dates.map(d=>new Option(d,d)));if(dates.includes(date))$('dateFilter').value=date;
 const buyers=[...new Set(currentProducts.map(p=>p.buyer).filter(Boolean))];
 $('quickBuyerTags').replaceChildren(...buyers.map(name=>button('+ '+name,'tag-btn',()=>setBuyer(name))));
 const payers=[...new Set(['一修','大緯',...currentProducts.map(p=>p.payer).filter(Boolean)])];
 $('payerOptions').replaceChildren(...payers.map(name=>{const option=el('option');option.value=name;return option}));
 renderProductList();renderBuyerSummary();renderStats();renderPayments();updateBankNotice();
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
 const recent=$('homeRecent');if(currentProducts.length)recent.replaceChildren(...currentProducts.slice(0,5).map(p=>recordCard(p,false)));else empty(recent,productReady?'尚無採購紀錄':'載入中…');
}

const safeObject=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const validKey=k=>typeof k==='string'&&k.length>0&&!/[.#$\[\]/\x00-\x1f\x7f]/.test(k);
function campaignOf(p){return validKey(p.campaignId)?p.campaignId:LEGACY}
function campaigns(){
 const map=new Map([[LEGACY,{...legacyCampaign,id:LEGACY}]]);
 for(const [id,c] of Object.entries(safeObject(rawManagement.campaigns))){
  if(validKey(id)&&c&&typeof c==='object')map.set(id,{...c,id,name:String(c.name||'未命名活動'),status:c.status==='closed'?'closed':'active'});
 }
 for(const p of allProducts){const id=campaignOf(p);if(!map.has(id))map.set(id,{id,name:'未命名活動（'+id.slice(-8)+'）',status:'closed'})}
 for(const id of Object.keys(safeObject(rawManagement.payments))){if(validKey(id)&&!map.has(id))map.set(id,{id,name:'未命名活動（'+id.slice(-8)+'）',status:'closed'})}
 return map;
}
function currentCampaign(){return campaigns().get(selectedCampaignId)||{...legacyCampaign,id:LEGACY}}
function hasBank(c){return /^\d{3}$/.test(String(c.bankCode||''))&&!!String(c.bankName||'').trim()&&!!String(c.bankAccount||'').trim()}
function campaignDates(c){return [c.startDate,c.endDate].filter(Boolean).join(' ～ ')}
let restoredSelection=false;
function renderCampaignSelector(){
 const map=campaigns();if(!map.has(selectedCampaignId))selectedCampaignId=LEGACY;
 const ordered=[...map.values()].sort((a,b)=>(b.status==='active')-(a.status==='active')||numeric(b.createdAt)-numeric(a.createdAt));
 const select=$('campaignSelect');select.replaceChildren(...ordered.map(c=>new Option((c.status==='closed'?'已結束｜':'')+c.name,c.id)));
 select.value=selectedCampaignId;
 const active=currentCampaign();
 activityName=active.name;setText('activityTitle',active.name);
 setText('campaignSubtitle',[campaignDates(active),active.status==='closed'?'已結束':'進行中',active.contactName?'收款聯絡人：'+active.contactName:''].filter(Boolean).join(' · '));
}
function clearDraft(){
 for(const id of ['buyer','title','priceJpy','customTwd','extraFee','cardTwdInput','listSearch','buyerSearch','paySearch'])$(id).value='';
 $('qty').value='1';$('purchaseDate').value=localDate();$('type').value='merch';$('payMethod').value='card';$('payFilter').value='all';$('dateFilter').value='all';onTypeChange('');onPayMethodChange('');
}
function chooseCampaign(id,force=false){
 if(!productReady||!campaigns().has(id))return;
 if(productSaving){$('campaignSelect').value=selectedCampaignId;toast('採購紀錄儲存中，請稍候再切換。',true);return;}
 if(id===selectedCampaignId){$('campaignSelect').value=id;return}
 if(!force && ($('title').value.trim()||$('priceJpy').value||$('cardTwdInput').value) && !confirm('切換活動將清除尚未儲存的採購表單，確定切換？')){$('campaignSelect').value=selectedCampaignId;return}
 selectedCampaignId=id;try{localStorage.setItem('weii_v5_campaign',id)}catch{}
 clearDraft();closeEditModal();closeImgModal();$('previewImg').removeAttribute('src');
 if($('paymentDialog').open)$('paymentDialog').close();
 refreshData();
}
function refreshData(){
 if(productReady&&managementReady&&!restoredSelection){
  restoredSelection=true;
  try{const saved=localStorage.getItem('weii_v5_campaign');if(campaigns().has(saved))selectedCampaignId=saved}catch{}
 }
 renderCampaignSelector();
 currentProducts=allProducts.filter(p=>campaignOf(p)===selectedCampaignId);
 currentPayments=Object.entries(safeObject(safeObject(rawManagement.payments)[selectedCampaignId])).filter(([key,v])=>validKey(key)&&v&&typeof v==='object').map(([key,v])=>({...v,key,buyer:String(v.buyer||'')})).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||numeric(b.createdAt)-numeric(a.createdAt));
 const issue=productError?'無法讀取原有採購資料。請確認 Firebase 登入及 products 路徑權限。':managementError?'無法讀取活動及收款資料。原有採購仍可查看，但為避免錯誤歸帳及匯款資訊不完整，暫停所有寫入與對帳圖片匯出。請確認 weiiManagement 路徑權限。':'';
 setDataReady(productReady&&managementReady,issue);
 renderAll();
 if($('campaignDialog').open)renderCampaignList();
 if($('paymentDialog').open)refreshPaymentDue();
}
$('campaignSelect').onchange=()=>chooseCampaign($('campaignSelect').value);
function renderCampaignList(){
 const target=$('campaignList');target.replaceChildren();
 const rows=[...campaigns().values()].sort((a,b)=>(b.status==='active')-(a.status==='active')||numeric(b.createdAt)-numeric(a.createdAt));
 for(const c of rows){
   const items=allProducts.filter(p=>campaignOf(p)===c.id),row=el('div','campaign-card');
   if(c.id===selectedCampaignId)row.classList.add('selected');
   const header=el('div','campaign-card-head');header.append(el('strong','',c.name),el('span','status-badge '+(c.status==='active'?'paid':'neutral'),c.status==='active'?'進行中':'已結束'));
   row.append(header,el('small','',campaignDates(c)||'未設定日期'),el('div','campaign-card-info',items.length+' 筆採購 · '+dollars(items.reduce((s,p)=>s+numeric(p.priceTwd),0))),el('small','',hasBank(c)?'已設定收款帳號：'+c.bankName:'尚未設定收款帳號'));
   const actions=el('div','campaign-card-actions');const select=button(c.id===selectedCampaignId?'使用中':'切換至此活動','btn secondary',()=>{chooseCampaign(c.id);if(selectedCampaignId===c.id)$('campaignDialog').close()});select.disabled=c.id===selectedCampaignId;
   actions.append(select,button('編輯設定','btn primary',()=>openCampaignEditor(c.id)));row.append(actions);target.append(row);
 }
}
function openCampaigns(){if(!canWrite())return;if($('settingsDialog').open)$('settingsDialog').close();renderCampaignList();if(!$('campaignDialog').open)$('campaignDialog').showModal()}
$('manageCampaigns').onclick=openCampaigns;$('settingsCampaigns').onclick=openCampaigns;$('closeCampaigns').onclick=()=>$('campaignDialog').close();
function openCampaignEditor(id=null){
 if(!canWrite())return;
 campaignEditId=id;
 const c=id?campaigns().get(id):{};
 if(!c)return;
 if($('campaignDialog').open)$('campaignDialog').close();
 setText('campaignFormTitle',id?'編輯連線活動':'建立連線活動');
 for(const [input,key] of Object.entries({cName:'name',cStart:'startDate',cEnd:'endDate',cContact:'contactName',cStatus:'status',cBankCode:'bankCode',cBankName:'bankName',cBankAccount:'bankAccount',cHolder:'accountHolder',cNote:'paymentNote'}))$(input).value=c[key]|| (input==='cStatus'?'active':'');
 const configured=[...campaigns().values()].filter(x=>x.id!==id&&hasBank(x));
 $('copyBankGroup').hidden=!configured.length;$('cBankSource').replaceChildren(new Option('選擇活動',''),...configured.map(x=>new Option(x.name,x.id)));
 setText('campaignError','');$('saveCampaignBtn').disabled=false;
 $('campaignEditDialog').showModal();
}
$('newCampaign').onclick=()=>openCampaignEditor();
$('cBankSource').onchange=()=>{
 const c=campaigns().get($('cBankSource').value);if(!c||!hasBank(c))return;
 if(($('cBankAccount').value||$('cBankName').value)&&!confirm('確定以所選活動的匯款資訊覆蓋目前尚未儲存的欄位？')){$('cBankSource').value='';return}
 for(const [id,key] of Object.entries({cContact:'contactName',cBankCode:'bankCode',cBankName:'bankName',cBankAccount:'bankAccount',cHolder:'accountHolder',cNote:'paymentNote'}))$(id).value=c[key]||'';
 $('cBankSource').value='';
};
$('cancelCampaign').onclick=()=>{if(campaignSaving)return;$('campaignEditDialog').close();openCampaigns()};
$('campaignForm').onsubmit=async e=>{
 e.preventDefault();if(campaignSaving||!canWrite())return;
 const oldId=campaignEditId,expected=signedInUser;
 const payload={name:$('cName').value.trim(),startDate:$('cStart').value,endDate:$('cEnd').value,contactName:$('cContact').value.trim(),status:$('cStatus').value==='closed'?'closed':'active',bankCode:$('cBankCode').value.trim(),bankName:$('cBankName').value.trim(),bankAccount:$('cBankAccount').value.trim(),accountHolder:$('cHolder').value.trim(),paymentNote:$('cNote').value.trim().replace(/\s+/g,' '),updatedAt:Date.now()};
 const err=$('campaignError');
 if(!payload.name){err.textContent='請輸入活動名稱。';return}
 if(payload.startDate&&payload.endDate&&payload.endDate<payload.startDate){err.textContent='結束日期不得早於開始日期。';return}
 if(payload.bankCode||payload.bankName||payload.bankAccount||payload.accountHolder){
  if(!hasBank(payload)||!/^\d[\d\s-]*\d$/.test(payload.bankAccount)){err.textContent='請填妥三位銀行代碼、銀行名稱與匯款帳號（數字，可含空格或連字號），或將這些欄位全部留空。';return}
 }
 // Account numbers stay strings to preserve leading zeros; no bank info written to public GitHub.
 if(!oldId && ($('title').value.trim()||$('priceJpy').value||$('cardTwdInput').value) && !confirm('建立並切換活動會清除尚未儲存的採購表單，確定繼續？'))return;
 campaignSaving=true;$('saveCampaignBtn').disabled=true;err.textContent='';
 try{
  let id=oldId;
  if(id){await update(ref(db,'weiiManagement/campaigns/'+id),payload)}
  else{const result=await push(ref(db,'weiiManagement/campaigns'),{...payload,createdAt:Date.now()});id=result.key}
  if(signedInUser!==expected)return;
  $('campaignEditDialog').close();
  if(!oldId&&validKey(id)){
   if(campaigns().has(id))chooseCampaign(id,true);
   else{try{localStorage.setItem('weii_v5_campaign',id)}catch{}restoredSelection=false}
  }
  toast('活動設定已儲存');openCampaigns();
 }catch(e){err.textContent='儲存失敗，請確認 Firebase 的 weiiManagement 權限。'}
 finally{campaignSaving=false;$('saveCampaignBtn').disabled=false}
};
const cents=v=>Math.round(numeric(v)*100);
function buyerBalance(name){
 const due=currentProducts.filter(p=>String(p.buyer||'')===name).reduce((s,p)=>s+cents(p.priceTwd),0);
 const payments=currentPayments.filter(p=>p.buyer===name);
 const paid=payments.reduce((s,p)=>s+cents(p.amount),0), outstanding=Math.max(0,due-paid),over=Math.max(0,paid-due);
 const status=over>0?'overpaid':due<=0?'noDue':paid===0?'unpaid':outstanding>0?'partial':'paid';
 return {name,due,paid,outstanding,over,status,payments};
}
function allBalances(){
 const names=new Set([...currentProducts.map(p=>String(p.buyer||'')),...currentPayments.map(p=>String(p.buyer||''))]);
 return [...names].map(buyerBalance);
}
const paymentStatus={unpaid:'未付款',partial:'部分付款',paid:'已付清',overpaid:'溢收',noDue:'無應收'};
function createStatusBadge(b){return el('span','status-badge '+b.status,paymentStatus[b.status]||'未知')}
function renderPayments(){
 const target=$('paymentList');
 if(!dataReady){
  for(const id of ['homeReceivable','homeReceived','homeOutstanding','payReceivable','payReceived','payOutstanding'])setText(id,'—');
  $('overpaymentInfo').hidden=true;empty(target,managementError?'目前沒有權限讀取收款資料':'資料同步中…');return;
 }
 const balances=allBalances();
 const due=balances.reduce((s,b)=>s+b.due,0),paid=balances.reduce((s,b)=>s+b.paid,0),outstanding=balances.reduce((s,b)=>s+b.outstanding,0),over=balances.reduce((s,b)=>s+b.over,0);
 for(const id of ['homeReceivable','payReceivable'])setText(id,dollars(due/100));
 for(const id of ['homeReceived','payReceived'])setText(id,dollars(paid/100));
 for(const id of ['homeOutstanding','payOutstanding'])setText(id,dollars(outstanding/100));
 $('overpaymentInfo').hidden=over===0;setText('overpaymentInfo','目前溢收 '+dollars(over/100)+'；未收金額已按各買家個別計算，不以溢收款抵銷其他應收。');
 const q=$('paySearch').value.trim().toLowerCase(),filter=$('payFilter').value||'all';
 const visible=balances.filter(b=>(filter==='all'||b.status===filter)&&(!q||b.name.toLowerCase().includes(q)||b.payments.some(p=>String(p.last5||'').includes(q))));
 if(!visible.length){empty(target,'沒有符合條件的收款資料');return}
 target.replaceChildren();
 for(const b of visible){
   const card=el('article','payment-card');
   const head=el('div','payment-card-head');head.append(el('strong','payment-name',b.name||'未填買家'),createStatusBadge(b));card.append(head);
   const amounts=el('div','payment-amounts');
   for(const [label,value,cls] of [['應收',b.due,''],['已收',b.paid,'positive'],[b.over?'溢收':'未收',b.over||b.outstanding,b.over?'negative':b.outstanding?'negative':'']]){const box=el('div','');box.append(el('small','',label),el('strong',cls,dollars(value/100)));amounts.append(box)}
   card.append(amounts);
   if(b.payments.length){
    const history=el('details','payment-history');history.append(el('summary','',b.payments.length+' 筆收款紀錄'));
    for(const item of b.payments){
      const row=el('div','payment-record');const info=el('div','payment-record-info');info.append(el('strong','',dollars(item.amount)),el('small','',[item.date||'未填日期',item.last5?'末五碼 '+item.last5:'',item.note||''].filter(Boolean).join(' · ')));const actions=el('div','action-btns');
      actions.append(button('修改','btn-edit',()=>openPayment(b.name,item.key)),button('刪除','btn-delete',()=>deletePayment(item.key)));row.append(info,actions);history.append(row);
    }
    card.append(history);
   }
   const actions=el('div','payment-card-actions');actions.append(button(b.outstanding>0?'登記收款':'新增補充收款','btn '+(b.outstanding>0?'primary':'secondary'),()=>openPayment(b.name)));
   card.append(actions);target.append(card);
 }
}
function updateBankNotice(){
 const target=$('bankNotice');target.replaceChildren();
 if(!dataReady){target.hidden=true;return}
 target.hidden=false;
 const c=currentCampaign();
 target.append(el('span','',hasBank(c)?'本次收款帳號：'+c.bankName+(c.contactName?' · '+c.contactName:'')+'（自動附於對帳圖片）':'本次活動尚未設定匯款資訊。'));
 target.append(button('設定匯款資訊','link-btn',()=>openCampaignEditor(selectedCampaignId)));
}
$('paySearch').oninput=renderPayments;$('payFilter').onchange=renderPayments;
function remainingForPayment(name){
 const b=buyerBalance(name);
 const previous=currentPayments.find(p=>p.key===paymentEditKey&&p.buyer===name);
 return Math.max(0,b.due-b.paid+(previous?cents(previous.amount):0));
}
function refreshPaymentDue(){
 const name=$('pBuyer').value.trim(),b=buyerBalance(name);const remain=remainingForPayment(name);
 setText('paymentDueText',name?'目前應收 '+dollars(b.due/100)+' · 已收 '+dollars(b.paid/100)+' · 此筆可收 '+dollars(remain/100):'請選擇或輸入買家姓名／帳號。');
 $('fillPaymentDue').disabled=!name||remain<=0;
}
function openPayment(name='',key=null){
 if(!canWrite())return;
 const payment=key?currentPayments.find(p=>p.key===key):null;
 if(key&&!payment)return;
 paymentEditKey=key;paymentEditCampaign=selectedCampaignId;
 const list=$('paymentBuyers');list.replaceChildren(...allBalances().filter(b=>b.name).map(b=>{const o=el('option');o.value=b.name;return o}));
 setText('paymentTitle',key?'修改收款紀錄':'新增收款紀錄');
 $('pBuyer').value=payment?payment.buyer:name;$('pDate').value=payment?.date||localDate();$('pLast5').value=payment?.last5||'';$('pNote').value=payment?.note||'';
 $('pAmount').value=payment?numeric(payment.amount):remainingForPayment(name)>0?remainingForPayment(name)/100:'';
 setText('paymentError','');$('savePaymentBtn').disabled=false;refreshPaymentDue();$('paymentDialog').showModal();
}
$('newPaymentBtn').onclick=()=>openPayment();$('mobilePaymentBtn').onclick=()=>openPayment();
$('cancelPayment').onclick=()=>{if(!paymentSaving)$('paymentDialog').close()};
$('pBuyer').oninput=refreshPaymentDue;$('fillPaymentDue').onclick=()=>{const remaining=remainingForPayment($('pBuyer').value.trim());if(remaining>0)$('pAmount').value=remaining/100};
$('paymentForm').onsubmit=async e=>{
 e.preventDefault();if(paymentSaving||!canWrite())return;
 const id=paymentEditCampaign,key=paymentEditKey,expected=signedInUser,err=$('paymentError');
 if(id!==selectedCampaignId){err.textContent='目前活動已變更，請重新開啟。';return}
 const buyer=$('pBuyer').value.trim(),amount=Number($('pAmount').value),date=$('pDate').value,last5=$('pLast5').value.trim(),note=$('pNote').value.trim();
 if(!buyer||!date||!Number.isFinite(amount)||amount<=0||amount>999999999||Math.abs(amount*100-cents(amount))>1e-5||last5&&!/^\d{5}$/.test(last5)){err.textContent='請確認買家、正確金額、日期及末五碼（選填）。';return}
 if(key&&!currentPayments.some(p=>p.key===key)){err.textContent='此收款已被其他成員刪除，請關閉後重新操作。';return}
 if(currentPayments.some(p=>p.key!==key&&p.buyer===buyer&&cents(p.amount)===cents(amount)&&p.date===date&&String(p.last5||'')===last5)){
  if(!confirm('此買家已有同日期、同金額及同末五碼的紀錄。可能重複登記，確定仍要儲存？'))return;
 }
 if(cents(amount)>remainingForPayment(buyer)&&!confirm('此筆金額大於剩餘應收，儲存後將顯示溢收。確定已核對實際入帳？'))return;
 paymentSaving=true;$('savePaymentBtn').disabled=true;err.textContent='';
 const path='weiiManagement/payments/'+id;
 const payload={buyer,amount:cents(amount)/100,date,last5,note,updatedAt:Date.now(),updatedBy:expected.uid||''};
 try{
   if(key)await update(ref(db,path+'/'+key),payload);
   else await push(ref(db,path),{...payload,createdAt:Date.now(),createdBy:expected.uid||''});
   if(signedInUser!==expected)return;
   $('paymentDialog').close();toast('收款紀錄已儲存');
 }catch(e){err.textContent='收款儲存失敗，請確認網路及 Firebase 權限。'}
 finally{paymentSaving=false;$('savePaymentBtn').disabled=false}
};
async function deletePayment(key){
 if(!canWrite()||!currentPayments.some(p=>p.key===key))return;
 if(!confirm('確定刪除這筆收款紀錄？刪除後將重新計算買家應收差額，並同步給所有成員。'))return;
 try{await remove(ref(db,'weiiManagement/payments/'+selectedCampaignId+'/'+key));toast('收款紀錄已刪除')}catch(e){toast('刪除失敗，請確認網路及權限',true)}
}

// Approval is read-only on clients; Firebase Rules enforce the same check server-side.
// Admin creates a boolean true in /weiiAccess/<UID> from Firebase Console.
function stopPrivateListeners(){
 ++dataEpoch;
 if(unsubProducts){unsubProducts();unsubProducts=null}
 if(unsubManagement){unsubManagement();unsubManagement=null}
}
function clearPrivateAccess(){
 approvedUser=false;stopPrivateListeners();
 $('appView').hidden=true;$('appView').inert=true;
 setDataReady(false);restoredSelection=false;clearPrivateUI();clearData();setDataReady(false);
 // The authenticated identity stays visible on the approval page, not the private app.
 setText('accountEmail','');setText('sideEmail','');
}
function setApprovalState(mode){
 $('loginView').hidden=true;$('approvalView').hidden=false;$('appView').hidden=true;$('appView').inert=true;
 setText('approvalEmail',signedInUser?.email||'');
 setText('approvalUid',signedInUser?.uid||'');
 $('copyUid').disabled=!signedInUser?.uid;
 $('retryApproval').disabled=!signedInUser;
 if(mode==='checking'){
   setText('approvalTitle','正在確認帳號權限');setText('approvalMessage','正在確認管理員是否已核准此帳號。')
 }else if(mode==='error'){
   setText('approvalTitle','暫時無法確認權限');setText('approvalMessage','請確認網路及 Firebase 安全規則，或聯絡管理員。尚未取得權限，不會載入任何帳本資料。')
 }else{
   setText('approvalTitle','等待管理員核准');setText('approvalMessage','帳號已建立／登入成功。請將下方 UID 提供給微物所管理員，核准後即可使用共用帳本。')
 }
}
function approveSession(){
 if(!signedInUser||approvedUser)return;
 approvedUser=true;restoredSelection=false;
 $('loginView').hidden=true;$('approvalView').hidden=true;$('appView').hidden=false;$('appView').inert=false;
 setText('accountEmail',signedInUser.email||'管理員');setText('sideEmail',signedInUser.email||'管理員');
 switchTab('tab-home');listenProducts();
}
function watchApproval(user){
 if(unsubAccess){unsubAccess();unsubAccess=null}
 const epoch=++accessEpoch;
 setApprovalState('checking');
 if(!user?.uid||!validKey(user.uid)){clearPrivateAccess();setApprovalState('error');return}
 unsubAccess=onValue(ref(db,'weiiAccess/'+user.uid),snapshot=>{
   if(signedInUser!==user||accessEpoch!==epoch)return;
   if(snapshot.val()===true){approveSession()}
   else{if(approvedUser)clearPrivateAccess();setApprovalState('pending')}
 },()=>{
   if(signedInUser!==user||accessEpoch!==epoch)return;
   if(approvedUser)clearPrivateAccess();setApprovalState('error');
 });
}
$('retryApproval').onclick=()=>{if(signedInUser&&!approvedUser)watchApproval(signedInUser)};
$('copyUid').onclick=async()=>{
 const uid=signedInUser?.uid;
 if(!uid)return;
 try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(uid);setText('copyUidMessage','已複製 UID。可私下提供給管理員。')}
 catch{setText('copyUidMessage','無法自動複製，請手動選取上方 UID。')}
};
$('approvalLogout').onclick=async()=>{try{await signOut(auth)}catch{setText('copyUidMessage','登出失敗，請稍後再試。')}};
onAuthStateChanged(auth,user=>{
 ++accessEpoch;
 if(unsubAccess){unsubAccess();unsubAccess=null}
 signedInUser=user||null;clearPrivateAccess();
 $('loginBtn').disabled=false;$('registerBtn').disabled=false;
 $('registerPassword').value='';$('registerConfirm').value='';$('loginPassword').value='';
 setText('copyUidMessage','');
 if(user){watchApproval(user)}
 else{
   $('loginView').hidden=false;$('approvalView').hidden=true;
   setText('approvalUid','');setText('approvalEmail','');showAuth('login');
 }
},()=>{
 $('appView').hidden=true;$('appView').inert=true;$('approvalView').hidden=true;$('loginView').hidden=false;
 clearPrivateAccess();setText('loginMessage','登入系統暫時無法連線，請重新整理。');$('loginBtn').disabled=false;$('registerBtn').disabled=false;
});
