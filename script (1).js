/* ==========================================================================
   Body Scent — shared script
   ใช้ร่วมกันทุกหน้า: ตรวจจาก element ที่มีในหน้า แล้วทำงานเฉพาะส่วนนั้น
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   ========================================================================== */

(function () {
  'use strict';

  /* ---------- ค่าคงที่ ---------- */
  var PRODUCTS_URL = 'products.json';

  var ORDER_ENDPOINT =
    'https://script.google.com/macros/s/AKfycbwRKRO1LEGBalINNJ_0FgVkFdz8NnRJ3-lgIh3TGxkojwX6ATC7zz34XzGHGps6v2S1WA/exec';

  var ORDERS_CSV_URL =
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vSRQP7ISNHQ1GXZoJGVAaIVG2wu7E8i48EKbQtfm_l55Vapp1rCLjcNMzYPPV9iR_az0l6jhvdmlUS_/pub?gid=0&single=true&output=csv';

  var MOODS = [
    { key: 'all', label: 'ทั้งหมด' },
    { key: 'fresh', label: 'Fresh' },
    { key: 'sweet', label: 'Sweet' },
    { key: 'confident', label: 'Confident' },
    { key: 'romance', label: 'Romance' }
  ];

  /* ---------- helper ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function formatNumber(value) {
    var n = Number(value);
    return isFinite(n) ? n.toLocaleString('th-TH') : String(value);
  }

  function isValidMood(key) {
    return MOODS.some(function (m) { return m.key === key; });
  }

  /* ==========================================================================
     1) product.html — การ์ดสินค้า + ตัวกรอง mood
     ========================================================================== */
  function initProductPage() {
    var filterBar = document.getElementById('filter-bar');
    var list = document.getElementById('product-list');
    if (!filterBar || !list) return;

    var products = [];
    var params = new URLSearchParams(window.location.search);
    var currentMood = params.get('mood') ? params.get('mood').toLowerCase() : 'all';
    if (!isValidMood(currentMood)) currentMood = 'all';

    function buildFilterBar() {
      filterBar.textContent = '';
      MOODS.forEach(function (mood) {
        var btn = el('button', 'filter__btn');
        btn.type = 'button';
        btn.dataset.mood = mood.key;
        btn.setAttribute('aria-pressed', String(mood.key === currentMood));

        if (mood.key !== 'all') {
          var dot = el('span', 'mood-dot');
          dot.dataset.mood = mood.key;
          btn.appendChild(dot);
        }
        btn.appendChild(document.createTextNode(mood.label));

        btn.addEventListener('click', function () {
          currentMood = mood.key;
          updateFilterState();
          renderProducts();
          syncUrl();
        });

        filterBar.appendChild(btn);
      });
    }

    function updateFilterState() {
      var buttons = filterBar.querySelectorAll('.filter__btn');
      Array.prototype.forEach.call(buttons, function (btn) {
        btn.setAttribute('aria-pressed', String(btn.dataset.mood === currentMood));
      });
    }

    // เก็บ mood ที่เลือกไว้ใน URL เพื่อแชร์ลิงก์/รีเฟรชแล้วยังกรองเหมือนเดิม
    function syncUrl() {
      if (!window.history || !window.history.replaceState) return;
      var url = new URL(window.location.href);
      if (currentMood === 'all') {
        url.searchParams.delete('mood');
      } else {
        url.searchParams.set('mood', currentMood);
      }
      window.history.replaceState(null, '', url);
    }

    function buildCard(product) {
      var card = el('article', 'product-card');
      card.dataset.mood = product.mood;

      // รูป
      var media = el('div', 'product-card__media');
      var img = document.createElement('img');
      img.src = product.image;
      img.alt = product.name;
      img.loading = 'lazy';
      img.addEventListener('error', function () {
        img.remove(); // ถ้าโหลดรูปไม่ได้ เหลือพื้นหลังเบจแทน
      });
      media.appendChild(img);

      // เนื้อหา
      var body = el('div', 'product-card__body');

      var name = el('h3', 'product-card__name');
      var dot = el('span', 'mood-dot');
      name.appendChild(dot);
      name.appendChild(document.createTextNode(product.name));

      var sizeText = product.size ? product.size : 'โรลออน';
      var meta = el('p', 'product-card__meta', sizeText);

      var foot = el('div', 'product-card__foot');
      foot.appendChild(el('span', 'price', formatNumber(product.price) + ' บาท'));

      // ส่งชื่อ (รวมไซส์ถ้ามี) และราคาไปหน้า order.html
      var itemLabel = product.size ? product.name + ' ' + product.size : product.name;
      var orderUrl =
        'order.html?item=' + encodeURIComponent(itemLabel) +
        '&price=' + encodeURIComponent(product.price);

      var orderBtn = el('a', 'btn btn--small', 'สั่งซื้อ');
      orderBtn.href = orderUrl;
      foot.appendChild(orderBtn);

      body.appendChild(name);
      body.appendChild(meta);
      body.appendChild(foot);

      card.appendChild(media);
      card.appendChild(body);
      return card;
    }

    function renderProducts() {
      list.textContent = '';

      var visible = products.filter(function (p) {
        return currentMood === 'all' || p.mood === currentMood;
      });

      if (visible.length === 0) {
        list.appendChild(el('p', null, 'ยังไม่มีสินค้าในหมวดนี้'));
        return;
      }

      visible.forEach(function (p) {
        list.appendChild(buildCard(p));
      });
    }

    buildFilterBar();

    fetch(PRODUCTS_URL)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        products = Array.isArray(data) ? data : [];
        renderProducts();
      })
      .catch(function (error) {
        console.error(error);
        list.textContent = '';
        list.appendChild(el('p', null, 'โหลดข้อมูลสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง'));
      });
  }

  /* ==========================================================================
     2) order.html — เติมฟอร์มอัตโนมัติ + ส่งข้อมูลไป Apps Script
     ========================================================================== */
  function initOrderPage() {
    var form = document.getElementById('orderForm');
    if (!form) return;

    var itemsInput = document.getElementById('items');
    var totalInput = document.getElementById('total');

    // เติมทั้งชื่อสินค้า (#items) และราคา (#total) จาก URL parameter
    var params = new URLSearchParams(window.location.search);
    var item = params.get('item');
    var price = params.get('price');

    if (itemsInput && item) itemsInput.value = item;
    if (totalInput && price) totalInput.value = price;

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      if (typeof form.reportValidity === 'function' && !form.reportValidity()) return;

      var payload = {
        customerName: document.getElementById('customerName').value,
        contact: document.getElementById('contact').value,
        items: document.getElementById('items').value,
        total: document.getElementById('total').value,
        note: document.getElementById('note').value
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true; // กันกดซ้ำ

      fetch(ORDER_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify(payload)
      })
        .then(function () { window.location.href = 'thankyou.html'; })
        .catch(function (error) {
          console.error(error);
          alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ==========================================================================
     3) admin.html — ตารางออเดอร์จาก Google Sheet (CSV)
     ========================================================================== */

  // parse CSV เอง: รองรับ "..." ที่มี comma / ขึ้นบรรทัดใหม่ / "" ภายใน, และ \r\n
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;

    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // ตัด BOM

    for (var i = 0; i < text.length; i++) {
      var ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }

    // แถวสุดท้ายที่ไม่มี newline ปิดท้าย
    if (field !== '' || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows;
  }

  function initAdminPage() {
    var tbody = document.querySelector('#ordersTable tbody');
    if (!tbody) return;

    var COLUMNS = 6; // วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ

    function showMessage(message) {
      tbody.textContent = '';
      var tr = document.createElement('tr');
      var td = el('td', null, message);
      td.colSpan = COLUMNS;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    showMessage('กำลังโหลดข้อมูล...');

    fetch(ORDERS_CSV_URL)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);

        // ตัดแถวหัวตาราง และแถวว่าง
        var data = rows.slice(1).filter(function (r) {
          return r.some(function (cell) { return cell.trim() !== ''; });
        });

        // ชีตเพิ่มรายการใหม่ต่อท้ายเสมอ → กลับลำดับให้ล่าสุดขึ้นก่อน
        data.reverse();

        if (data.length === 0) {
          showMessage('ยังไม่มีรายการสั่งซื้อ');
          return;
        }

        tbody.textContent = '';
        data.forEach(function (r) {
          var tr = document.createElement('tr');
          for (var c = 0; c < COLUMNS; c++) {
            var value = r[c] !== undefined ? r[c] : '';
            // คอลัมน์จำนวนเงิน (index 4): จัดรูปแบบถ้าเป็นตัวเลข
            if (c === 4 && value.trim() !== '' && isFinite(Number(value))) {
              value = formatNumber(value);
            }
            // ใช้ textContent เสมอ เพราะข้อมูลมาจากลูกค้า
            tr.appendChild(el('td', null, value));
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (error) {
        console.error(error);
        showMessage('โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง');
      });
  }

  /* ---------- เริ่มทำงาน ---------- */
  function init() {
    initProductPage();
    initOrderPage();
    initAdminPage();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
