/* app.js - Basit POS frontend davranışları
   Not: fiyatlar iç hesaplamada kuruş (yani tam sayı) olarak tutulur.
   Örneğin 25₺ => 2500 kuruş şeklinde (price: 2500).
*/

/* ---------------------------
   MOCK DATA
   --------------------------- */
   const CATEGORIES = [
    { id: 'c1', name: 'Hot Drinks' },
    { id: 'c2', name: 'İce Drinks' },
    { id: 'c3', name: 'Food' },
    { id: 'c4', name: 'Soft Drinks' },
    { id: 'c5', name: 'Aperatif' },
    { id: 'c6', name: 'Tea' },
    { id: 'c7', name: 'Wraps' },
    { id: 'c8', name: 'Milkshake' },
    { id: 'c9', name: 'Frozen' }
  ];
  
  // price in kuruş (1 ₺ = 100 kuruş)
  const PRODUCTS = [
    { id: 'p1', name: 'Türk Kahvesi', price: 5000, categoryId: 'c1' },
    { id: 'p2', name: 'Latte', price: 12000, categoryId: 'c1' },
    { id: 'p3', name: 'Espresso', price: 5500, categoryId: 'c1' },
    { id: 'p4', name: 'İce Latte', price: 14500, categoryId: 'c2' },
    { id: 'p5', name: 'İce Americano', price: 15500, categoryId: 'c2' },
    { id: 'p6', name: 'Pizza', price: 25000, categoryId: 'c3' },
    { id: 'p7', name: 'Makarna', price: 20000, categoryId: 'c3' },
    { id: 'p8', name: 'Coca-Cola', price: 4000, categoryId: 'c4' },
    { id: 'p9', name: 'Fanta', price: 4000, categoryId: 'c4' }
  ];
  
  const TABLE_COUNT = 12;
  
  /* ---------------------------
     UYGULAMA DURUMU (STATE)
     - tables: [{id,name,open}]
     - orders: { tableId: { id, tableId, items: [{id,product,qty,note}] } }
     - selectedTableId
     --------------------------- */
  
  let tables = Array.from({length: TABLE_COUNT}).map((_,i)=> ({ id: `t${i+1}`, name: `Masa ${i+1}`, open:false }));
  let orders = {}; // key: tableId
  let selectedTableId = null;
  
  /* ---------------------------
     DOM ELEMENTLERİ
     --------------------------- */
  const categoriesEl = document.getElementById('categories');
  const productsEl = document.getElementById('products');
  const tablesGridEl = document.getElementById('tables-grid');
  const orderItemsEl = document.getElementById('order-items');
  const selectedTableLabel = document.getElementById('selected-table-label');
  
  const subtotalEl = document.getElementById('subtotal');
  const taxEl = document.getElementById('tax');
  const grandTotalEl = document.getElementById('grand-total');
  
  const btnSend = document.getElementById('btn-send');
  const btnPay = document.getElementById('btn-pay');
  const btnRefresh = document.getElementById('btn-refresh');
  
  /* ---------------------------
     Yardımcı Fonksiyonlar
     --------------------------- */
  function formatCurrency(kurus) {
    // kurus: integer, örn. 2500 -> "25.00 ₺"
    const lira = Math.floor(kurus / 100);
    const remainder = Math.abs(kurus % 100);
    // ensure two digits for kuruş
    const kurusStr = remainder.toString().padStart(2, '0');
    return `${lira},${kurusStr} ₺`;
  }
  
  function calcTotals(order) {
    // order.items[].product.price is kuruş (integer)
    // toplam = sum(price * qty) using integer arithmetic (kuruş)
    let subtotal = 0;
    for (const it of order.items) {
      subtotal += it.product.price * it.qty ; // integer addition/multiplication
    }
    // KDV %8 örnek (hesap integer şekilde)
    // tax = Math.round(subtotal * 0.08)
    const tax = Math.round(subtotal * 20 / 100); // avoid floats: multiply first, divide after
    const grand = subtotal;
    return { subtotal, tax, grand };
  }
  
  /* ---------------------------
     RENDER İŞLEVLERİ
     --------------------------- */
  function renderCategories() {
    categoriesEl.innerHTML = '';
    CATEGORIES.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.className = 'cat-btn' + (idx===0? ' active' : '');
      btn.textContent = c.name;
      btn.onclick = () => {
        document.querySelectorAll('.cat-btn').forEach(el=>el.classList.remove('active'));
        btn.classList.add('active');
        renderProducts(c.id);
      };
      categoriesEl.appendChild(btn);
    });
    // ilk kategori göster
    renderProducts(CATEGORIES[0].id);
  }
  
  function renderProducts(categoryId) {
    productsEl.innerHTML = '';
    const filtered = PRODUCTS.filter(p => p.categoryId === categoryId);
    for (const p of filtered) {
      const card = document.createElement('div');
      card.className = 'product-card';
      card.innerHTML = `
        <div class="product-info">
          <div class="product-name">${p.name}</div>
          <div class="product-price">${formatCurrency(p.price)}</div>
        </div>
        <div>
          <button class="btn" data-id="${p.id}">Ekle</button>
        </div>
      `;
      productsEl.appendChild(card);
    }
    // bağla buton eventleri
    productsEl.querySelectorAll('button[data-id]').forEach(b=>{
      b.addEventListener('click', ()=> {
        const id = b.getAttribute('data-id');
        const prod = PRODUCTS.find(x=>x.id===id);
        addProductToOrder(prod);
      });
    });
  }
  
  function renderTables() {
    tablesGridEl.innerHTML = '';
    for (const t of tables) {
      const div = document.createElement('div');
      div.className = 'table-card';
      div.innerHTML = `
        <div class="table-title">${t.name}</div>
        <div class="table-meta">
          <div class="${t.open? 'status-pill status-open' : 'status-pill status-empty'}">${t.open? 'Açık' : 'Boş'}</div>
          <div class="table-meta-right">${t.open? 'Adisyon açık' : ''}</div>
        </div>
      `;
      div.onclick = () => selectTable(t.id);
      tablesGridEl.appendChild(div);
    }
  }
  
  function renderOrder() {
    orderItemsEl.innerHTML = '';
    if (!selectedTableId) {
      selectedTableLabel.textContent = 'Bir masa seçin';
      subtotalEl.textContent = '0,00 ₺';
      taxEl.textContent = '0,00 ₺';
      grandTotalEl.textContent = '0,00 ₺';
      return;
    }
    selectedTableLabel.textContent = 'Seçili: ' + tables.find(t=>t.id===selectedTableId).name;
    const order = orders[selectedTableId] || { items: [] };
    if (!order.items.length) {
      orderItemsEl.innerHTML = `<div class="small-muted">Henüz ürün eklenmedi.</div>`;
    } else {
      for (const it of order.items) {
        const row = document.createElement('div');
        row.className = 'order-item';
        row.innerHTML = `
          <div class="item-left">
            <div class="item-name">${it.product.name} <span style="font-weight:600;color:#7a6b60"> ${formatCurrency(it.product.price)}</span></div>
            <div class="item-note">Not: ${it.note ? escapeHtml(it.note) : '-'}</div>
          </div>
          <div class="item-controls">
            <div class="qty-controls">
              <button class="qty-btn dec" data-id="${it.id}">-</button>
              <div>${it.qty}</div>
              <button class="qty-btn inc" data-id="${it.id}">+</button>
            </div>
            <button class="remove" data-id="${it.id}">Sil</button>
          </div>
        `;
        orderItemsEl.appendChild(row);
      }
  
      // attach handlers for qty +/- and remove
      orderItemsEl.querySelectorAll('.qty-btn.inc').forEach(b => {
        b.addEventListener('click', () => {
          const id = b.getAttribute('data-id');
          changeQty(id, 1);
        });
      });
      orderItemsEl.querySelectorAll('.qty-btn.dec').forEach(b => {
        b.addEventListener('click', () => {
          const id = b.getAttribute('data-id');
          changeQty(id, -1);
        });
      });
      orderItemsEl.querySelectorAll('.remove').forEach(b => {
        b.addEventListener('click', () => {
          const id = b.getAttribute('data-id');
          removeItem(id);
        });
      });
  
      // allow adding notes inline (prompt for simplicity)
      orderItemsEl.querySelectorAll('.order-item').forEach((el, idx) => {
        el.querySelector('.item-name').addEventListener('dblclick', () => {
          const note = prompt('Not gir (örn: az pişmiş):', order.items[idx].note || '');
          setNote(order.items[idx].id, note || '');
        });
      });
    }
  
    // totals
    const totals = calcTotals(order);
    subtotalEl.textContent = formatCurrency(totals.subtotal);
    taxEl.textContent = formatCurrency(totals.tax);
    grandTotalEl.textContent = formatCurrency(totals.grand);
  }
  
  /* ---------------------------
     ETKİLEŞİM: TABLE SELECT, ADD PRODUCT, QTY, REMOVE, SEND, PAY
     --------------------------- */
  function selectTable(tableId) {
    selectedTableId = tableId;
    // if table closed -> create order
    const t = tables.find(x=>x.id===tableId);
    if (!t.open) {
      orders[tableId] = { id: `o_${tableId}_${Date.now()}`, tableId, items: [] };
      t.open = true;
      renderTables();
    }
    renderOrder();
  }
  
  function addProductToOrder(product) {
    if (!selectedTableId) {
      alert('Önce bir masa seçin!');
      return;
    }
    const order = orders[selectedTableId] || (orders[selectedTableId] = { id:`o_${selectedTableId}_${Date.now()}`, tableId:selectedTableId, items: [] });
    // check exists
    const existing = order.items.find(it => it.product.id === product.id);
    if (existing) {
      existing.qty += 1;
    } else {
      order.items.push({ id: `i_${product.id}_${Date.now()}`, product: product, qty: 1, note: '' });
    }
    renderOrder();
  }
  
  function changeQty(itemId, delta) {
    if (!selectedTableId) return;
    const order = orders[selectedTableId];
    if (!order) return;
    const it = order.items.find(x => x.id === itemId);
    if (!it) return;
    it.qty = Math.max(1, it.qty + delta);
    renderOrder();
  }
  
  function removeItem(itemId) {
    if (!selectedTableId) return;
    const order = orders[selectedTableId];
    if (!order) return;
    order.items = order.items.filter(x => x.id !== itemId);
    renderOrder();
  }
  
  function setNote(itemId, note) {
    if (!selectedTableId) return;
    const order = orders[selectedTableId];
    if (!order) return;
    const it = order.items.find(x => x.id === itemId);
    if (!it) return;
    it.note = note;
    renderOrder();
  }
  
  btnSend.addEventListener('click', () => {
    if (!selectedTableId) { alert('Önce masa seçin!'); return; }
    const order = orders[selectedTableId];
    if (!order || order.items.length === 0) { alert('Gönderecek sipariş yok!'); return; }
    // demo: sadece bilgilendir
    alert(`Sipariş gönderildi (masa: ${selectedTableId}). Mutfak/Bar ekranına iletilecek.`);
  });
  
  btnPay.addEventListener('click', () => {
    if (!selectedTableId) { alert('Önce masa seçin!'); return; }
    const order = orders[selectedTableId];
    if (!order) { alert('Kapatılacak adisyon bulunamadı.'); return; }
  
    const totals = calcTotals(order);
    if (!confirm(`Ödeme alınacak. Toplam: ${formatCurrency(totals.grand)}\nÖdemeyi onaylıyor musunuz?`)) {
      return;
    }
  
    // ödeme alındı: order'i sil ve masa kapat
    delete orders[selectedTableId];
    const t = tables.find(x=>x.id===selectedTableId);
    if (t) t.open = false;
    selectedTableId = null;
    renderTables();
    renderOrder();
    alert('Ödeme alındı — adisyon kapatıldı.');
  });
  
  btnRefresh.addEventListener('click', () => {
    if (confirm('Tüm durumu sıfırlamak istiyor musunuz?')) {
      tables = Array.from({length: TABLE_COUNT}).map((_,i)=> ({ id: `t${i+1}`, name: `Masa ${i+1}`, open:false }));
      orders = {};
      selectedTableId = null;
      renderTables();
      renderOrder();
    }
  });
  
  /* ---------------------------
     UTIL - Güvenlik için küçük escape
     --------------------------- */
  function escapeHtml(s) {
    if (!s) return '';
    return s.replace(/[&<>"']/g, function(m){
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
    });
  }
  
  /* ---------------------------
     INITIAL RENDER
     --------------------------- */
  renderCategories();
  renderTables();
  renderOrder();
  