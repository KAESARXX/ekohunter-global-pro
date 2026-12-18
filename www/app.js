(function() {
  // =========================================================================
  // CONFIGURAZIONE INCASSO & SBLOCCO CLIENTI (NON INSERIRE NUMERI DI CARTA!)
  // =========================================================================
  const PAYMENT_CONFIG = {
    // Link dove il cliente clicca e ti paga (es. PayPal.Me, Revolut.Me o Stripe Payment Link):
    PAYMENT_URL: "https://paypal.me/TuoLinkPagamento",
    // Prezzo mostrato sul pulsante di pagamento nell'app dei clienti:
    PRICE_LABEL: "49 €",
    // Opzionale: se vuoi mostrare anche l'IBAN per bonifico (lascia "" per nasconderlo):
    IBAN_DISPLAY: "",
    // Il tuo numero WhatsApp con prefisso internazionale senza il '+' (es. "393331234567"):
    WHATSAPP_NUMBER: "393330000000",
    // La tua email per ricevere le richieste di sblocco:
    OWNER_EMAIL: "tuamail@esempio.com",
    // Limite giornaliero gratuito nella versione Clienti:
    DAILY_LIMIT: 100,
    // Chiave segreta che collega il tuo Generatore Master ai codici dei clienti:
    MASTER_SECRET: "EKOHUNTER-PRO-2026-KEY"
  };

  const EDITION = window.EKO_EDITION || "CLIENT"; // "OWNER" oppure "CLIENT"
  const IS_OWNER = EDITION === "OWNER";

  const RELAY_ROUTES = [
    { name: "Native Direct", wrap: (u) => u },
    { name: "Relay Mirror", wrap: (u) => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u) }
  ];

  // ---- DEVICE ID & DETERMINISTIC LICENSE KEY ENGINE ----
  function getOrCreateDeviceId() {
    let saved = localStorage.getItem("eko_device_id");
    if (!saved) {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let p1 = "", p2 = "";
      for (let i = 0; i < 4; i++) {
        p1 += chars[Math.floor(Math.random() * chars.length)];
        p2 += chars[Math.floor(Math.random() * chars.length)];
      }
      saved = `EKO-${p1}-${p2}`;
      localStorage.setItem("eko_device_id", saved);
    }
    return saved;
  }

  function computeUnlockCode(deviceIdInput) {
    const cleanId = String(deviceIdInput || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleanId.length < 6) return "";
    const payload = `${cleanId}::${PAYMENT_CONFIG.MASTER_SECRET}::UNLIMITED`;
    let h1 = 0x811c9dc5;
    let h2 = 0x00001505;
    for (let i = 0; i < payload.length; i++) {
      const c = payload.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = (Math.imul(h2, 33) ^ c) >>> 0;
    }
    const part1 = h1.toString(16).toUpperCase().padStart(8, "0").slice(0, 4);
    const part2 = h2.toString(16).toUpperCase().padStart(8, "0").slice(-4);
    return `PRO-${part1}-${part2}`;
  }

  function getTodayStamp() {
    return new Date().toISOString().slice(0, 10);
  }

  function getDailyCount() {
    const raw = JSON.parse(localStorage.getItem("eko_daily_tracker") || "{}");
    const today = getTodayStamp();
    return raw.date === today ? (raw.count || 0) : 0;
  }

  function incrementDailyCount() {
    const today = getTodayStamp();
    const next = getDailyCount() + 1;
    localStorage.setItem("eko_daily_tracker", JSON.stringify({ date: today, count: next }));
    return next;
  }

  // ---- APPLICATION STATE ----
  const state = {
    deviceId: getOrCreateDeviceId(),
    isUnlocked: IS_OWNER || localStorage.getItem("eko_license_unlocked") === "true",
    lang: localStorage.getItem("eko_lang") || "en",
    market: localStorage.getItem("eko_market") || "IT",
    speedMode: localStorage.getItem("eko_speed") || "safe",
    strictVerified: localStorage.getItem("eko_strict") !== "false",
    isRunning: false,
    routeIdx: 0,
    ipRotations: 0,
    exitIp: "...",
    sitesReadSession: 0,
    sitesPerMin: 0,
    currentBatchCities: "Ready",
    currentTargetDesc: "-",
    sessionLeads: [],
    archiveLeads: JSON.parse(localStorage.getItem("eko_archive_leads") || "[]"),
    rememberedDomains: new Set(JSON.parse(localStorage.getItem("eko_remembered_domains") || "[]"))
  };

  let scanStartTime = 0;

  function t(key) {
    const dict = window.I18N[state.lang] || window.I18N.en;
    return dict[key] || window.I18N.en[key] || key;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => { el.style.display = "none"; }, 3400);
  }

  function saveStorage() {
    localStorage.setItem("eko_archive_leads", JSON.stringify(state.archiveLeads));
    localStorage.setItem("eko_remembered_domains", JSON.stringify(Array.from(state.rememberedDomains)));
  }

  function switchTab(tabId) {
    document.querySelectorAll(".tab-view").forEach(v => v.classList.remove("active"));
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    document.getElementById(tabId).classList.add("active");
    const btn = document.querySelector(`.nav-btn[data-target="${tabId}"]`);
    if (btn) btn.classList.add("active");
  }

  // ---- UI RENDERING ----
  function updateLicenseAndQuotaUI() {
    const quotaCard = document.getElementById("quotaCard");
    const clientPanel = document.getElementById("clientUnlockPanel");
    const ownerPanel = document.getElementById("ownerKeygenPanel");
    const navLabel = document.getElementById("navLicenseLabel");
    const titleEl = document.getElementById("appTitleText");

    if (IS_OWNER) {
      titleEl.textContent = "EkoHunter Master";
      quotaCard.style.display = "none";
      clientPanel.style.display = "none";
      ownerPanel.style.display = "block";
      navLabel.textContent = "Keygen";
      return;
    }

    ownerPanel.style.display = "none";
    clientPanel.style.display = "block";
    document.getElementById("valMyDeviceId").textContent = state.deviceId;
    document.getElementById("btnOpenPayLink").textContent =
      t("btnPayLabel").replace("{price}", PAYMENT_CONFIG.PRICE_LABEL);

    if (PAYMENT_CONFIG.IBAN_DISPLAY) {
      document.getElementById("ibanBox").style.display = "block";
      document.getElementById("valIbanText").textContent = PAYMENT_CONFIG.IBAN_DISPLAY;
    }

    if (state.isUnlocked) {
      quotaCard.style.display = "none";
      document.getElementById("proUnlockedBanner").style.display = "block";
      document.getElementById("clientLockSteps").style.display = "none";
    } else {
      quotaCard.style.display = "block";
      document.getElementById("proUnlockedBanner").style.display = "none";
      document.getElementById("clientLockSteps").style.display = "block";
      const used = getDailyCount();
      const max = PAYMENT_CONFIG.DAILY_LIMIT;
      document.getElementById("valDailyCount").textContent = used;
      document.getElementById("valDailyMax").textContent = max;
      const pct = Math.min(100, Math.round((used / max) * 100));
      document.getElementById("quotaFillBar").style.width = pct + "%";
    }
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

    const badge = document.getElementById("statusBadge");
    if (state.isRunning) {
      badge.textContent = t("statusRunning");
      badge.classList.add("running");
    } else {
      badge.textContent = state.sitesReadSession > 0 ? t("statusStopped") : t("statusIdle");
      badge.classList.remove("running");
    }

    const guideList = document.getElementById("guideStepsList");
    guideList.innerHTML = "";
    const steps = (window.I18N[state.lang] || window.I18N.en).guideSteps || [];
    steps.forEach(txt => {
      const li = document.createElement("li");
      li.textContent = txt;
      guideList.appendChild(li);
    });

    updateLicenseAndQuotaUI();
    updateStatsUI();
  }

  function updateStatsUI() {
    document.getElementById("valExitIp").textContent = state.exitIp;
    document.getElementById("valIpUnlocks").textContent = state.ipRotations;
    document.getElementById("valActiveProxies").textContent = RELAY_ROUTES.length;
    document.getElementById("valSpeed").textContent = state.sitesPerMin;
    document.getElementById("valBatchCities").textContent = state.currentBatchCities;
    document.getElementById("valSitesRead").textContent = state.sitesReadSession;
    document.getElementById("valTargetWave").textContent = state.currentTargetDesc;

    document.getElementById("statSession").textContent = state.sessionLeads.length;
    document.getElementById("statCorporate").textContent =
      state.sessionLeads.filter(l => l.vat || l.entity).length;
    document.getElementById("statArchive").textContent = state.archiveLeads.length;
    document.getElementById("statRemembered").textContent = state.rememberedDomains.size;

    document.getElementById("btnExportArchive").textContent =
      t("btnExportAll").replace("{count}", state.archiveLeads.length);
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function renderLeadsList() {
    const container = document.getElementById("leadsContainer");
    const list = state.sessionLeads.length > 0
      ? state.sessionLeads.slice().reverse().slice(0, 40)
      : state.archiveLeads.slice().reverse().slice(0, 25);

    if (list.length === 0) {
      container.innerHTML = `<div style="color:#64748b;font-size:0.85rem;padding:8px 0;">—</div>`;
      return;
    }

    const totalCount = state.sessionLeads.length > 0 ? state.sessionLeads.length : state.archiveLeads.length;
    container.innerHTML = list.map((lead, idx) => {
      const num = totalCount - idx;
      const ent = lead.entity ? ` (${lead.entity})` : "";
      const phone = lead.phone ? ` | Tel: ${lead.phone}` : "";
      const vatBadge = lead.vat ? `<span class="vat-badge">${escapeHtml(lead.vat)}</span>` : "";
      return `
        <div class="lead-item">
          <div class="lead-title">[${num}] ${escapeHtml(lead.name)}${escapeHtml(ent)}</div>
          <div class="lead-contact">${escapeHtml(lead.email || lead.url)}${escapeHtml(phone)}</div>
          <div class="lead-meta">${vatBadge}${escapeHtml(lead.city)} [${escapeHtml(lead.market)}] | ${escapeHtml(lead.products)}</div>
        </div>
      `;
    }).join("");
  }

  // ---- NETWORK ENGINE ----
  async function fetchPageHtml(targetUrl, timeoutMs = 9500) {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp && state.routeIdx === 0) {
      try {
        const res = await window.Capacitor.Plugins.CapacitorHttp.get({
          url: targetUrl,
          connectTimeout: timeoutMs,
          readTimeout: timeoutMs,
          headers: {
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "en-US,en;q=0.8,nl;q=0.7,it;q=0.7,de;q=0.7,fr;q=0.7"
          }
        });
        if (res && res.status >= 200 && res.status < 400 && typeof res.data === "string") {
          return res.data;
        }
      } catch (e) {}
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const route = RELAY_ROUTES[(!window.Capacitor && state.routeIdx === 0) ? 1 : (state.routeIdx % RELAY_ROUTES.length)];
      const resp = await fetch(route.wrap(targetUrl), { signal: controller.signal });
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
      const r = await fetch("https://api.ipify.org?format=json");
      const d = await r.json();
      if (d && d.ip) state.exitIp = d.ip;
    } catch (e) {
      state.exitIp = "Route #" + (state.routeIdx + 1);
    }
    updateStatsUI();
  }

  function rotateRoute(manual = false) {
    state.routeIdx = (state.routeIdx + 1) % RELAY_ROUTES.length;
    state.ipRotations += 1;
    refreshExitIp();
    if (manual) showToast(t("toastIpRotated"));
  }

  function getDelayMs() {
    if (state.speedMode === "stealth") return 6800 + Math.floor(Math.random() * 3400);
    if (state.speedMode === "fast") return 2400 + Math.floor(Math.random() * 1500);
    return 3800 + Math.floor(Math.random() * 2200);
  }

  const SKIP_HOSTS = [
    "facebook.", "instagram.", "linkedin.", "youtube.", "wikipedia.", "amazon.", "ebay.",
    "pinterest.", "paginegialle.", "yelp.", "houzz.", "trustpilot.", "kompass.", "europages.",
    "duckduckgo.", "google.", "bing.", "tiktok.", "pagesjaunes.", "gelbeseiten.", "yell.",
    "detelefoongids.nl", "openingstijden.nl", "werkspot.nl", "marktplaats.nl", "kvk.nl"
  ];

  function parseCandidateDomains(serpHtml) {
    const rawSet = new Set();
    for (const m of serpHtml.matchAll(/uddg=([^&"'>]+)/g)) {
      try {
        const u = decodeURIComponent(m[1]);
        if (u.startsWith("http")) rawSet.add(u);
      } catch (e) {}
    }
    for (const m of serpHtml.matchAll(/href=["'](https?:\/\/[^"'>\s]+)["']/gi)) {
      rawSet.add(m[1]);
    }

    const out = [];
    rawSet.forEach(link => {
      try {
        const parsed = new URL(link);
        const host = parsed.hostname.toLowerCase();
        if (SKIP_HOSTS.some(s => host.includes(s))) return;
        if (state.rememberedDomains.has(host)) return;
        out.push({ host, origin: parsed.origin });
      } catch (e) {}
    });
    return out;
  }

  function analyzeBusinessPage(html, origin, host, city, cfg) {
    const cleanText = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");

    const titleMatch = html.match(/<title[^>]*>([^<]{2,110})<\/title>/i);
    let titleName = titleMatch ? titleMatch[1].split(/[|\-–—•:]/)[0].trim() : host.replace(/^www\./, "");
    if (titleName.length < 3 || titleName.length > 55) titleName = host.replace(/^www\./, "");

    let vat = "";
    const vm = cleanText.match(cfg.vatRegex);
    if (vm) vat = cfg.vatFormat(vm);

    let entity = "";
    const em = cleanText.match(cfg.entityRegex);
    if (em) entity = em[1].toUpperCase().replace(/\./g, "");

    let email = "";
    const emails = (html.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,8}/g) || []).filter(addr => {
      const l = addr.toLowerCase();
      return !/\.(png|jpg|jpeg|webp|svg|gif|css|js)$/.test(l) && !l.includes("sentry") && !l.includes("example.");
    });
    if (emails.length > 0) email = emails[0].toLowerCase();

    let phone = "";
    const wa = html.match(/(?:wa\.me\/|whatsapp\.com\/send\?phone=)(\+?\d{8,15})/i);
    const tel = html.match(/href=["']tel:([+\d\s().\-]{8,20})["']/i);
    if (wa) phone = "+" + wa[1].replace(/^\+/, "");
    else if (tel) phone = tel[1].replace(/\s+/g, " ").trim();

    const tags = [];
    cfg.productTags.forEach(pt => { if (pt.rx.test(cleanText)) tags.push(pt.tag); });

    return {
      name: titleName,
      url: origin,
      domain: host,
      market: cfg.code,
      city,
      vat,
      entity,
      email,
      phone,
      products: tags.length > 0 ? tags.join(", ") : "Windows & Doors B2B"
    };
  }

  function checkQuotaReached() {
    if (IS_OWNER || state.isUnlocked) return false;
    return getDailyCount() >= PAYMENT_CONFIG.DAILY_LIMIT;
  }

  // ---- MAIN HUNTING LOOP ----
  async function startHunting() {
    if (state.isRunning) return;

    if (checkQuotaReached()) {
      showToast(t("toastLimitReached"));
      switchTab("tabLicense");
      return;
    }

    state.isRunning = true;
    scanStartTime = Date.now();
    state.sitesReadSession = 0;
    applyTranslations();

    const cfg = window.MARKETS_DB[state.market] || window.MARKETS_DB.IT;
    let waveIdx = 0;
    let cityIdx = Math.floor(Math.random() * cfg.cities.length);

    while (state.isRunning) {
      const batch = [
        cfg.cities[cityIdx % cfg.cities.length],
        cfg.cities[(cityIdx + 1) % cfg.cities.length],
        cfg.cities[(cityIdx + 2) % cfg.cities.length]
      ];
      cityIdx = (cityIdx + 3) % cfg.cities.length;
      const wave = cfg.waves[waveIdx % cfg.waves.length];
      waveIdx++;

      state.currentBatchCities = batch.join(", ");
      state.currentTargetDesc = `[Wave ${waveIdx}] ${wave} -> ${state.currentBatchCities}`;
      updateStatsUI();

      for (const city of batch) {
        if (!state.isRunning) break;

        let candidates = [];
        try {
          const q = encodeURIComponent(`${wave} ${city}`);
          const serp = await fetchPageHtml(`https://html.duckduckgo.com/html/?q=${q}`, 10000);
          candidates = parseCandidateDomains(serp);
        } catch (e) {
          rotateRoute(false);
        }

        for (const cand of candidates.slice(0, 5)) {
          if (!state.isRunning) break;
          if (checkQuotaReached()) {
            state.isRunning = false;
            applyTranslations();
            showToast(t("toastLimitReached"));
            switchTab("tabLicense");
            return;
          }
          if (state.rememberedDomains.has(cand.host)) continue;

          state.rememberedDomains.add(cand.host);
          state.sitesReadSession += 1;
          const mins = Math.max(0.25, (Date.now() - scanStartTime) / 60000);
          state.sitesPerMin = Math.min(22, Math.max(4, Math.round(state.sitesReadSession / mins)));
          updateStatsUI();

          try {
            const homeHtml = await fetchPageHtml(cand.origin, 8500);
            let lead = analyzeBusinessPage(homeHtml, cand.origin, cand.host, city, cfg);

            if ((!lead.vat || !lead.email) && cfg.contactPaths.length > 0) {
              for (const sub of cfg.contactPaths.slice(0, 2)) {
                if (!state.isRunning) break;
                try {
                  const subHtml = await fetchPageHtml(cand.origin + sub, 6500);
                  lead = analyzeBusinessPage(homeHtml + " " + subHtml, cand.origin, cand.host, city, cfg);
                  if (lead.vat && lead.email) break;
                } catch (e) {}
              }
            }

            const hasRegistry = Boolean(lead.vat || lead.entity);
            const hasContact = Boolean(lead.email || lead.phone);
            const accepted = state.strictVerified ? (hasRegistry && hasContact) : hasContact;

            if (accepted && !state.archiveLeads.some(a => a.domain === lead.domain)) {
              state.sessionLeads.push(lead);
              state.archiveLeads.push(lead);
              if (!IS_OWNER && !state.isUnlocked) {
                incrementDailyCount();
              }
              saveStorage();
              renderLeadsList();
              updateLicenseAndQuotaUI();
              updateStatsUI();

              if (checkQuotaReached()) {
                state.isRunning = false;
                applyTranslations();
                showToast(t("toastLimitReached"));
                switchTab("tabLicense");
                return;
              }
            }
          } catch (e) {}

          await new Promise(r => setTimeout(r, getDelayMs()));
        }
        await new Promise(r => setTimeout(r, 1200));
      }
    }
  }

  // ---- DOCX EXPORT ----
  async function exportDocxReport(fullArchive = false) {
    state.isRunning = false;
    applyTranslations();

    const list = fullArchive
      ? state.archiveLeads
      : (state.sessionLeads.length > 0 ? state.sessionLeads : state.archiveLeads);

    if (!list || list.length === 0) {
      showToast(t("toastNoLeads"));
      return;
    }

    const tag = fullArchive ? "ARCHIVE" : state.market;
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    const fileName = `EkoHunter_${tag}_${list.length}_B2B_${stamp}.docx`;
    const title = `EkoHunter Global B2B Report — ${tag}`;
    const pkg = window.DocxBuilder.buildLeadsDocxBase64(list, title);

    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem) {
      try {
        const written = await window.Capacitor.Plugins.Filesystem.writeFile({
          path: fileName,
          data: pkg.base64,
          directory: "CACHE"
        });
        showToast(t("toastDocxReady"));
        if (window.Capacitor.Plugins.Share) {
          await window.Capacitor.Plugins.Share.share({
            title: fileName,
            text: title,
            url: written.uri
          });
        }
        return;
      } catch (e) {}
    }

    const blob = new Blob([pkg.bytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 800);
    showToast(t("toastDocxReady"));
  }

  // ---- EVENTS & PAYMENT / KEYGEN ACTIONS ----
  window.addEventListener("DOMContentLoaded", () => {
    const marketSelect = document.getElementById("marketSelect");
    const langSelect = document.getElementById("langSelect");
    const speedSelect = document.getElementById("speedSelect");
    const strictCheck = document.getElementById("strictVerifiedCheck");

    marketSelect.value = state.market;
    langSelect.value = state.lang;
    speedSelect.value = state.speedMode;
    strictCheck.checked = state.strictVerified;

    marketSelect.addEventListener("change", e => {
      state.market = e.target.value;
      localStorage.setItem("eko_market", state.market);
    });
    strictCheck.addEventListener("change", e => {
      state.strictVerified = e.target.checked;
      localStorage.setItem("eko_strict", String(state.strictVerified));
    });
    langSelect.addEventListener("change", e => {
      state.lang = e.target.value;
      localStorage.setItem("eko_lang", state.lang);
      applyTranslations();
    });
    speedSelect.addEventListener("change", e => {
      state.speedMode = e.target.value;
      localStorage.setItem("eko_speed", state.speedMode);
    });

    document.getElementById("btnStartHunt").addEventListener("click", startHunting);
    document.getElementById("btnStopDocx").addEventListener("click", () => exportDocxReport(false));
    document.getElementById("btnRotateIp").addEventListener("click", () => rotateRoute(true));
    document.getElementById("btnExportArchive").addEventListener("click", () => exportDocxReport(true));
    document.getElementById("btnJumpUnlock").addEventListener("click", () => switchTab("tabLicense"));

    // Client Payment & Unlock Request Handlers
    document.getElementById("btnCopyDeviceId").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(state.deviceId); } catch (e) {}
      showToast("ID: " + state.deviceId);
    });

    document.getElementById("btnOpenPayLink").addEventListener("click", () => {
      window.open(PAYMENT_CONFIG.PAYMENT_URL, "_blank");
    });

    document.getElementById("btnSendWhatsapp").addEventListener("click", () => {
      const msg = encodeURIComponent(
        `Hello, I completed the payment (${PAYMENT_CONFIG.PRICE_LABEL}) to unlock EkoHunter Global Unlimited. My Device ID is: ${state.deviceId}`
      );
      window.open(`https://wa.me/${PAYMENT_CONFIG.WHATSAPP_NUMBER}?text=${msg}`, "_blank");
    });

    document.getElementById("btnSendEmail").addEventListener("click", () => {
      const subj = encodeURIComponent(`EkoHunter Pro Unlock Request - ${state.deviceId}`);
      const body = encodeURIComponent(
        `Hello,\n\nI completed the payment (${PAYMENT_CONFIG.PRICE_LABEL}) to unlock EkoHunter Global Unlimited.\nMy Personal Device ID is: ${state.deviceId}\n\nPlease send me my personal Unlock Code.`
      );
      window.location.href = `mailto:${PAYMENT_CONFIG.OWNER_EMAIL}?subject=${subj}&body=${body}`;
    });

    document.getElementById("btnVerifyCode").addEventListener("click", () => {
      const entered = document.getElementById("inputUnlockCode").value.trim().toUpperCase();
      const expected = computeUnlockCode(state.deviceId);
      if (entered && entered === expected) {
        state.isUnlocked = true;
        localStorage.setItem("eko_license_unlocked", "true");
        updateLicenseAndQuotaUI();
        showToast(t("toastUnlocked"));
      } else {
        showToast(t("toastInvalidCode"));
      }
    });

    // Owner Admin Keygen Handlers
    document.getElementById("btnGenerateKey").addEventListener("click", () => {
      const clientDevId = document.getElementById("inputClientDeviceId").value.trim();
      const code = computeUnlockCode(clientDevId);
      if (!code) {
        showToast("Inserisci un ID Dispositivo valido (es. EKO-XXXX-XXXX)");
        return;
      }
      document.getElementById("valGeneratedKey").textContent = code;
      document.getElementById("generatedKeyBox").style.display = "block";
    });

    document.getElementById("btnCopyGeneratedKey").addEventListener("click", async () => {
      const code = document.getElementById("valGeneratedKey").textContent;
      try { await navigator.clipboard.writeText(code); } catch (e) {}
      showToast("Copiato: " + code);
    });

    // Cache & Reset
    document.getElementById("btnClearCache").addEventListener("click", () => {
      state.rememberedDomains.clear();
      saveStorage();
      updateStatsUI();
      showToast("Cache Cleared!");
    });
    document.getElementById("btnClearLeads").addEventListener("click", () => {
      state.sessionLeads = [];
      state.archiveLeads = [];
      saveStorage();
      renderLeadsList();
      updateStatsUI();
      showToast("Archive Reset!");
    });

    document.querySelectorAll(".nav-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-target")));
    });

    applyTranslations();
    renderLeadsList();
    refreshExitIp();
  });
})();
