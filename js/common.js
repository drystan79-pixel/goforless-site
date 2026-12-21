// Go For Less: helpers shared by every page (browse, deal, trip invite).
(function () {
  "use strict";

  var cfg = window.GFL_CONFIG || {};

  // Order matters: icons always show in this order, and only for included items.
  var INCLUSIONS = [
    { key: "flights", label: "Flights", svg: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>' },
    { key: "stay", label: "Stay", svg: '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/>' },
    { key: "transfers", label: "Transfers", svg: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>' },
    { key: "meals", label: "Meals", svg: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>' }
  ];

  var ICONS = {
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    plane: '<svg viewBox="0 0 24 24" aria-hidden="true">' + INCLUSIONS[0].svg + "</svg>"
  };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function safeHttpsUrl(raw) {
    try {
      var u = new URL(String(raw || ""));
      return u.protocol === "https:" ? u.href : null;
    } catch (e) { return null; }
  }

  // Photo hosts that resize on request. Their plain links serve the full original
  // (often 8000px and several MB), which browsers shrink into a small box and show grainy.
  // Up to 2400px so a full-width photo stays sharp on a retina Mac (about 1160px x 2).
  var PHOTO_WIDTHS = [400, 800, 1200, 1600, 2000, 2400];
  // Size settings that may already be in a stored link; removed before ours are added.
  var SIZE_PARAMS = ["w", "h", "width", "height", "dpr", "fit", "crop", "q", "cs", "auto", "fm"];

  function sizedPhotoUrl(src, width) {
    var u;
    try { u = new URL(src); } catch (e) { return null; }
    var host = u.hostname;
    if (host !== "images.pexels.com" && host !== "images.unsplash.com") return null;
    SIZE_PARAMS.forEach(function (k) { u.searchParams.delete(k); });
    if (host === "images.pexels.com") {
      u.searchParams.set("auto", "compress");
      u.searchParams.set("cs", "tinysrgb");
      u.searchParams.set("w", String(width));
    } else {
      u.searchParams.set("auto", "format");
      u.searchParams.set("w", String(width));
      u.searchParams.set("q", "80");
    }
    return u.href;
  }

  // Sets a sharp, right-sized photo: a 1600px fallback plus 400-2400px versions the browser
  // picks from for the box size and screen density (retina gets 2x). `sizes` must give the
  // width the photo needs to fill its box, crop included. Other hosts are unchanged.
  function setPhoto(img, src, sizes) {
    var big = sizedPhotoUrl(src, 1600);
    if (!big) { img.src = src; return; }
    img.srcset = PHOTO_WIDTHS.map(function (w) { return sizedPhotoUrl(src, w) + " " + w + "w"; }).join(", ");
    img.sizes = sizes;
    img.src = big;
  }

  // Same rule as the app: whole calendar days from today to the end date, in local time.
  function daysLeft(endsAt) {
    var end = new Date(endsAt);
    if (isNaN(end)) return null;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var endDay = new Date(end); endDay.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((endDay - today) / 86400000));
  }

  var AU_TZ = "Australia/Brisbane";

  // "19 Nov 2027" (with year) or "21 Dec" (without), in Brisbane time.
  function auDate(raw, withYear) {
    var d = new Date(raw);
    if (!raw || isNaN(d)) return null;
    var opts = { day: "numeric", month: "short", timeZone: AU_TZ };
    if (withYear) opts.year = "numeric";
    return d.toLocaleDateString("en-AU", opts);
  }

  // More than 60 days away shows the date instead: "Ends 19 Nov 2027".
  function endsLabel(days, endsAt) {
    if (days > 60 && endsAt) {
      var date = auDate(endsAt, true);
      if (date) return "Ends " + date;
    }
    if (days === 0) return "Ends today";
    if (days === 1) return "Ends tomorrow";
    return "Ends in " + days + " days";
  }

  // One shared "Ends in" pill: coral text when 7 days or fewer are left.
  function endsPill(endsAt) {
    var days = daysLeft(endsAt);
    if (days == null) return null;
    var pill = el("span", "pill pill-ends" + (days <= 7 ? " urgent" : ""));
    pill.innerHTML = ICONS.clock;
    pill.appendChild(document.createTextNode(endsLabel(days, endsAt)));
    return pill;
  }

  // ---------- Savings, departure city, price checked ----------

  // Whole-number saving above 0, or null when blank or 0.
  function savingsPercent(deal) {
    var n = Math.round(Number(deal && deal.savings_percent));
    return isFinite(n) && n > 0 ? n : null;
  }

  // Seafoam "-24%" pill, read out as "Save 24%". Null when there's no saving.
  function savingsPill(deal, cls) {
    var pct = savingsPercent(deal);
    if (pct == null) return null;
    var pill = el("span", cls || "save-pill");
    var shown = el("span", null, "-" + pct + "%");
    shown.setAttribute("aria-hidden", "true");
    pill.appendChild(shown);
    pill.appendChild(el("span", "visually-hidden", "Save " + pct + "%"));
    return pill;
  }

  var DEPARTURE_CITIES = ["Brisbane", "Sydney", "Melbourne", "Adelaide", "Perth", "Canberra",
    "Hobart", "Darwin", "Cairns", "Sunshine Coast", "Gold Coast"];

  // The city after "from" in pricing_basis ("... 5 nights from Sydney, 3 to 13 Feb"),
  // only if it's one of the known departure cities. Otherwise null.
  function departureCity(pricingBasis) {
    var m = /\bfrom\s+([^,;.()\d]+)/i.exec(String(pricingBasis || ""));
    if (!m) return null;
    var words = m[1].trim().toLowerCase().replace(/\s+/g, " ");
    for (var i = 0; i < DEPARTURE_CITIES.length; i++) {
      if (DEPARTURE_CITIES[i].toLowerCase() === words) return DEPARTURE_CITIES[i];
    }
    return null;
  }

  // "From Sydney. Prices vary by departure city." and "Price checked 21 Dec" (left out
  // when last_verified_at is blank). Returns the lines as <p> elements with class `cls`.
  function priceNotes(deal, cls) {
    var city = departureCity(deal.pricing_basis);
    var lines = [(city ? "From " + city + ". " : "") + "Prices vary by departure city."];
    var checked = auDate(deal.last_verified_at, false);
    if (checked) lines.push("Price checked " + checked);
    return lines.map(function (text) { return el("p", cls, text); });
  }

  function formatPrice(amount) {
    var n = Number(amount);
    if (!isFinite(n)) return "";
    return "$" + Math.round(n).toLocaleString("en-AU");
  }

  function nightsLabel(n) {
    n = Number(n) || 0;
    return n === 1 ? "1 night" : n + " nights";
  }

  function includedList(deal) {
    var included = (Array.isArray(deal.inclusions) ? deal.inclusions : [])
      .map(function (s) { return String(s).trim().toLowerCase(); });
    return INCLUSIONS.filter(function (inc) { return included.indexOf(inc.key) !== -1; });
  }

  function incIcon(inc, label) {
    var wrap = el("span", "inc");
    wrap.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + inc.svg + "</svg>";
    if (label !== false) {
      wrap.setAttribute("role", "img");
      wrap.setAttribute("aria-label", label || inc.label + " included");
      wrap.title = inc.label;
    }
    return wrap;
  }

  var toastTimer;
  function toast(message) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = message;
    t.hidden = false;
    requestAnimationFrame(function () { t.classList.add("show"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove("show");
      setTimeout(function () { t.hidden = true; }, 250);
    }, 2400);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = el("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy") ? resolve() : reject(); } catch (e) { reject(e); }
      ta.remove();
    });
  }

  // A read-only Supabase client using the public (anon) key. No sessions are stored.
  var client = null;
  function db() {
    if (client) return client;
    if (!window.supabase || !cfg.supabaseUrl || !cfg.supabaseKey) return null;
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    return client;
  }

  function wireWaitlistLinks() {
    if (!cfg.waitlistUrl) return;
    document.querySelectorAll("[data-waitlist]").forEach(function (a) { a.href = cfg.waitlistUrl; });
  }

  window.GFL = {
    cfg: cfg, INCLUSIONS: INCLUSIONS, ICONS: ICONS, el: el, safeHttpsUrl: safeHttpsUrl, setPhoto: setPhoto,
    daysLeft: daysLeft, endsLabel: endsLabel, endsPill: endsPill, formatPrice: formatPrice, auDate: auDate,
    savingsPercent: savingsPercent, savingsPill: savingsPill, departureCity: departureCity, priceNotes: priceNotes,
    nightsLabel: nightsLabel, includedList: includedList, incIcon: incIcon, toast: toast,
    copyText: copyText, db: db, wireWaitlistLinks: wireWaitlistLinks
  };
})();
