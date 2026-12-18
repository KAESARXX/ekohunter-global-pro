(function() {
  // ---- CONFIGURATION (Replace IDs before final Play Store production release) ----
  const CONFIG = {
    // Official Google AdMob Test Banner ID (shows safe test banner until you swap in your real AdMob Banner Unit ID)
    ADMOB_BANNER_ID: "ca-app-pub-3940256099942544/6300978111",
    IS_TESTING_ADS: true, // Change to false when inserting your real AdMob Banner Unit ID
    // Google Play Console In-App Product ID (Create a One-time product with this exact ID in Play Console)
    PLAY_BILLING_NO_ADS_ID: "remove_ads_forever"
  };

  const USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0"
  ];

  // Public CORS/HTML Relay fallbacks (used automatically when native CapacitorHttp needs alternate routes)
  const SEARCH_ROUTES = [
    { name: "Direct Native", buildUrl: (u) => u },
    { name: "AllOrigins Relay", buildUrl: (u) => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u) },
    { name: "Codetabs Relay", buildUrl: (u) => "https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(u) }
  ];

  // Application State
  const state = {
    lang: localStorage.getItem("eko_lang") || "en", // Default English as requested
    market: localStorage.getItem("eko_market") || "IT",
    speedMode: localStorage.getItem("eko_speed") || "safe",
    strictVerified: localStorage.getItem("eko_strict") !== "false",
    isProNoAds: localStorage.getItem("eko_pro_noads") === "true",
    isRunning: false,
    routeIdx: 0,
    uaIdx: 0,
    ipRotations: 0,
    exitIp: "Checking...",
    sitesReadSession: 0,
    sitesPerMin: 0,
    currentBatchCities: "Ready",
    currentTargetDesc: "-",
    sessionLeads: [],
    archiveLeads: JSON.parse(localStorage.getItem("eko_archive_leads") || "[]"),
    rememberedDomains: new Set(JSON.parse(localStorage.getItem("eko_remembered_domains") || "[]"))
  };

  let scanStartTime = 0;

  // ---- HELPERS & UI TRANSLATION ----
  function t(key) {
    const dict = window.I18N[state.lang] || window.I18N.en;
    return dict[key] || window.I18N.en[key] || key;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => { el.style.display = "none"; }, 3200);
  }

  function saveStorage() {
    localStorage.setItem("eko_archive_leads", JSON.stringify(state.archiveLeads));
    localStorage.setItem("eko_remembered_domains", JSON.stringify(Array.from(state.rememberedDomains)));
  }

  function applyTranslations() {
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const key = el.getAttribute("data-i18n");
      if (key === "btnExportAll") {
        el.textContent = t(key).replace("{count}", state.archiveLeads.length);
      } else {
        el.textContent = t(key);
      }
    });

    // Update status badge
    const badge = document.getElementById("statusBadge");
    if (state.isRunning) {
      badge.textContent = t("statusRunning");
      badge.classList.add("running");
    } else {
      badge.textContent = state.sitesReadSession > 0 ? t("statusStopped") : t("statusIdle");
      badge.classList.remove("running");
    }

    // Populate User Guide in selected language
    const guideList = document.getElementById("guideStepsList");
    guideList.innerHTML = "";
    const steps = (window.I18N[state.lang] || window.I18N.en).guideSteps || [];
    steps.forEach(stepText => {
      const li = document.createElement("li");
      li.textContent = stepText;
      guideList.appendChild(li);
    });

    updateProUI();
    updateStatsUI();
  }

  function updateStatsUI() {
    document.getElementById("valExitIp").textContent = state.exitIp;
    document.getElementById("valIpUnlocks").textContent = state.ipRotations;
    document.getElementById("valActiveProxies").textContent = SEARCH_ROUTES.length;
    document.getElementById("valSpeed").textContent = state.sitesPerMin;
    document.getElementById("valBatchCities").textContent = state.currentBatchCities;
    document.getElementById("valSitesRead").textContent = state.sitesReadSession;
    document.getElementById("valTargetWave").textContent = state.currentTargetDesc;

    document.getElementById("statSession").textContent = state.sessionLeads.length;
    const corpSession = state.sessionLeads.filter(l => l.vat || l.entity).length;
    document.getElementById("statCorporate").textContent = corpSession;
    document.getElementById("statArchive").textContent = state.archiveLeads.length;
    document.getElementById("statRemembered").textContent = state.rememberedDomains.size;

    const exportBtn = document.getElementById("btnExportArchive");
    exportBtn.textContent = t("btnExportAll").replace("{count}", state.archiveLeads.length);
  }

  function renderLeadsList() {
    const container = document.getElementById("leadsContainer");
    const listToShow = state.sessionLeads.length > 0
      ? state.sessionLeads.slice().reverse().slice(0, 40)
      : state.archiveLeads.slice().reverse().slice(0, 25);

    if (listToShow.length === 0) {
      container.innerHTML = `<div style="color:#64748b;font-size:0.86rem;padding:10px 0;">—</div>`;
      return;
    }

    container.innerHTML = listToShow.map((lead, idx) => {
      const displayNum = (state.sessionLeads.length > 0 ? state.sessionLeads.length : state.archiveLeads.length) - idx;
      const entityStr = lead.entity ? ` (${lead.entity})` : "";
      const waStr = lead.phone ? ` | Tel/WA: ${lead.phone}` : "";
      const vatBadge = lead.vat ? `<span class="vat-badge">${lead.vat}</span>` : "";
      return `
        <div class="lead-item">
          <div class="lead-title">[${displayNum}] ${escapeHtml(lead.name)}${escapeHtml(entityStr)}</div>
          <div class="lead-contact">${escapeHtml(lead.email || lead.url)}${escapeHtml(waStr)}</div>
          <div class="lead-meta">${vatBadge}${escapeHtml(lead.city)} [${escapeHtml(lead.market)}] | ${escapeHtml(lead.products)}</div>
        </div>
      `;
    }).join("");
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  // ---- NETWORK & ANTI-BAN HTTP FETCHER ----
  async function smartFetchHtml(targetUrl, timeoutMs = 9500) {
    const ua = USER_AGENTS[state.uaIdx % USER_AGENTS.length];
    const route = SEARCH_ROUTES[state.routeIdx % SEARCH_ROUTES.length];
    const finalUrl = route.buildUrl(targetUrl);

    // Prefer Native CapacitorHttp when running inside Android APK (bypasses browser CORS completely)
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp && state.routeIdx === 0) {
      try {
        const res = await window.Capacitor.Plugins.CapacitorHttp.get({
          url: targetUrl,
          connectTimeout: timeoutMs,
          readTimeout: timeoutMs,
          headers: {
            "User-Agent": ua,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.8,it;q=0.7,de;q=0.7,fr;q=0.7"
          }
        });
        if (res && res.status >= 200 && res.status < 400 && typeof res.data === "string") {
          return res.data;
        }
      } catch (e) {
        // Fallback to relay route on error
      }
    }

    // Standard Fetch (works with Relay routes in WebView & Browser testing)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const fetchUrl = (state.routeIdx === 0 && !window.Capacitor)
        ? SEARCH_ROUTES[1].buildUrl(targetUrl)
        : finalUrl;
      const resp = await fetch(fetchUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      return await resp.text();
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }

  async function refreshExitIp() {
    try {
      const resp = await fetch("https://api.ipify.org?format=json");
      const data = await resp.json();
      if (data && data.ip) {
        state.exitIp = data.ip;
        updateStatsUI();
      }
    } catch (e) {
      state.exitIp = "Protected Route #" + (state.routeIdx + 1);
      updateStatsUI();
    }
  }

  function rotateAntiBanRoute(manual = false) {
    state.routeIdx = (state.routeIdx + 1) % SEARCH_ROUTES.length;
    state.uaIdx = (state.uaIdx + 1) % USER_AGENTS.length;
    state.ipRotations += 1;
    refreshExitIp();
    updateStatsUI();
    if (manual) showToast(t("toastIpRotated"));
  }

  // Human-like randomized anti-ban pacing delay
  function getPacingDelayMs() {
    if (state.speedMode === "stealth") {
      return 6800 + Math.floor(Math.random() * 3800); // ~6-8 sites/min
    }
    if (state.speedMode === "fast") {
      return 2400 + Math.floor(Math.random() * 1600); // ~16-20 sites/min
    }
    // Default "safe": 10-14 sites/min (sweet spot against IP rate-limiting)
    return 3800 + Math.floor(Math.random() * 2200);
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ---- SEARCH DISCOVERY & COMPANY VERIFICATION ----
  const BLOCKED_DOMAINS = [
    "facebook.com", "instagram.com", "linkedin.com", "youtube.com", "wikipedia.org",
    "amazon.", "ebay.", "pinterest.", "paginegialle.", "yelp.", "houzz.", "trustpilot.",
    "kompass.com", "europages.", "bing.com", "duckduckgo.com", "google.", "tiktok.com",
    "jaunes.fr", "pagesjaunes.", "gelbeseiten.de", "wlw.de", "yell.com", "checkatrade.com", "angi.com", "bbb.org"
  ];

  function extractCandidateUrlsFromSerp(html) {
    const urls = new Set();
    // Match href URLs and uddg encoded URLs from DuckDuckGo Lite / HTML / Brave / Bing
    const uddgMatches = html.matchAll(/uddg=([^&"'>]+)/g);
    for (const m of uddgMatches) {
      try {
        const decoded = decodeURIComponent(m[1]);
        if (decoded.startsWith("http")) urls.add(decoded);
      } catch (e) {}
    }
    const directMatches = html.matchAll(/href=["'](https?:\/\/[^"'>\s]+)["']/gi);
    for (const m of directMatches) {
      urls.add(m[1]);
    }

    const cleanOrigins = [];
    urls.forEach(raw => {
      try {
        const u = new URL(raw);
        const host = u.hostname.toLowerCase();
        if (BLOCKED_DOMAINS.some(b => host.includes(b))) return;
        if (state.rememberedDomains.has(host)) return;
        cleanOrigins.push({ host, origin: u.origin });
      } catch (e) {}
    });
    return cleanOrigins;
  }

  function inspectCompanyHtml(html, originUrl, host, city, marketCfg) {
    // Strip scripts and styles for clean text extraction
    const textOnly = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");

    // 1. Extract Title / Company Name
    const titleMatch = html.match(/<title[^>]*>([^<]{2,110})<\/title>/i);
    let rawName = titleMatch ? titleMatch[1].split(/[|\-–—•:]/)[0].trim() : host.replace(/^www\./, "");
    if (rawName.length < 3 || rawName.length > 55) rawName = host.replace(/^www\./, "");

    // 2. Extract Official VAT / Tax ID / Company Registration
    let vatFound = "";
    const vatMatch = textOnly.match(marketCfg.vatRegex);
    if (vatMatch) {
      vatFound = marketCfg.vatFormat(vatMatch);
    }

    // 3. Extract Legal Entity Type (SRL, SPA, GmbH, SAS, SARL, Ltd, LLC, Inc...)
    let entityFound = "";
    const entMatch = textOnly.match(marketCfg.entityRegex);
    if (entMatch) {
      entityFound = entMatch[1].toUpperCase().replace(/\./g, "");
    }

    // 4. Extract B2B Email
    let emailFound = "";
    const mailMatches = html.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,8}/g) || [];
    const validMails = mailMatches.filter(em => {
      const low = em.toLowerCase();
      return !low.endsWith(".png") && !low.endsWith(".jpg") && !low.endsWith(".webp") &&
             !low.endsWith(".svg") && !low.includes("sentry") && !low.includes("wixpress") && !low.includes("example.");
    });
    if (validMails.length > 0) emailFound = validMails[0].toLowerCase();

    // 5. Extract Phone / WhatsApp
    let phoneFound = "";
    const waLink = html.match(/(?:wa\.me\/|api\.whatsapp\.com\/send\?phone=)(\+?\d{8,15})/i);
    const telLink = html.match(/href=["']tel:([+\d\s().\-]{8,20})["']/i);
    if (waLink) {
      phoneFound = "+" + waLink[1].replace(/^\+/, "");
    } else if (telLink) {
      phoneFound = telLink[1].replace(/\s+/g, " ").trim();
    }

    // 6. Match Eko-Okna Relevant Product Categories
    const matchedProducts = [];
    marketCfg.productTags.forEach(pt => {
      if (pt.rx.test(textOnly)) matchedProducts.push(pt.tag);
    });

    return {
      name: rawName,
      url: originUrl,
      domain: host,
      market: marketCfg.code,
      city: city,
      vat: vatFound,
      entity: entityFound,
      email: emailFound,
      phone: phoneFound,
      products: matchedProducts.length > 0 ? matchedProducts.join(", ") : "Windows & Doors B2B"
    };
  }

  // ---- MAIN HUNTING LOOP ----
  async function startHuntingLoop() {
    if (state.isRunning) return;
    state.isRunning = true;
    scanStartTime = Date.now();
    state.sitesReadSession = 0;
    applyTranslations();

    const marketCfg = window.MARKETS_DB[state.market] || window.MARKETS_DB.IT;
    let waveIndex = 0;
    let cityCursor = Math.floor(Math.random() * marketCfg.cities.length);

    while (state.isRunning) {
      // Pick batch of 3 cities from the selected territory
      const batchCities = [];
      for (let i = 0; i < 3; i++) {
        batchCities.push(marketCfg.cities[(cityCursor + i) % marketCfg.cities.length]);
      }
      cityCursor = (cityCursor + 3) % marketCfg.cities.length;
      const waveQuery = marketCfg.waves[waveIndex % marketCfg.waves.length];
      waveIndex++;

      state.currentBatchCities = batchCities.join(", ");
      state.currentTargetDesc = `[Wave ${waveIndex}] ${waveQuery} -> ${state.currentBatchCities}`;
      updateStatsUI();

      for (const city of batchCities) {
        if (!state.isRunning) break;

        const searchQuery = `${waveQuery} ${city}`;
        const serpUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(searchQuery)}`;

        let candidates = [];
        try {
          const serpHtml = await smartFetchHtml(serpUrl, 10000);
          candidates = extractCandidateUrlsFromSerp(serpHtml);
        } catch (err) {
          // Rotate route automatically if search endpoint throttles
          rotateAntiBanRoute(false);
        }

        // Inspect top discovered company domains for this city
        for (const cand of candidates.slice(0, 5)) {
          if (!state.isRunning) break;
          if (state.rememberedDomains.has(cand.host)) continue;

          state.rememberedDomains.add(cand.host);
          state.sitesReadSession += 1;
          const elapsedMin = Math.max(0.25, (Date.now() - scanStartTime) / 60000);
          state.sitesPerMin = Math.min(22, Math.max(4, Math.round(state.sitesReadSession / elapsedMin)));
          updateStatsUI();

          try {
            let fullHtml = await smartFetchHtml(cand.origin, 8500);
            let lead = inspectCompanyHtml(fullHtml, cand.origin, cand.host, city, marketCfg);

            // If homepage lacks VAT/Impressum/Mentions Légales, check 1 legal/contact subpage
            if ((!lead.vat || !lead.email) && marketCfg.contactPaths.length > 0) {
              for (const subPath of marketCfg.contactPaths.slice(0, 2)) {
                if (!state.isRunning) break;
                try {
                  const subHtml = await smartFetchHtml(cand.origin + subPath, 6500);
                  const subLead = inspectCompanyHtml(fullHtml + " " + subHtml, cand.origin, cand.host, city, marketCfg);
                  lead = subLead;
                  if (lead.vat && lead.email) break;
                } catch (e) {}
              }
            }

            // Qualification check: Registered company (VAT/Tax ID or Legal Entity) + Contact channel
            const isRegisteredCompany = Boolean(lead.vat || lead.entity);
            const hasContact = Boolean(lead.email || lead.phone);
            const passesFilter = state.strictVerified ? (isRegisteredCompany && hasContact) : hasContact;

            if (passesFilter) {
              const alreadySaved = state.archiveLeads.some(a => a.domain === lead.domain);
              if (!alreadySaved) {
                state.sessionLeads.push(lead);
                state.archiveLeads.push(lead);
                saveStorage();
                renderLeadsList();
                updateStatsUI();
              }
            }
          } catch (siteErr) {
            // Skip unreachable site cleanly
          }

          // Calibrated Anti-Ban Delay between sites
          await sleep(getPacingDelayMs());
        }

        // Brief pause between cities
        await sleep(1400);
      }
    }
  }

  // ---- DOCX GENERATION & NATIVE EXPORT ----
  async function stopAndExportDocx(useFullArchive = false) {
    state.isRunning = false;
    applyTranslations();

    const leadsToExport = useFullArchive
      ? state.archiveLeads
      : (state.sessionLeads.length > 0 ? state.sessionLeads : state.archiveLeads);

    if (!leadsToExport || leadsToExport.length === 0) {
      showToast(t("toastNoLeads"));
      return;
    }

    const marketTag = useFullArchive ? "FULL_ARCHIVE" : state.market;
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    const fileName = `EkoHunter_${marketTag}_${leadsToExport.length}_B2B_${stamp}.docx`;
    const reportTitle = `EkoHunter Global B2B Report — ${marketTag}`;

    const docxPkg = window.DocxBuilder.buildLeadsDocxBase64(leadsToExport, reportTitle);

    // 1. Native Android Capacitor Filesystem + Native Share Dialog
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem) {
      try {
        const Filesystem = window.Capacitor.Plugins.Filesystem;
        const Share = window.Capacitor.Plugins.Share;
        const writeRes = await Filesystem.writeFile({
          path: fileName,
          data: docxPkg.base64,
          directory: "CACHE"
        });
        showToast(t("toastDocxReady"));
        if (Share) {
          await Share.share({
            title: fileName,
            text: reportTitle,
            url: writeRes.uri,
            dialogTitle: "Save or Share DOCX Report"
          });
        }
        return;
      } catch (nativeErr) {
        console.warn("Native share fallback to blob download:", nativeErr);
      }
    }

    // 2. Web / Fallback Direct Download
    const blob = new Blob([docxPkg.bytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 800);
    showToast(t("toastDocxReady"));
  }

  // ---- ADMOB BOTTOM BANNER & GOOGLE PLAY IN-APP BILLING (REMOVE ADS) ----
  async function initAdMobBanner() {
    if (state.isProNoAds) {
      hideBannerAds();
      return;
    }

    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) {
      try {
        const AdMob = window.Capacitor.Plugins.AdMob;
        await AdMob.initialize({ initializeForTesting: CONFIG.IS_TESTING_ADS });
        await AdMob.showBanner({
          adId: CONFIG.ADMOB_BANNER_ID,
          adSize: "ADAPTIVE_BANNER",
          position: "BOTTOM_CENTER",
          margin: 0,
          isTesting: CONFIG.IS_TESTING_ADS
        });
        // Hide HTML placeholder when real native AdMob banner overlays bottom 52px
        const htmlSlot = document.getElementById("adBannerPlaceholder");
        if (htmlSlot) htmlSlot.style.opacity = "0.15";
      } catch (e) {
        console.warn("AdMob init fallback (browser preview):", e);
      }
    }
  }

  async function hideBannerAds() {
    document.body.classList.add("pro-unlocked");
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) {
      try {
        await window.Capacitor.Plugins.AdMob.hideBanner();
        await window.Capacitor.Plugins.AdMob.removeBanner();
      } catch (e) {}
    }
  }

  function activateProNoAds() {
    state.isProNoAds = true;
    localStorage.setItem("eko_pro_noads", "true");
    hideBannerAds();
    updateProUI();
    showToast(t("toastProActivated"));
  }

  function updateProUI() {
    const buyBtn = document.getElementById("btnBuyNoAds");
    const badge = document.getElementById("proStatusBadge");
    if (state.isProNoAds) {
      document.body.classList.add("pro-unlocked");
      buyBtn.style.display = "none";
      badge.style.display = "inline-block";
      badge.textContent = t("proActiveBadge");
    } else {
      document.body.classList.remove("pro-unlocked");
      buyBtn.style.display = "block";
      badge.style.display = "none";
    }
  }

  function initPlayBilling() {
    // Official Cordova/Capacitor Google Play Billing v6+ (CdvPurchase)
    if (!window.CdvPurchase || !window.CdvPurchase.store) return;
    try {
      const { store, ProductType, Platform } = window.CdvPurchase;
      store.register([{
        id: CONFIG.PLAY_BILLING_NO_ADS_ID,
        type: ProductType.NON_CONSUMABLE,
        platform: Platform.GOOGLE_PLAY
      }]);

      store.when()
        .approved(transaction => transaction.verify())
        .verified(receipt => {
          activateProNoAds();
          receipt.finish();
        })
        .owned(() => {
          activateProNoAds();
        });

      store.initialize([Platform.GOOGLE_PLAY]);
    } catch (err) {
      console.warn("Billing initialization warning:", err);
    }
  }

  async function purchaseRemoveAds() {
    if (window.CdvPurchase && window.CdvPurchase.store) {
      const product = window.CdvPurchase.store.get(CONFIG.PLAY_BILLING_NO_ADS_ID);
      const offer = product && product.getOffer();
      if (offer) {
        await offer.order();
        return;
      }
    }
    // Browser / Debug APK simulation preview if Google Play Store billing isn't attached yet
    if (!window.Capacitor) {
      activateProNoAds();
    } else {
      showToast("Connect App on Google Play Internal Testing to complete live Play Billing.");
    }
  }

  async function restorePurchases() {
    if (window.CdvPurchase && window.CdvPurchase.store) {
      await window.CdvPurchase.store.restorePurchases();
    } else if (localStorage.getItem("eko_pro_noads") === "true") {
      activateProNoAds();
    }
  }

  // ---- INITIALIZATION & EVENT LISTENERS ----
  window.addEventListener("DOMContentLoaded", () => {
    // Sync form controls with saved preferences
    const marketSelect = document.getElementById("marketSelect");
    const langSelect = document.getElementById("langSelect");
    const speedSelect = document.getElementById("speedSelect");
    const strictCheck = document.getElementById("strictVerifiedCheck");

    marketSelect.value = state.market;
    langSelect.value = state.lang;
    speedSelect.value = state.speedMode;
    strictCheck.checked = state.strictVerified;

    marketSelect.addEventListener("change", (e) => {
      state.market = e.target.value;
      localStorage.setItem("eko_market", state.market);
    });

    strictCheck.addEventListener("change", (e) => {
      state.strictVerified = e.target.checked;
      localStorage.setItem("eko_strict", String(state.strictVerified));
    });

    langSelect.addEventListener("change", (e) => {
      state.lang = e.target.value;
      localStorage.setItem("eko_lang", state.lang);
      applyTranslations();
    });

    speedSelect.addEventListener("change", (e) => {
      state.speedMode = e.target.value;
      localStorage.setItem("eko_speed", state.speedMode);
    });

    // Main Buttons
    document.getElementById("btnStartHunt").addEventListener("click", startHuntingLoop);
    document.getElementById("btnStopDocx").addEventListener("click", () => stopAndExportDocx(false));
    document.getElementById("btnRotateIp").addEventListener("click", () => rotateAntiBanRoute(true));
    document.getElementById("btnExportArchive").addEventListener("click", () => stopAndExportDocx(true));

    // Store Buttons
    document.getElementById("btnBuyNoAds").addEventListener("click", purchaseRemoveAds);
    document.getElementById("btnRestorePurchase").addEventListener("click", restorePurchases);
    document.getElementById("adBannerPlaceholder").addEventListener("click", () => switchTab("tabStore"));

    // Cache Management Buttons
    document.getElementById("btnClearCache").addEventListener("click", () => {
      state.rememberedDomains.clear();
      saveStorage();
      updateStatsUI();
      showToast("URL Cache Cleared!");
    });
    document.getElementById("btnClearLeads").addEventListener("click", () => {
      state.sessionLeads = [];
      state.archiveLeads = [];
      saveStorage();
      renderLeadsList();
      updateStatsUI();
      showToast("Archive Reset!");
    });

    // Bottom Navigation Tabs
    document.querySelectorAll(".nav-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-target")));
    });

    function switchTab(tabId) {
      document.querySelectorAll(".tab-view").forEach(v => v.classList.remove("active"));
      document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
      document.getElementById(tabId).classList.add("active");
      const activeBtn = document.querySelector(`.nav-btn[data-target="${tabId}"]`);
      if (activeBtn) activeBtn.classList.add("active");
    }

    applyTranslations();
    renderLeadsList();
    refreshExitIp();
    initAdMobBanner();
    initPlayBilling();
  });
})();
