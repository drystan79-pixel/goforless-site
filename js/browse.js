// Go For Less: browse page. Reads public deals from Supabase, then filters and sorts them on the page.
(function () {
  "use strict";

  var G = window.GFL;
  var el = G.el;
  var grid = document.getElementById("grid");
  var empty = document.getElementById("empty");
  var countEl = document.getElementById("count");
  var filtersEl = document.getElementById("filters");
  var sortEl = document.getElementById("sort");

  var HERO_PHOTO = "https://images.pexels.com/photos/37943870/pexels-photo-37943870.jpeg";
  var CARD_SIZES = "(min-width: 980px) 520px, (min-width: 640px) 68vw, 135vw";
  var PRICE_LIMITS = [1500, 2000, 2500, 3000];
  var WHO = ["Couples", "Family", "Friends"];
  var ARROW = '<svg class="fb-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  var deals = [];
  var sortBy = "newest";
  // Applied filters. where/inc: lists (where matches any, inc must have all). price/who: one value or null.
  var applied = emptyState();

  function emptyState() { return { where: [], inc: [], price: null, who: null }; }

  // ---------- Deal facts ----------

  function lowerTags(deal) {
    return (Array.isArray(deal.tags) ? deal.tags : [])
      .map(function (t) { return String(t).trim().toLowerCase(); });
  }

  function incKeys(deal) {
    return G.includedList(deal).map(function (inc) { return inc.key; });
  }

  function country(deal) { return String(deal.country || "").trim(); }

  // ---------- Filters ----------

  // The four filters: how each one's options are listed, matched and shown on its bubble.
  var FILTERS = [
    {
      key: "where", label: "Where", multi: true,
      options: function () {
        var seen = {};
        deals.forEach(function (d) { var c = country(d); if (c) seen[c] = true; });
        return Object.keys(seen).sort(function (a, b) { return a.localeCompare(b); })
          .map(function (c) { return { value: c, label: c }; });
      },
      test: function (deal, values) { return values.indexOf(country(deal)) !== -1; }
    },
    {
      key: "inc", label: "What's included", multi: true,
      options: function () {
        return G.INCLUSIONS.map(function (inc) { return { value: inc.key, label: inc.label }; });
      },
      test: function (deal, values) {
        var have = incKeys(deal);
        return values.every(function (v) { return have.indexOf(v) !== -1; });
      }
    },
    {
      key: "price", label: "Price", multi: false,
      options: function () {
        return PRICE_LIMITS.map(function (n) { return { value: n, label: "Under " + G.formatPrice(n) }; });
      },
      test: function (deal, value) { return Number(deal.price_per_person) < value; }
    },
    {
      key: "who", label: "Who's going", multi: false,
      options: function () { return WHO.map(function (w) { return { value: w, label: w }; }); },
      test: function (deal, value) { return lowerTags(deal).indexOf(value.toLowerCase()) !== -1; }
    }
  ];

  function isSet(f, state) {
    var v = state[f.key];
    return f.multi ? v.length > 0 : v != null;
  }

  function anySet(state) { return FILTERS.some(function (f) { return isSet(f, state); }); }

  // A deal passes when it matches every set filter, except `skipKey` (used for option counts).
  function passes(deal, state, skipKey) {
    return FILTERS.every(function (f) {
      if (f.key === skipKey || !isSet(f, state)) return true;
      return f.test(deal, state[f.key]);
    });
  }

  function countFor(state) {
    return deals.filter(function (d) { return passes(d, state); }).length;
  }

  function bubbleText(f) {
    if (!isSet(f, applied)) return f.label;
    var v = applied[f.key];
    var labels = {};
    f.options().forEach(function (o) { labels[o.value] = o.label; });
    if (!f.multi) return labels[v] || String(v);
    return (labels[v[0]] || v[0]) + (v.length > 1 ? " +" + (v.length - 1) : "");
  }

  function packagesText(n) { return n + (n === 1 ? " package" : " packages"); }
  function showText(n) { return "Show " + n + (n === 1 ? " deal" : " deals"); }

  function copyState(state) {
    return { where: state.where.slice(), inc: state.inc.slice(), price: state.price, who: state.who };
  }

  // ---------- Filter bubbles and panel ----------

  var bubbles = {};
  var clearAllBtn;
  var openFilter = null;   // the filter whose panel is open
  var draft = null;        // its choices while the panel is open; applied by "Show X deals"
  var panel = null;
  var backdrop = el("div", "fbackdrop");
  backdrop.hidden = true;
  document.body.appendChild(backdrop);
  var phoneQuery = window.matchMedia("(max-width: 639px)");

  function renderBubbles() {
    filtersEl.textContent = "";
    FILTERS.forEach(function (f) {
      var box = el("div", "fbox");
      var b = el("button", "fbubble");
      b.type = "button";
      b.id = "fb-" + f.key;
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-expanded", "false");
      b.addEventListener("click", function () {
        if (openFilter === f) closePanel(true); else openPanel(f);
      });
      box.appendChild(b);
      filtersEl.appendChild(box);
      bubbles[f.key] = b;
    });
    clearAllBtn = el("button", "clear-all", "Clear all");
    clearAllBtn.type = "button";
    clearAllBtn.addEventListener("click", clearAll);
    filtersEl.appendChild(clearAllBtn);
    updateBubbles();
  }

  function clearAll() {
    applied = emptyState();
    update();
    bubbles.where.focus();
  }

  function updateBubbles() {
    FILTERS.forEach(function (f) {
      var b = bubbles[f.key];
      if (!b) return;
      var on = isSet(f, applied);
      b.classList.toggle("on", on);
      b.textContent = "";
      b.appendChild(el("span", "fb-text", bubbleText(f)));
      b.insertAdjacentHTML("beforeend", ARROW);
      b.setAttribute("aria-label", f.label + (on ? ": " + bubbleText(f) : ""));
    });
    if (clearAllBtn) clearAllBtn.hidden = !anySet(applied);
  }

  function openPanel(f) {
    if (openFilter) closePanel(false);
    openFilter = f;
    draft = copyState(applied);

    panel = el("div", "fpanel");
    panel.id = "fpanel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-labelledby", "fpanel-title");
    var head = el("h2", "fpanel-title", f.label);
    head.id = "fpanel-title";
    panel.appendChild(head);

    var list = el("fieldset", "fopts");
    list.appendChild(el("legend", "visually-hidden", f.label + (f.multi ? ", pick any" : ", pick one")));
    panel.appendChild(list);

    var foot = el("div", "fpanel-foot");
    var clear = el("button", "btn-text", "Clear");
    clear.type = "button";
    clear.addEventListener("click", function () {
      draft[f.key] = f.multi ? [] : null;
      fillOptions();
      var firstInput = list.querySelector("input:not([disabled])");
      if (firstInput) firstInput.focus();
    });
    var show = el("button", "btn-primary fpanel-show");
    show.type = "button";
    show.addEventListener("click", function () {
      applied = draft;
      closePanel(true);
      update();
    });
    foot.appendChild(clear);
    foot.appendChild(show);
    panel.appendChild(foot);

    function fillOptions() {
      list.querySelectorAll(".fopt").forEach(function (n) { n.remove(); });
      f.options().forEach(function (o, i) {
        var checked = f.multi ? draft[f.key].indexOf(o.value) !== -1 : draft[f.key] === o.value;
        // Deals this option on its own would show, with the other filters as they are now.
        var single = f.multi ? [o.value] : o.value;
        var n = deals.filter(function (d) { return passes(d, draft, f.key) && f.test(d, single); }).length;

        var label = el("label", "fopt");
        var input = el("input");
        input.type = f.multi ? "checkbox" : "radio";
        input.name = "f-" + f.key;
        input.value = String(o.value);
        input.id = "f-" + f.key + "-" + i;
        input.checked = checked;
        input.disabled = n === 0 && !checked;
        input.addEventListener("change", function () {
          if (f.multi) {
            var next = draft[f.key].filter(function (v) { return v !== o.value; });
            if (input.checked) next.push(o.value);
            draft[f.key] = next;
          } else {
            draft[f.key] = input.checked ? o.value : null;
          }
          var id = input.id;
          fillOptions();
          var again = document.getElementById(id);
          if (again) again.focus();
        });
        label.appendChild(input);
        label.appendChild(el("span", "fopt-name", o.label));
        var c = el("span", "fopt-count", String(n));
        c.setAttribute("aria-label", n + (n === 1 ? " deal" : " deals"));
        label.appendChild(c);
        list.appendChild(label);
      });
      show.textContent = showText(countFor(draft));
      clear.disabled = !isSet(f, draft);
    }
    fillOptions();

    var b = bubbles[f.key];
    b.setAttribute("aria-expanded", "true");
    b.setAttribute("aria-controls", "fpanel");
    b.parentNode.appendChild(panel);
    placePanel(b);
    var first = panel.querySelector("input:checked") || panel.querySelector("input:not([disabled])") || show;
    first.focus();
  }

  // Desktop: dropdown under the bubble, kept inside the page. Phones: CSS makes it a bottom sheet.
  function placePanel(bubble) {
    var sheet = phoneQuery.matches;
    backdrop.hidden = !sheet;
    document.body.classList.toggle("sheet-open", sheet);
    panel.classList.remove("align-right");
    if (sheet) return;
    var rect = bubble.getBoundingClientRect();
    if (rect.left + 340 > document.documentElement.clientWidth) panel.classList.add("align-right");
  }

  // Closing without "Show X deals" keeps the filters as they were.
  function closePanel(returnFocus) {
    if (!openFilter) return;
    var b = bubbles[openFilter.key];
    b.setAttribute("aria-expanded", "false");
    b.removeAttribute("aria-controls");
    if (panel) panel.remove();
    panel = null;
    openFilter = null;
    draft = null;
    backdrop.hidden = true;
    document.body.classList.remove("sheet-open");
    if (returnFocus) b.focus();
  }

  function insideOpen(target) {
    return panel && (panel.contains(target) || bubbles[openFilter.key].contains(target));
  }

  document.addEventListener("keydown", function (e) {
    if (!openFilter) return;
    if (e.key === "Escape") { e.preventDefault(); closePanel(true); return; }
    // Phones: keep Tab inside the sheet while it's open.
    if (e.key === "Tab" && phoneQuery.matches && panel) {
      var items = Array.prototype.filter.call(
        panel.querySelectorAll("input:not([disabled]), button:not([disabled])"),
        function (n) { return n.offsetParent !== null; });
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // A click or focus outside the panel and its bubble closes it.
  document.addEventListener("mousedown", function (e) {
    if (openFilter && !insideOpen(e.target)) closePanel(false);
  });
  document.addEventListener("focusin", function (e) {
    if (openFilter && !insideOpen(e.target)) closePanel(false);
  });
  window.addEventListener("resize", function () {
    if (panel) placePanel(bubbles[openFilter.key]);
  });

  // ---------- Sorting ----------

  function byNewest(a, b) { return String(b.added_at || "").localeCompare(String(a.added_at || "")); }

  function sorted(list) {
    var copy = list.slice();
    if (sortBy === "price") {
      copy.sort(function (a, b) { return (Number(a.price_per_person) - Number(b.price_per_person)) || byNewest(a, b); });
    } else if (sortBy === "savings") {
      // Highest saving first; deals with no saving go last.
      copy.sort(function (a, b) {
        var sa = G.savingsPercent(a), sb = G.savingsPercent(b);
        if (sa == null && sb == null) return byNewest(a, b);
        if (sa == null) return 1;
        if (sb == null) return -1;
        return (sb - sa) || byNewest(a, b);
      });
    } else {
      copy.sort(byNewest);
    }
    return copy;
  }

  // ---------- Rendering ----------

  function renderHero() {
    var img = document.getElementById("hero-img");
    if (!img) return;
    // Full page width (at most 1160px). On phones the 300px height decides, so it needs more width.
    G.setPhoto(img, HERO_PHOTO, "(min-width: 1200px) 1160px, (min-width: 640px) calc(100vw - 40px), 160vw");
  }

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

  // White price pill with the Seafoam saving sliding out from behind it.
  function priceRow(deal) {
    var row = el("div", "price-row");
    var price = el("span", "price-pill");
    price.appendChild(el("span", "pp-small", "from "));
    price.appendChild(el("strong", "pp-amount", G.formatPrice(deal.price_per_person)));
    price.appendChild(el("span", "pp-small", " pp"));
    row.appendChild(price);
    var save = G.savingsPill(deal, "save-pill");
    if (save) row.appendChild(save);
    return row;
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
      img.decoding = "async";
      G.setPhoto(img, src, CARD_SIZES);
      img.addEventListener("error", function () { img.remove(); });
      photo.appendChild(img);
    }
    var ends = G.endsPill(deal.ends_at);
    if (ends) photo.appendChild(ends);
    photo.appendChild(priceRow(deal));
    link.appendChild(photo);

    var body = el("div", "card-body");
    body.appendChild(el("h3", "card-title", deal.title || ""));
    var place = [deal.destination, deal.country].filter(Boolean).join(", ");
    body.appendChild(el("p", "card-meta", place + " · " + G.nightsLabel(deal.nights)));

    var incs = G.includedList(deal);
    if (incs.length) {
      var incRow = el("ul", "incs");
      incRow.setAttribute("aria-label", "Included");
      incs.forEach(function (inc) {
        var li = el("li", "inc-item");
        li.appendChild(G.incIcon(inc, false));
        li.appendChild(el("span", null, inc.label));
        incRow.appendChild(li);
      });
      body.appendChild(incRow);
    }
    var notes = el("div", "card-notes");
    G.priceNotes(deal, "card-note").forEach(function (p) { notes.appendChild(p); });
    body.appendChild(notes);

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

  function showEmpty(title, text, withReset) {
    empty.innerHTML = G.ICONS.plane;
    empty.appendChild(el("h2", null, title));
    empty.appendChild(el("p", null, text));
    if (withReset) {
      var btn = el("button", "btn-outline", "Clear all filters");
      btn.type = "button";
      btn.addEventListener("click", clearAll);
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
      countEl.textContent = packagesText(0);
      return;
    }

    var shown = sorted(deals.filter(function (d) { return passes(d, applied); }));
    shown.forEach(function (d) { grid.appendChild(renderCard(d)); });
    countEl.textContent = packagesText(shown.length);
    if (!shown.length) {
      showEmpty("No packages match these filters", "Try removing a filter or two to see more deals.", true);
    }
  }

  function update() {
    updateBubbles();
    renderGrid();
  }

  // ---------- Data ----------

  function done(rows) {
    // Deals without a slug have no deal page, so they are not shown.
    deals = (rows || []).filter(function (d) {
      return typeof d.slug === "string" && d.slug.trim() !== "";
    });
    renderBubbles();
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
      .select("slug,title,destination,country,nights,price_per_person,currency,inclusions,tags,image_url,ends_at,added_at,savings_percent,pricing_basis,last_verified_at")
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

  sortEl.addEventListener("change", function () {
    sortBy = sortEl.value;
    if (deals.length) renderGrid();
  });

  renderHero();
  G.wireWaitlistLinks();
  load();
})();
