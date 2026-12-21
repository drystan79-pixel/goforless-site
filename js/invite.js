// Go For Less: trip invite page at /t/?c=CODE.
// Shows only what get_trip_invite_preview returns: trip name, member count and up to 6 public deals.
(function () {
  "use strict";

  var G = window.GFL;
  var el = G.el;
  var root = document.getElementById("invite");

  function waitlistButton(text) {
    var a = el("a", "btn-primary", text || "Get the app");
    a.href = G.cfg.waitlistUrl || "#";
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  function renderInvalid() {
    root.textContent = "";
    root.setAttribute("aria-busy", "false");
    var box = el("div", "empty");
    box.innerHTML = G.ICONS.plane;
    box.appendChild(el("h1", "empty-title", "This invite isn't working"));
    box.appendChild(el("p", null, "The code may have expired, been used up, or been copied incorrectly. Ask your friend to send a new invite from the app."));
    var a = el("a", "btn-primary", "Browse deals");
    a.href = "/";
    box.appendChild(a);
    root.appendChild(box);
  }

  function dealCard(d) {
    var hasSlug = typeof d.slug === "string" && d.slug.trim() !== "";
    var card = el(hasSlug ? "a" : "div", "mini-card");
    if (hasSlug) card.href = "/deal/?id=" + encodeURIComponent(d.slug.trim());

    var photo = el("div", "mini-photo");
    var src = G.safeHttpsUrl(d.photo_url);
    if (src) {
      var img = el("img");
      img.alt = ""; img.loading = "lazy"; img.decoding = "async";
      G.setPhoto(img, src, "(min-width: 980px) 270px, (min-width: 640px) 45vw, 68vw");
      img.addEventListener("error", function () { img.remove(); });
      photo.appendChild(img);
    }
    card.appendChild(photo);

    var body = el("div", "mini-body");
    body.appendChild(el("p", "mini-title", d.title || ""));
    var price = el("p", "mini-price");
    price.appendChild(document.createTextNode("from "));
    price.appendChild(el("strong", null, G.formatPrice(d.price_per_person)));
    price.appendChild(document.createTextNode(" pp"));
    body.appendChild(price);
    card.appendChild(body);
    return card;
  }

  function codeBlock(code) {
    var wrap = el("section", "code-box");
    wrap.appendChild(el("h2", null, "Your invite code"));
    var codeEl = el("p", "invite-code");
    codeEl.setAttribute("aria-label", "Invite code " + code);
    // Shown in groups of 8 for easy reading. The Copy button copies the exact code.
    for (var i = 0; i < code.length; i += 8) {
      codeEl.appendChild(el("span", null, code.slice(i, i + 8)));
    }
    wrap.appendChild(codeEl);

    var btn = el("button", "btn-outline copy-btn", "Copy code");
    btn.type = "button";
    btn.addEventListener("click", function () {
      G.copyText(code).then(function () {
        G.toast("Code copied");
        btn.textContent = "Copied";
        setTimeout(function () { btn.textContent = "Copy code"; }, 2000);
      }, function () { G.toast("Couldn't copy. Select the code and copy it."); });
    });
    wrap.appendChild(btn);
    return wrap;
  }

  function render(preview, code) {
    root.textContent = "";
    root.setAttribute("aria-busy", "false");

    var head = el("section", "invite-head");
    head.appendChild(el("p", "eyebrow", "You're invited to plan a trip"));
    head.appendChild(el("h1", null, String(preview.trip_name || "")));
    var n = Number(preview.member_count) || 0;
    head.appendChild(el("p", "invite-meta", n + (n === 1 ? " person planning" : " people planning")));
    root.appendChild(head);

    var deals = Array.isArray(preview.deals) ? preview.deals : [];
    if (deals.length) {
      var ds = el("section", "invite-deals");
      ds.appendChild(el("h2", null, "Deals in this trip"));
      var grid = el("div", "mini-grid");
      deals.forEach(function (d) { grid.appendChild(dealCard(d)); });
      ds.appendChild(grid);
      root.appendChild(ds);
    }

    var join = el("div", "invite-join");
    join.appendChild(codeBlock(code));

    var steps = el("section", "steps-box");
    steps.appendChild(el("h2", null, "How to join"));
    var ol = el("ol", "steps");
    ol.appendChild(el("li", null, "Get the Go For Less app"));
    ol.appendChild(el("li", null, "Open Trips, tap Join a trip and paste the code"));
    steps.appendChild(ol);
    steps.appendChild(waitlistButton("Get the app"));
    join.appendChild(steps);

    root.appendChild(join);
    document.title = "Join " + String(preview.trip_name || "a trip") + " | Go For Less";
  }

  function load() {
    G.wireWaitlistLinks();
    var raw = new URLSearchParams(location.search).get("c") || "";
    var code = raw.replace(/\s+/g, "").toLowerCase();
    var client = G.db();
    // Same format the server accepts: 64 hex characters. Anything else can't be valid.
    if (!/^[0-9a-f]{64}$/.test(code) || !client) return renderInvalid();

    client.rpc("get_trip_invite_preview", { p_code: code }).then(function (res) {
      if (res.error) console.error("Go For Less: could not check invite.", res.error.message);
      if (res.error || !res.data || typeof res.data !== "object") return renderInvalid();
      render(res.data, code);
    }, function (err) {
      console.error("Go For Less: could not check invite.", err);
      renderInvalid();
    });
  }

  load();
})();
