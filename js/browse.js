// Go For Less: browse page. Reads public deals from Supabase and filters them on the page.
(function () {
  "use strict";

  var cfg = window.GFL_CONFIG || {};
  var grid = document.getElementById("grid");
  var empty = document.getElementById("empty");
  var chipsEl = document.getElementById("chips");
  var searchEl = document.getElementById("search");
  var countEl = document.getElementById("count");
  var toastEl = document.getElementById("toast");

  var deals = [];
  var selectedTag = null; // null means "All"
  var query = "";

  // Order matters: icons always show in this order, and only for included items.
  var INCLUSIONS = [
    { key: "flights", label: "Flights", svg: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>' },
    { key: "stay", label: "Stay", svg: '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/>' },
    { key: "transfers", label: "Transfers", svg: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>' },
    { key: "meals", label: "Meals", svg: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>' }
  ];

  // ---------- Helpers ----------

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function svgIcon(paths, label) {
    var wrap = el("span", "inc");
    wrap.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + "</svg>";
    wrap.setAttribute("role", "img");
    wrap.setAttribute("aria-label", label);
    wrap.title = label;
    return wrap;
  }

  function safeHttpsUrl(raw) {
    try {
      var u = new URL(String(raw || ""));
      return u.protocol === "https:" ? u.href : null;
    } catch (e) { return null; }
  }

  // Same rule as the app: whole calendar days from today to the end date, in local time.
  function daysLeft(endsAt) {
    var end = new Date(endsAt);
    if (isNaN(end)) return null;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var endDay = new Date(end); endDay.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((endDay - today) / 86400000));
  }

  function endsLabel(days) {
    if (days === 0) return "Ends today";
    if (days === 1) return "Ends tomorrow";
    return "Ends in " + days + " days";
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

  function tagLabel(tag) {
    var t = String(tag).trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function normalTags(deal) {
    return (Array.isArray(deal.tags) ? deal.tags : [])
      .map(function (t) { return String(t).trim().toLowerCase(); })
      .filter(Boolean);
  }

  var toastTimer;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    requestAnimationFrame(function () { toastEl.classList.add("show"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("show");
      setTimeout(function () { toastEl.hidden = true; }, 250);
    }, 2400);
  }

  // ---------- Rendering ----------

  function renderSkeletons() {
    grid.textContent = "";
    for (var i = 0; i < 6; i++) {
      var s = el("div", "card skeleton");
      s.appendChild(el("div", "photo"));
      s.appendChild(el("div", "line wide"));
      s.appendChild(el("div", "line"));
      grid.appendChild(s);
    }
  }

  function renderCard(deal) {
    var card = el("article", "card");

    var hasSlug = typeof deal.slug === "string" && deal.slug.trim() !== "";
    var link = el(hasSlug ? "a" : "div", "card-link");
    if (hasSlug) link.href = "/deal/?id=" + encodeURIComponent(deal.slug.trim());

    var photo = el("div", "photo");
    var src = safeHttpsUrl(deal.image_url);
    if (src) {
      var img = el("img");
      img.src = src;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.addEventListener("error", function () { img.remove(); });
      photo.appendChild(img);
    }

    var days = daysLeft(deal.ends_at);
    if (days != null) {
      var ends = el("span", "pill pill-ends" + (days <= 7 ? " urgent" : ""));
      ends.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
      ends.appendChild(document.createTextNode(endsLabel(days)));
      photo.appendChild(ends);
    }

    var price = el("span", "pill pill-price");
    price.appendChild(document.createTextNode("from "));
    price.appendChild(el("strong", null, formatPrice(deal.price_per_person)));
    price.appendChild(document.createTextNode(" pp"));
    photo.appendChild(price);

    link.appendChild(photo);

    var body = el("div", "card-body");
    body.appendChild(el("h3", "card-title", deal.title || ""));
    var place = [deal.destination, deal.country].filter(Boolean).join(", ");
    body.appendChild(el("p", "card-meta", place + " · " + nightsLabel(deal.nights)));

    var included = (Array.isArray(deal.inclusions) ? deal.inclusions : [])
      .map(function (s) { return String(s).trim().toLowerCase(); });
    var incRow = el("div", "incs");
    INCLUSIONS.forEach(function (inc) {
      if (included.indexOf(inc.key) !== -1) incRow.appendChild(svgIcon(inc.svg, inc.label + " included"));
    });
    if (incRow.childNodes.length) body.appendChild(incRow);

    link.appendChild(body);
    card.appendChild(link);

    var heart = el("button", "heart");
    heart.type = "button";
    heart.setAttribute("aria-label", "Save " + (deal.title || "deal"));
    heart.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>';
    heart.addEventListener("click", function () { toast("Save deals in the app"); });
    card.appendChild(heart);

    return card;
  }

  function renderChips() {
    var counts = {};
    deals.forEach(function (d) {
      normalTags(d).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    var tags = Object.keys(counts).sort(function (a, b) {
      return counts[b] - counts[a] || a.localeCompare(b);
    });

    chipsEl.textContent = "";
    if (!tags.length) { chipsEl.hidden = true; return; }
    chipsEl.hidden = false;

    [null].concat(tags).forEach(function (tag) {
      var chip = el("button", "chip", tag == null ? "All" : tagLabel(tag));
      chip.type = "button";
      var on = tag === selectedTag;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) chip.classList.add("selected");
      chip.addEventListener("click", function () {
        selectedTag = tag;
        renderChips();
        renderGrid();
      });
      chipsEl.appendChild(chip);
    });
  }

  function matches(deal) {
    if (selectedTag && normalTags(deal).indexOf(selectedTag) === -1) return false;
    if (!query) return true;
    var hay = [deal.title, deal.destination, deal.country].concat(normalTags(deal)).join(" ").toLowerCase();
    return query.split(/\s+/).every(function (word) { return hay.indexOf(word) !== -1; });
  }

  function showEmpty(title, text, withReset) {
    empty.textContent = "";
    empty.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>';
    empty.appendChild(el("h2", null, title));
    empty.appendChild(el("p", null, text));
    if (withReset) {
      var btn = el("button", "btn-outline", "Clear search and filters");
      btn.type = "button";
      btn.addEventListener("click", function () {
        query = ""; searchEl.value = ""; selectedTag = null;
        renderChips(); renderGrid();
      });
      empty.appendChild(btn);
    }
    empty.hidden = false;
  }

  function renderGrid() {
    grid.textContent = "";
    grid.setAttribute("aria-busy", "false");
    empty.hidden = true;

    if (!deals.length) {
      showEmpty("New deals are on the way", "We're lining up our first public holiday packages. Check back soon, or get the app to hear first.", false);
      countEl.textContent = "No deals yet.";
      return;
    }

    var shown = deals.filter(matches);
    shown.forEach(function (d) { grid.appendChild(renderCard(d)); });
    countEl.textContent = shown.length + (shown.length === 1 ? " deal" : " deals") + " shown.";
    if (!shown.length) {
      showEmpty("No deals match", "Try a different search or another filter.", true);
    }
  }

  // ---------- Data ----------

  function load() {
    renderSkeletons();
    if (!window.supabase || !cfg.supabaseUrl || !cfg.supabaseKey) {
      console.error("Go For Less: Supabase library or settings missing.");
      deals = []; renderChips(); renderGrid();
      return;
    }
    var client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    client
      .from("deals")
      .select("slug,title,destination,country,nights,price_per_person,currency,inclusions,tags,image_url,ends_at,added_at")
      .eq("is_public", true)
      .eq("status", "published")
      .gt("ends_at", new Date().toISOString())
      .order("added_at", { ascending: false })
      .limit(200)
      .then(function (res) {
        if (res.error) {
          console.error("Go For Less: could not load deals.", res.error.message);
          deals = [];
        } else {
          deals = res.data || [];
        }
        renderChips();
        renderGrid();
      }, function (err) {
        console.error("Go For Less: could not load deals.", err);
        deals = []; renderChips(); renderGrid();
      });
  }

  searchEl.addEventListener("input", function () {
    query = searchEl.value.trim().toLowerCase();
    if (deals.length) renderGrid();
  });

  load();
})();
