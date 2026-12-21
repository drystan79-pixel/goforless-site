// Go For Less: one deal page at /deal/?id=SLUG. Shows only public, published, unexpired deals.
(function () {
  "use strict";

  var G = window.GFL;
  var el = G.el;
  var root = document.getElementById("deal");
  var bar = document.getElementById("mobile-bar");
  var shareBtn = document.getElementById("share");

  var NOTE = "You'll book on the seller's site. Prices can change. We may earn a commission at no extra cost to you.";

  function formatDate(raw) {
    if (!raw) return null;
    // Plain dates ("2027-03-12") are read as local dates so they don't shift a day.
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(raw));
    var d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(raw);
    if (isNaN(d)) return null;
    return d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
  }

  function setMeta(deal, place) {
    document.title = deal.title + " · " + place + " | Go For Less";
    var desc = (deal.description || "").replace(/\s+/g, " ").trim();
    if (!desc) desc = G.nightsLabel(deal.nights) + " in " + place + " from " + G.formatPrice(deal.price_per_person) + " per person.";
    if (desc.length > 155) desc = desc.slice(0, 152).replace(/\s+\S*$/, "") + "...";
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", desc);
  }

  function photosOf(deal) {
    var list = [deal.image_url].concat(Array.isArray(deal.gallery_urls) ? deal.gallery_urls : []);
    var seen = {};
    return list.map(G.safeHttpsUrl).filter(function (u) {
      if (!u || seen[u]) return false;
      seen[u] = true;
      return true;
    }).slice(0, 3);
  }

  // The width each gallery photo needs to fill its box (crop included). The gallery spans the
  // whole page (at most 1160px wide); on phones it's 260px tall, so photos fill it by height.
  function gallerySizes(count, index) {
    if (index > 0) return "(min-width: 1200px) 640px, 50vw";
    if (count <= 1) return "(min-width: 1200px) 1160px, (min-width: 640px) calc(100vw - 40px), 130vw";
    return "(min-width: 1200px) 780px, (min-width: 640px) 66vw, 130vw";
  }

  function renderGallery(deal) {
    var photos = photosOf(deal);
    var gallery = el("div", "gallery count-" + Math.max(1, photos.length));
    var slots = photos.length ? photos : [null];
    slots.forEach(function (src, i) {
      var p = el("div", "photo " + (i === 0 ? "g-main" : "g-side"));
      if (src) {
        var img = el("img");
        img.alt = i === 0 ? deal.title : "";
        img.decoding = "async";
        if (i > 0) img.loading = "lazy";
        G.setPhoto(img, src, gallerySizes(photos.length, i));
        img.addEventListener("error", function () { img.remove(); });
        p.appendChild(img);
      }
      gallery.appendChild(p);
    });
    var ends = G.endsPill(deal.ends_at);
    if (ends) gallery.appendChild(ends);
    return gallery;
  }

  function section(title) {
    var s = el("section", "deal-section");
    s.appendChild(el("h2", null, title));
    return s;
  }

  function renderIncluded(deal) {
    var incs = G.includedList(deal);
    var details = (Array.isArray(deal.included_details) ? deal.included_details : [])
      .map(function (s) { return String(s).trim(); }).filter(Boolean);
    if (!incs.length && !details.length) return null;

    var s = section("What's included");
    if (incs.length) {
      var row = el("ul", "inc-list");
      incs.forEach(function (inc) {
        var li = el("li");
        li.appendChild(G.incIcon(inc, false));
        li.appendChild(el("span", null, inc.label));
        row.appendChild(li);
      });
      s.appendChild(row);
    }
    if (details.length) {
      var ul = el("ul", "detail-list");
      details.forEach(function (d) { ul.appendChild(el("li", null, d)); });
      s.appendChild(ul);
    }
    return s;
  }

  function renderGoodToKnow(deal) {
    var rows = [];
    var start = formatDate(deal.travel_start_date);
    var end = formatDate(deal.travel_end_date);
    if (start && end) rows.push(["Travel dates", start + " to " + end]);
    else if (start) rows.push(["Travel dates", "From " + start]);
    else if (end) rows.push(["Travel dates", "Until " + end]);

    var bookBy = formatDate(deal.ends_at);
    if (bookBy) rows.push(["Book by", bookBy]);

    var seller = (deal.seller_name || deal.partner_name || "").trim();
    if (seller) rows.push(["Sold by", seller]);

    if (!rows.length) return null;
    var s = section("Good to know");
    var dl = el("dl", "facts");
    rows.forEach(function (r) {
      var div = el("div");
      div.appendChild(el("dt", null, r[0]));
      div.appendChild(el("dd", null, r[1]));
      dl.appendChild(div);
    });
    s.appendChild(dl);
    return s;
  }

  function viewDealLink(url, cls) {
    var a = el("a", cls, "View deal");
    if (url) {
      a.href = url;
      a.target = "_blank";
      a.rel = "sponsored noopener";
    } else {
      a.setAttribute("aria-disabled", "true");
      a.classList.add("disabled");
    }
    return a;
  }

  function renderPriceBox(deal, sellerUrl) {
    var box = el("aside", "price-box");
    box.setAttribute("aria-label", "Price");
    var save = G.savingsPill(deal, "pb-save");
    if (save) box.appendChild(save);
    box.appendChild(el("p", "pb-from", "from"));
    var price = el("p", "pb-price");
    price.appendChild(el("strong", null, G.formatPrice(deal.price_per_person)));
    price.appendChild(document.createTextNode(" per person"));
    box.appendChild(price);
    box.appendChild(el("p", "pb-total", "All-in · " + G.formatPrice(Number(deal.price_per_person) * 2) + " total for 2"));
    var notes = el("div", "pb-notes");
    G.priceNotes(deal, "pb-note-line").forEach(function (p) { notes.appendChild(p); });
    box.appendChild(notes);

    box.appendChild(viewDealLink(sellerUrl, "btn-primary btn-block"));

    var plan = el("a", "btn-outline btn-block", "Plan it with friends");
    plan.href = G.cfg.waitlistUrl || "#";
    plan.target = "_blank";
    plan.rel = "noopener";
    box.appendChild(plan);

    box.appendChild(el("p", "pb-note", NOTE));
    return box;
  }

  function renderMobileBar(deal, sellerUrl) {
    bar.textContent = "";
    var p = el("div", "mb-price");
    p.appendChild(el("span", "mb-from", "from"));
    var strong = el("span", "mb-amount");
    strong.appendChild(el("strong", null, G.formatPrice(deal.price_per_person)));
    strong.appendChild(document.createTextNode(" pp"));
    p.appendChild(strong);
    bar.appendChild(p);
    bar.appendChild(viewDealLink(sellerUrl, "btn-primary"));
    bar.hidden = false;
    document.body.classList.add("has-mobile-bar");
  }

  function render(deal) {
    var place = [deal.destination, deal.country].filter(Boolean).join(", ");
    var sellerUrl = G.safeHttpsUrl(deal.affiliate_url) || G.safeHttpsUrl(deal.deal_url);
    setMeta(deal, place);

    root.textContent = "";
    root.setAttribute("aria-busy", "false");
    root.appendChild(renderGallery(deal));

    var layout = el("div", "deal-layout");
    var main = el("div", "deal-main");
    main.appendChild(el("h1", "deal-title", deal.title));
    main.appendChild(el("p", "deal-meta", place + " · " + G.nightsLabel(deal.nights)));

    var desc = (deal.description || "").replace(/\r\n?/g, "\n").trim();
    var aboutSection = null;
    if (desc) {
      aboutSection = section("About this package");
      desc.split(/\n\s*\n/).forEach(function (para) {
        if (para.trim()) aboutSection.appendChild(el("p", "deal-desc", para.trim()));
      });
    }
    [renderIncluded(deal), aboutSection, renderGoodToKnow(deal)].forEach(function (s) {
      if (s) main.appendChild(s);
    });

    layout.appendChild(main);
    layout.appendChild(renderPriceBox(deal, sellerUrl));
    root.appendChild(layout);

    renderMobileBar(deal, sellerUrl);
    shareBtn.hidden = false;
    shareBtn.onclick = function () { share(deal); };
  }

  function share(deal) {
    var url = location.href;
    if (navigator.share) {
      navigator.share({ title: deal.title, text: deal.title + " on Go For Less", url: url })
        .catch(function (err) { if (err && err.name !== "AbortError") copyLink(url); });
    } else {
      copyLink(url);
    }
  }

  function copyLink(url) {
    G.copyText(url).then(function () { G.toast("Link copied"); },
      function () { G.toast("Couldn't copy. Copy the address from your browser."); });
  }

  function renderMissing() {
    document.title = "Deal not found | Go For Less";
    root.textContent = "";
    root.setAttribute("aria-busy", "false");
    var box = el("div", "empty");
    box.innerHTML = G.ICONS.plane;
    box.appendChild(el("h1", "empty-title", "This deal has ended or doesn't exist"));
    box.appendChild(el("p", null, "It may have sold out or the link may be wrong. There are plenty more to explore."));
    var a = el("a", "btn-primary", "Browse all deals");
    a.href = "/";
    box.appendChild(a);
    root.appendChild(box);
  }

  function load() {
    G.wireWaitlistLinks();
    var slug = (new URLSearchParams(location.search).get("id") || "").trim();
    var client = G.db();
    if (!slug || slug.length > 200 || !client) return renderMissing();

    client
      .from("deals")
      .select("slug,title,destination,country,nights,price_per_person,currency,inclusions,included_details,description,image_url,gallery_urls,ends_at,travel_start_date,travel_end_date,seller_name,partner_name,deal_url,affiliate_url,savings_percent,pricing_basis,last_verified_at")
      .eq("slug", slug)
      .eq("is_public", true)
      .eq("status", "published")
      .gt("ends_at", new Date().toISOString())
      .limit(1)
      .maybeSingle()
      .then(function (res) {
        if (res.error) console.error("Go For Less: could not load deal.", res.error.message);
        if (res.error || !res.data) return renderMissing();
        render(res.data);
      }, function (err) {
        console.error("Go For Less: could not load deal.", err);
        renderMissing();
      });
  }

  load();
})();
