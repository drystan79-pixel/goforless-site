// Go For Less: browse page. Reads public deals from Supabase and filters them on the page.
(function () {
  "use strict";

  var G = window.GFL;
  var el = G.el;
  var grid = document.getElementById("grid");
  var empty = document.getElementById("empty");
  var chipsEl = document.getElementById("chips");
  var searchEl = document.getElementById("search");
  var countEl = document.getElementById("count");

  var deals = [];
  var selectedTag = null; // null means "All"
  var query = "";

  function tagLabel(tag) {
    var t = String(tag).trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function normalTags(deal) {
    return (Array.isArray(deal.tags) ? deal.tags : [])
      .map(function (t) { return String(t).trim().toLowerCase(); })
      .filter(Boolean);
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
    var link = el("a", "card-link");
    link.href = "/deal/?id=" + encodeURIComponent(deal.slug.trim());

    var photo = el("div", "photo");
    var src = G.safeHttpsUrl(deal.image_url);
    if (src) {
      var img = el("img");
      img.alt = "";
      img.loading = "lazy";
      G.setPhoto(img, src, "(min-width: 980px) 520px, (min-width: 640px) 68vw, 135vw");
      img.decoding = "async";
      img.addEventListener("error", function () { img.remove(); });
      photo.appendChild(img);
    }

    var ends = G.endsPill(deal.ends_at);
    if (ends) photo.appendChild(ends);

    var price = el("span", "pill pill-price");
    price.appendChild(document.createTextNode("from "));
    price.appendChild(el("strong", null, G.formatPrice(deal.price_per_person)));
    price.appendChild(document.createTextNode(" pp"));
    photo.appendChild(price);

    link.appendChild(photo);

    var body = el("div", "card-body");
    body.appendChild(el("h3", "card-title", deal.title || ""));
    var place = [deal.destination, deal.country].filter(Boolean).join(", ");
    body.appendChild(el("p", "card-meta", place + " · " + G.nightsLabel(deal.nights)));

    var incs = G.includedList(deal);
    if (incs.length) {
      var incRow = el("div", "incs");
      incs.forEach(function (inc) { incRow.appendChild(G.incIcon(inc)); });
      body.appendChild(incRow);
    }

    link.appendChild(body);
    card.appendChild(link);

    var heart = el("button", "heart");
    heart.type = "button";
    heart.setAttribute("aria-label", "Save " + (deal.title || "deal"));
    heart.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>';
    heart.addEventListener("click", function () { G.toast("Save deals in the app"); });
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
    empty.innerHTML = G.ICONS.plane;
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

  function done(rows) {
    // Deals without a slug have no deal page, so they are not shown.
    deals = (rows || []).filter(function (d) {
      return typeof d.slug === "string" && d.slug.trim() !== "";
    });
    renderChips();
    renderGrid();
  }

  function load() {
    renderSkeletons();
    var client = G.db();
    if (!client) {
      console.error("Go For Less: Supabase library or settings missing.");
      return done([]);
    }
    client
      .from("deals")
      .select("slug,title,destination,country,nights,price_per_person,currency,inclusions,tags,image_url,ends_at,added_at")
      .eq("is_public", true)
      .eq("status", "published")
      .gt("ends_at", new Date().toISOString())
      .order("added_at", { ascending: false })
      .limit(200)
      .then(function (res) {
        if (res.error) console.error("Go For Less: could not load deals.", res.error.message);
        done(res.error ? [] : res.data);
      }, function (err) {
        console.error("Go For Less: could not load deals.", err);
        done([]);
      });
  }

  searchEl.addEventListener("input", function () {
    query = searchEl.value.trim().toLowerCase();
    if (deals.length) renderGrid();
  });

  G.wireWaitlistLinks();
  load();
})();
