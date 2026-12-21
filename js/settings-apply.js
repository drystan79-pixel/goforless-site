// Go For Less: reads /settings.js (window.GFL_SETTINGS) and applies it.
// Runs in the <head>, before the page draws, so colours never flash. Every setting is
// checked: anything missing, blank or not valid falls back to the normal value below,
// and if settings.js is missing or broken the site keeps its normal look.
(function () {
  "use strict";

  var DEFAULTS = {
    bannerPhoto: "https://images.pexels.com/photos/37943870/pexels-photo-37943870.jpeg",
    bannerPhotoPosition: "50% 68%",
    bannerHeading: "Explore holiday packages",
    bannerText: "Flights, stays and getaways from Australia, all in one calm, simple place.",
    colours: {
      mainDark: "#133C3B",
      accent: "#0D9488",
      savingsPill: "#2DD4BF",
      savingsPillText: "#133C3B",
      urgent: "#C2412F"
    }
  };

  // Which CSS variable each colour setting controls.
  var COLOUR_VARS = {
    mainDark: "--lagoon",
    accent: "--teal",
    savingsPill: "--seafoam",
    savingsPillText: "--seafoam-text",
    urgent: "--coral-text"
  };

  function text(value, fallback, maxLength) {
    if (typeof value !== "string") return fallback;
    var v = value.replace(/\s+/g, " ").trim();
    return v && v.length <= maxLength ? v : fallback;
  }

  function colour(value, fallback) {
    if (typeof value !== "string") return fallback;
    var v = value.trim();
    // A # code with 3 or 6 characters, e.g. "#0D9488".
    return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ? v : fallback;
  }

  function photo(value, fallback) {
    if (typeof value !== "string") return fallback;
    try {
      var u = new URL(value.trim());
      var ok = u.protocol === "https:" &&
        (u.hostname === "images.pexels.com" || u.hostname === "images.unsplash.com");
      return ok ? u.href : fallback;
    } catch (e) { return fallback; }
  }

  function position(value, fallback) {
    if (typeof value !== "string") return fallback;
    var v = value.trim().replace(/\s+/g, " ");
    // Two percentages from 0% to 100%, e.g. "50% 68%".
    var m = /^(\d{1,3}(?:\.\d+)?)% (\d{1,3}(?:\.\d+)?)%$/.exec(v);
    return m && +m[1] <= 100 && +m[2] <= 100 ? v : fallback;
  }

  var site = {
    bannerPhoto: DEFAULTS.bannerPhoto,
    bannerPhotoPosition: DEFAULTS.bannerPhotoPosition,
    bannerHeading: DEFAULTS.bannerHeading,
    bannerText: DEFAULTS.bannerText,
    colours: {}
  };
  Object.keys(DEFAULTS.colours).forEach(function (k) { site.colours[k] = DEFAULTS.colours[k]; });

  try {
    var raw = window.GFL_SETTINGS;
    if (raw && typeof raw === "object") {
      site.bannerPhoto = photo(raw.bannerPhoto, DEFAULTS.bannerPhoto);
      site.bannerPhotoPosition = position(raw.bannerPhotoPosition, DEFAULTS.bannerPhotoPosition);
      site.bannerHeading = text(raw.bannerHeading, DEFAULTS.bannerHeading, 80);
      site.bannerText = text(raw.bannerText, DEFAULTS.bannerText, 200);
      var c = raw.colours && typeof raw.colours === "object" ? raw.colours : {};
      Object.keys(DEFAULTS.colours).forEach(function (k) {
        site.colours[k] = colour(c[k], DEFAULTS.colours[k]);
      });
    }

    // Colours and banner position go straight onto the page's CSS variables.
    var root = document.documentElement.style;
    Object.keys(COLOUR_VARS).forEach(function (k) {
      if (site.colours[k] !== DEFAULTS.colours[k]) root.setProperty(COLOUR_VARS[k], site.colours[k]);
    });
    if (site.bannerPhotoPosition !== DEFAULTS.bannerPhotoPosition) {
      root.setProperty("--banner-pos", site.bannerPhotoPosition);
    }
  } catch (e) {
    // Anything unexpected: keep the normal look.
  }

  // Called right after the banner's words in the page, so the new words show from the start.
  site.applyBannerText = function () {
    try {
      var h = document.getElementById("hero-title");
      var p = document.getElementById("hero-sub");
      if (h) h.textContent = site.bannerHeading;
      if (p) p.textContent = site.bannerText;
    } catch (e) { /* keep the words in the page */ }
  };

  window.GFL_SITE = site;
})();
