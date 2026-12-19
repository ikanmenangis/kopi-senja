/* Kopi Senja: perilaku halaman (pengisian tautan WhatsApp, validasi, kirim ke Google Sheets) */
(function () {
  "use strict";
  var CFG = window.KOPI_SENJA_CONFIG || {};

  /* 1. Tautan WhatsApp diambil dari js/config.js */
  document.querySelectorAll("[data-wa]").forEach(function (el) {
    var text = el.getAttribute("data-wa-text");
    var url = "https://wa.me/" + (CFG.WA_NUMBER || "");
    if (text) url += "?text=" + encodeURIComponent(text);
    el.setAttribute("href", url);
  });

  /* 2. Tanggal acara tidak boleh di masa lalu */
  var tgl = document.getElementById("acaraTanggal");
  if (tgl) {
    var t = new Date();
    t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
    tgl.min = t.toISOString().slice(0, 10);
  }

  /* 3. Tombol "Pesan online" di kartu menu mengisi formulir Pemesanan Online */
  document.querySelectorAll("[data-menu]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var sel = document.getElementById("onlineMenu");
      if (sel) sel.value = btn.getAttribute("data-menu");
      var target = document.getElementById("pemesanan-online");
      if (target) target.scrollIntoView({ behavior: "smooth" });
      setTimeout(function () { if (sel) sel.focus({ preventScroll: true }); }, 600);
    });
  });

  /* 3b. Filter kategori menu (Semua, Minuman, Snack, Main Course, Dessert) */
  var filterBtns = document.querySelectorAll("[data-filter]");
  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var kat = btn.getAttribute("data-filter");
      filterBtns.forEach(function (b) {
        var aktif = b === btn;
        b.classList.toggle("active", aktif);
        b.setAttribute("aria-pressed", aktif ? "true" : "false");
      });
      document.querySelectorAll("#menuGrid > [data-kategori]").forEach(function (item) {
        item.classList.toggle("d-none", kat !== "semua" && item.getAttribute("data-kategori") !== kat);
      });
    });
  });

  /* 4. Validasi nomor WhatsApp Indonesia: 08..., 628..., atau +628... */
  var WA_PATTERN = /^(\+62|62|0)8[1-9][0-9]{7,11}$/;
  function cleanPhone(v) { return String(v || "").replace(/[\s().-]/g, ""); }

  /* 5. Kirim formulir ke Google Apps Script -> Google Sheets */
  function showStatus(form, type, message) {
    var box = form.querySelector(".form-status");
    box.innerHTML = "";
    var div = document.createElement("div");
    div.className = "alert alert-" + type;
    div.textContent = message;
    box.appendChild(div);
  }

  document.querySelectorAll("form.order-form").forEach(function (form) {
    var waInput = form.querySelector("[data-wa-input]");
    var button = form.querySelector("button[type=submit]");
    var label = button.querySelector(".btn-label");
    var labelAwal = label.textContent;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (waInput) {
        waInput.setCustomValidity(WA_PATTERN.test(cleanPhone(waInput.value)) ? "" : "Nomor WhatsApp tidak valid");
      }
      if (!form.checkValidity()) {
        form.classList.add("was-validated");
        var pertama = form.querySelector(":invalid");
        if (pertama) pertama.focus();
        return;
      }
      if (!CFG.SCRIPT_URL) {
        showStatus(form, "warning", "Formulir belum terhubung ke Google Sheets. Isi SCRIPT_URL di js/config.js.");
        return;
      }

      var data = new URLSearchParams(new FormData(form));
      data.set("nomor_whatsapp", cleanPhone(waInput.value));
      data.set("sheet", form.getAttribute("data-sheet"));

      button.disabled = true;
      button.classList.add("btn-loading");
      label.textContent = "Mengirim";

      // mode no-cors: Apps Script tidak mengirim header CORS, jadi respons tidak bisa dibaca
      fetch(CFG.SCRIPT_URL, { method: "POST", mode: "no-cors", body: data })
        .then(function () {
          form.reset();
          form.classList.remove("was-validated");
          var jml = document.getElementById("onlineJumlah");
          if (jml && form.id === "formOnline") jml.value = 1;
          showStatus(form, "success", "Terima kasih, data sudah terkirim. Kami akan menghubungi lewat WhatsApp.");
        })
        .catch(function () {
          showStatus(form, "danger", "Data belum terkirim. Periksa koneksi internetmu lalu coba lagi.");
        })
        .finally(function () {
          button.disabled = false;
          button.classList.remove("btn-loading");
          label.textContent = labelAwal;
        });
    });
  });
})();
