// Tamil Dub (Android app) - runs inside the YouTube page.
// Gets the video's captions, turns them into Tamil, speaks them in sync with the video.
(() => {
  if (window.__tdApp) return;
  window.__tdApp = true;

  const A = window.TamilDubAndroid || null;

  const LANGS = [
    ["ta", "தமிழ் (Tamil)"], ["en", "English"], ["hi", "हिन्दी (Hindi)"], ["te", "తెలుగు (Telugu)"],
    ["ml", "മലയാളം (Malayalam)"], ["kn", "ಕನ್ನಡ (Kannada)"], ["bn", "বাংলা (Bengali)"],
    ["mr", "मराठी (Marathi)"], ["gu", "ગુજરાતી (Gujarati)"], ["pa", "ਪੰਜਾਬੀ (Punjabi)"],
    ["ur", "اردو (Urdu)"], ["si", "සිංහල (Sinhala)"]
  ];
  const SCRIPTS = {
    ta: /[஀-௿]/, hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, te: /[ఀ-౿]/,
    ml: /[ഀ-ൿ]/, kn: /[ಀ-೿]/, bn: /[ঀ-৿]/, gu: /[઀-૿]/,
    pa: /[਀-੿]/, ur: /[؀-ۿ]/, si: /[඀-෿]/
  };
  const isTargetScript = (text, code) => !SCRIPTS[code] || SCRIPTS[code].test(text);

  const DEF = { auto: true, target: "ta", origVol: 0.15, voice: "google", maxSpeed: 1.6, subs: true };
  let cfg = loadCfg();
  function loadCfg() {
    try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem("tdAppCfg") || "{}")); } catch (_) { return Object.assign({}, DEF); }
  }
  function saveCfg() { try { localStorage.setItem("tdAppCfg", JSON.stringify(cfg)); } catch (_) { /* ignore */ } }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ------------------------------------------------ native (Android) network, no CORS
  let cbId = 0;
  const pending = new Map();
  window.__tdCb = (id, res) => {
    const f = pending.get(id);
    if (f) { pending.delete(id); f(res || null); }
  };
  function nativeFetch(url, b64) {
    return new Promise((resolve) => {
      if (!A || !A.fetchAsync) return resolve(null);
      const id = ++cbId;
      pending.set(id, resolve);
      try { A.fetchAsync(url, !!b64, id); } catch (_) { pending.delete(id); return resolve(null); }
      setTimeout(() => { if (pending.has(id)) { pending.delete(id); resolve(null); } }, 20000);
    });
  }
  async function getText(url, opts) {
    try {
      const r = await fetch(url, opts || {});
      if (r.ok) return await r.text();
    } catch (_) { /* CORS or network: try native */ }
    return nativeFetch(url, false);
  }

  // ------------------------------------------------ remember caption URLs the player requests
  const captured = new Map(); // videoId -> timedtext URL (has YouTube's token)
  function seen(u) {
    try {
      if (typeof u !== "string" || u.indexOf("/api/timedtext") < 0) return;
      const x = new URL(u, location.href);
      const v = x.searchParams.get("v");
      if (v) captured.set(v, x.href);
    } catch (_) { /* ignore */ }
  }
  try {
    const origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      seen(String(url));
      return origOpen.apply(this, arguments);
    };
    const origFetch = window.fetch;
    window.fetch = function (input) {
      try { seen(typeof input === "string" ? input : input && input.url); } catch (_) { /* ignore */ }
      return origFetch.apply(this, arguments);
    };
  } catch (_) { /* ignore */ }
  function scanPerf() {
    try { performance.getEntriesByType("resource").forEach((e) => seen(e.name)); } catch (_) { /* ignore */ }
  }

  // ------------------------------------------------ page helpers
  function videoId() {
    try {
      const u = new URL(location.href);
      let v = u.searchParams.get("v");
      if (!v) {
        const m = u.pathname.match(/\/(?:shorts|live|embed)\/([\w-]{11})/);
        if (m) v = m[1];
      }
      return v || null;
    } catch (_) { return null; }
  }
  function getVideo() {
    const vs = Array.from(document.querySelectorAll("video"));
    return vs.find((v) => v.readyState > 0 && !v.paused) || vs.find((v) => v.readyState > 0) || vs[0] || null;
  }
  function player() {
    return document.getElementById("movie_player") || document.querySelector(".html5-video-player");
  }
  function isAd() {
    const p = player();
    return !!(p && p.classList && p.classList.contains("ad-showing"));
  }

  function extractPR(html) {
    if (!html) return null;
    let i = html.indexOf("ytInitialPlayerResponse = ");
    if (i < 0) i = html.indexOf("ytInitialPlayerResponse");
    if (i < 0) return null;
    const s = html.indexOf("{", i);
    if (s < 0) return null;
    let depth = 0, inStr = false, esc = false;
    for (let k = s; k < html.length; k++) {
      const c = html[k];
      if (inStr) {
        if (esc) esc = false;
        else if (c === "\\") esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          try { return JSON.parse(html.slice(s, k + 1)); } catch (_) { return null; }
        }
      }
    }
    return null;
  }
  const prMatches = (pr, vid) => pr && pr.videoDetails && pr.videoDetails.videoId === vid;

  async function playerResponse(vid) {
    let pr = null;
    try { const p = player(); pr = p && p.getPlayerResponse && p.getPlayerResponse(); } catch (_) { /* ignore */ }
    if (prMatches(pr, vid)) return pr;
    if (prMatches(window.ytInitialPlayerResponse, vid)) return window.ytInitialPlayerResponse;
    pr = extractPR(await getText("/watch?v=" + vid, { credentials: "include" }));
    if (prMatches(pr, vid)) return pr;
    pr = extractPR(await nativeFetch("https://www.youtube.com/watch?v=" + vid + "&hl=en", false));
    return prMatches(pr, vid) ? pr : null;
  }
  function trackList(pr) {
    const list = (pr && pr.captions && pr.captions.playerCaptionsTracklistRenderer &&
      pr.captions.playerCaptionsTracklistRenderer.captionTracks) || [];
    return list.map((t) => ({ baseUrl: t.baseUrl, lang: t.languageCode || "", kind: t.kind || "" }));
  }
  function pickTrack(tracks) {
    const manual = tracks.filter((t) => t.kind !== "asr");
    const pref = (list) =>
      list.find((t) => t.lang.startsWith(cfg.target.split("-")[0])) ||
      list.find((t) => t.lang.startsWith("en")) || list[0];
    return pref(manual) || pref(tracks);
  }

  function captionsOn(track) {
    const p = player();
    try {
      p.loadModule && p.loadModule("captions");
      const opt = { languageCode: track.lang };
      if (track.kind) opt.kind = track.kind;
      p.setOption && p.setOption("captions", "track", opt);
    } catch (_) { /* ignore */ }
    setTimeout(() => {
      if (captured.has(S.vid)) return;
      const btn = document.querySelector(".ytmClosedCaptioningButtonButton, .ytp-subtitles-button, button[aria-label*='aption']");
      if (btn && btn.getAttribute("aria-pressed") !== "true") { try { btn.click(); } catch (_) { /* ignore */ } }
    }, 800);
  }
  function captionsOff() {
    const p = player();
    try { p.unloadModule && p.unloadModule("captions"); } catch (_) { /* ignore */ }
    const btn = document.querySelector(".ytmClosedCaptioningButtonButton, .ytp-subtitles-button, button[aria-label*='aption']");
    if (btn && btn.getAttribute("aria-pressed") === "true") { try { btn.click(); } catch (_) { /* ignore */ } }
  }

  async function getEvents(base, tlang) {
    let u;
    try { u = new URL(base, location.href); } catch (_) { return []; }
    u.searchParams.set("fmt", "json3");
    if (tlang) u.searchParams.set("tlang", tlang); else u.searchParams.delete("tlang");
    const same = new URL(u.href);
    if (/(^|\.)youtube\.com$/.test(same.hostname) && /(^|\.)youtube\.com$/.test(location.hostname)) same.host = location.host;
    const parse = (t) => { try { return (t && t.trim()) ? (JSON.parse(t).events || []) : []; } catch (_) { return []; } };
    let ev = [];
    try {
      const r = await fetch(same.href, { credentials: "include" });
      if (r.ok) ev = parse(await r.text());
    } catch (_) { /* ignore */ }
    if (!ev.length) ev = parse(await nativeFetch(u.href, false));
    return ev;
  }

  function buildSegments(events) {
    const lines = [];
    for (const e of events) {
      if (!e.segs || e.tStartMs == null) continue;
      const text = e.segs.map((s) => s.utf8 || "").join("").replace(/\s+/g, " ").trim();
      if (!text || /^\[.*\]$/.test(text)) continue;
      lines.push({ start: e.tStartMs / 1000, end: (e.tStartMs + (e.dDurationMs || 2000)) / 1000, text });
    }
    const out = [];
    let cur = null;
    const flush = () => { if (cur) out.push(cur); cur = null; };
    for (const l of lines) {
      if (cur && ((l.start - cur.lastStart > 1.5 && l.start - cur.end > 1.0) || l.start - cur.start > 7 || cur.text.length > 160)) flush();
      if (!cur) cur = { start: l.start, end: l.end, lastStart: l.start, text: l.text };
      else {
        cur.text += " " + l.text;
        cur.end = Math.max(cur.end, l.end);
        cur.lastStart = l.start;
      }
      if (/[.?!।]$/.test(cur.text) && cur.end - cur.start > 1.5) flush();
    }
    flush();
    out.forEach((s, i) => {
      const next = out[i + 1];
      s.i = i;
      s.slot = Math.max(1, (next ? next.start : s.end) - s.start + 0.3);
      delete s.lastStart;
    });
    return out;
  }

  // ------------------------------------------------ translation (fallback)
  async function gtx(text, sl) {
    const u = "https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&tl=" + encodeURIComponent(cfg.target) +
      "&sl=" + encodeURIComponent(sl || "auto") + "&q=" + encodeURIComponent(text);
    const txt = await getText(u);
    if (!txt) throw new Error("translate failed");
    const data = JSON.parse(txt);
    return (data[0] || []).map((p) => p[0] || "").join("");
  }
  async function translateAll(texts, sl) {
    const out = new Array(texts.length).fill("");
    let i = 0;
    while (i < texts.length) {
      const batch = [];
      let len = 0;
      while (i + batch.length < texts.length && len < 1500 && batch.length < 40) {
        const t = texts[i + batch.length].replace(/\n/g, " ");
        batch.push(t);
        len += t.length + 1;
      }
      let lines = [];
      try { lines = (await gtx(batch.join("\n"), sl)).split("\n"); } catch (_) { /* one by one */ }
      if (lines.length !== batch.length) {
        lines = [];
        for (const t of batch) {
          try { lines.push(await gtx(t, sl)); } catch (_) { lines.push(""); }
        }
      }
      lines.forEach((l, k) => { out[i + k] = l.trim(); });
      i += batch.length;
      setStatus("மொழிபெயர்க்கிறது… " + Math.round((i / texts.length) * 100) + "%", "work");
    }
    return out;
  }

  async function loadSegments(gen) {
    const vid = S.vid;
    setStatus("வசனங்களைத் தேடுகிறது…", "work");
    let pr = null;
    for (let k = 0; k < 4 && !pr; k++) {
      pr = await playerResponse(vid);
      if (gen !== S.gen) return null;
      if (!pr) await sleep(800);
    }
    const tracks = trackList(pr);
    if (!tracks.length) {
      const live = pr && pr.videoDetails && pr.videoDetails.isLive;
      throw new Error(live
        ? "நேரடி (LIVE) வீடியோ — இந்த app-ல் captions உள்ள வீடியோக்கள் மட்டுமே டப் ஆகும்."
        : "இந்த வீடியோவுக்கு வசனங்கள் (captions) இல்லை. Captions உள்ள வேறு வீடியோவை முயற்சிக்கவும்.");
    }
    const track = pickTrack(tracks);
    const target = cfg.target;
    const same = track.lang.split("-")[0] === target.split("-")[0];

    let turnedOn = false;
    scanPerf();
    if (!captured.has(vid)) {
      captionsOn(track);
      turnedOn = true;
      for (let k = 0; k < 25 && !captured.has(vid); k++) { await sleep(200); scanPerf(); }
      if (gen !== S.gen) return null;
    }
    const bases = [captured.get(vid), track.baseUrl].filter(Boolean);

    let segments = null;
    for (const base of bases) {
      const segs = buildSegments(await getEvents(base, same ? "" : target));
      if (gen !== S.gen) return null;
      if (segs.length && (same || segs.some((s) => isTargetScript(s.text, target)))) { segments = segs; break; }
    }
    if (!segments) {
      for (const base of bases) {
        const segs = buildSegments(await getEvents(base, ""));
        if (gen !== S.gen) return null;
        if (!segs.length) continue;
        setStatus("மொழிபெயர்க்கிறது…", "work");
        const texts = await translateAll(segs.map((s) => s.text), track.lang.split("-")[0]);
        if (gen !== S.gen) return null;
        segs.forEach((s, k) => { s.text = texts[k] || ""; });
        segments = segs.filter((s) => s.text);
        break;
      }
    }
    if (turnedOn) captionsOff();
    if (!segments || !segments.length) throw new Error("வசனங்களைப் பெற முடியவில்லை. பக்கத்தை reload செய்து மீண்டும் முயற்சிக்கவும்.");
    return segments;
  }

  // ------------------------------------------------ voice
  function splitText(text, max = 180) {
    const out = [];
    let rest = text.trim();
    while (rest.length > max) {
      let cut = -1;
      for (const sep of [". ", "? ", "! ", "। ", ", ", " "]) {
        const k = rest.lastIndexOf(sep, max);
        if (k > max * 0.4) { cut = k + 1; break; }
      }
      if (cut < 0) cut = max;
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
    return out;
  }
  function b64ToBytes(b64) {
    const bin = atob(b64);
    const a = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
    return a;
  }
  function probeDuration(url) {
    return new Promise((resolve) => {
      const a = new Audio();
      const done = (d) => { a.onloadedmetadata = a.onerror = null; resolve(d); };
      a.preload = "metadata";
      a.onloadedmetadata = () => done(isFinite(a.duration) ? a.duration : 0);
      a.onerror = () => done(-1);
      setTimeout(() => done(0), 4000);
      a.src = url;
    });
  }
  async function ttsPart(text, idx, total) {
    for (const client of ["tw-ob", "gtx", "tw-ob"]) {
      const u = "https://translate.google.com/translate_tts?ie=UTF-8&client=" + client + "&tl=" + encodeURIComponent(cfg.target) +
        "&total=" + total + "&idx=" + idx + "&textlen=" + text.length + "&q=" + encodeURIComponent(text);
      const b = await nativeFetch(u, true);
      if (b) return b64ToBytes(b);
      await sleep(500);
    }
    return null;
  }
  function clipFor(seg) {
    if (S.clips.has(seg.i)) return S.clips.get(seg.i);
    const p = (async () => {
      const parts = splitText(seg.text);
      const bufs = [];
      for (let k = 0; k < parts.length; k++) {
        const b = await ttsPart(parts[k], k, parts.length);
        if (!b) return null;
        bufs.push(b);
      }
      const url = URL.createObjectURL(new Blob(bufs, { type: "audio/mpeg" }));
      const dur = await probeDuration(url);
      if (dur < 0) return null;
      return { url, dur };
    })();
    S.clips.set(seg.i, p);
    p.then((c) => { if (!c) S.clips.delete(seg.i); });
    return p;
  }
  function stopCurrent() {
    if (S.audio) { try { S.audio.pause(); } catch (_) { /* ignore */ } S.audio = null; }
    if (S.phone && A) { try { A.stop(); } catch (_) { /* ignore */ } }
    S.phone = false;
    S.cur = null;
  }
  function phoneSpeak(seg, rate) {
    if (!A || !A.speak) { setStatus("குரல் கிடைக்கவில்லை", "err"); return; }
    S.phone = true;
    try { A.speak(seg.text, cfg.target, Math.min(cfg.maxSpeed, 1.1 * rate)); } catch (_) { /* ignore */ }
  }
  async function playSegment(seg, t, rate) {
    S.played.add(seg.i);
    stopCurrent();
    S.cur = seg;
    const gen = S.gen;
    if (cfg.voice === "google") {
      const c = await clipFor(seg);
      if (gen !== S.gen || S.cur !== seg) return;
      if (c) {
        const v = getVideo();
        const now = v ? v.currentTime : t;
        const avail = Math.max(0.8, seg.slot - Math.max(0, now - seg.start));
        const need = c.dur > 0 ? c.dur / avail : 1;
        const a = new Audio(c.url);
        a.playbackRate = Math.min(cfg.maxSpeed, Math.max(1, need)) * rate;
        a.volume = 1;
        S.audio = a;
        a.onended = () => { if (S.audio === a) S.audio = null; };
        a.play().catch(() => { if (S.audio === a) { S.audio = null; phoneSpeak(seg, rate); } });
        return;
      }
      setStatus("Google குரல் கிடைக்கவில்லை — போன் குரல்", "work");
    }
    phoneSpeak(seg, rate);
  }
  function prefetch(t) {
    if (cfg.voice !== "google") return;
    let n = 0;
    for (const s of S.segs) {
      if (s.start + s.slot < t) continue;
      if (++n > 3) break;
      clipFor(s);
    }
    // keep memory small
    if (S.clips.size > 40) {
      for (const [k, p] of S.clips) {
        const s = S.segs[k];
        if (s && s.start + s.slot < t - 30) {
          p.then((c) => { if (c) URL.revokeObjectURL(c.url); });
          S.clips.delete(k);
        }
      }
    }
  }

  // ------------------------------------------------ state
  const S = {
    active: false, vid: null, gen: 0, segs: [], played: new Set(), cur: null, audio: null, phone: false,
    savedVol: null, boundVideo: null, clips: new Map(), status: "", statusKind: "", userOff: false
  };

  async function start() {
    const vid = videoId();
    if (!vid) { setStatus("ஒரு வீடியோவைத் திறக்கவும்", "err"); return; }
    stop(true);
    S.vid = vid;
    S.active = true;
    S.userOff = false;
    const gen = ++S.gen;
    renderUI();
    try {
      const segs = await loadSegments(gen);
      if (!segs || gen !== S.gen) return;
      S.segs = segs;
      S.played = new Set();
      setStatus("டப் இயங்குகிறது ✓ (" + segs.length + " வாக்கியங்கள்)", "ok");
      toast("🔊 தமிழ் டப் தொடங்கியது");
    } catch (e) {
      if (gen !== S.gen) return;
      S.active = false;
      setStatus(e.message || String(e), "err");
      toast(e.message || String(e), 6000);
      renderUI();
    }
  }
  function stop(silent) {
    S.gen++;
    S.active = false;
    stopCurrent();
    S.segs = [];
    S.played = new Set();
    for (const p of S.clips.values()) p.then((c) => { if (c) URL.revokeObjectURL(c.url); });
    S.clips = new Map();
    const v = S.boundVideo || getVideo();
    if (v && S.savedVol !== null) { try { v.volume = S.savedVol; } catch (_) { /* ignore */ } }
    S.savedVol = null;
    showSub("");
    if (!silent) setStatus("நிறுத்தப்பட்டது", "");
    renderUI();
  }

  function onSeeking() {
    stopCurrent();
    S.played = new Set();
  }
  function applyVolume(v) {
    if (S.savedVol === null) S.savedVol = v.volume || 1;
    const target = S.savedVol * cfg.origVol;
    if (Math.abs(v.volume - target) > 0.01) { try { v.volume = target; } catch (_) { /* ignore */ } }
  }
  function findStartable(t) {
    for (let k = S.segs.length - 1; k >= 0; k--) {
      const s = S.segs[k];
      if (s.start > t) continue;
      if (S.played.has(s.i) || S.cur === s) return null;
      return t - s.start < s.slot * 0.6 ? s : null;
    }
    return null;
  }
  function tick() {
    const vid = videoId();
    if (vid !== S.vid) {
      if (S.active) stop(true);
      S.vid = vid;
      S.userOff = false;
      if (vid && cfg.auto) setTimeout(() => { if (videoId() === vid && !S.active && !S.userOff) start(); }, 1200);
      renderUI();
    }
    ensureUI();
    if (!S.active || !S.segs.length) return;
    const v = getVideo();
    if (!v) return;
    if (v !== S.boundVideo) {
      if (S.boundVideo) S.boundVideo.removeEventListener("seeking", onSeeking);
      v.addEventListener("seeking", onSeeking);
      S.boundVideo = v;
    }
    if (isAd()) { stopCurrent(); showSub(""); return; }
    applyVolume(v);
    const t = v.currentTime;
    const rate = v.playbackRate || 1;
    const playing = !v.paused && !v.ended;
    prefetch(t);
    updateSubs(t);
    if (!playing) {
      if (S.audio && !S.audio.paused) S.audio.pause();
      if (S.phone && A) { try { A.stop(); } catch (_) { /* ignore */ } S.phone = false; }
      return;
    }
    if (S.audio && S.audio.paused && !S.audio.ended && S.cur && t < S.cur.start + S.cur.slot) S.audio.play().catch(() => {});
    if (S.cur && t > S.cur.start + S.cur.slot + 0.5) S.cur = null;
    const seg = findStartable(t);
    if (seg) playSegment(seg, t, rate);
  }

  // ------------------------------------------------ UI (no innerHTML: YouTube uses Trusted Types)
  const UI = {};
  function el(tag, css, text) {
    const e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }
  const Z = "z-index:2147483646;";
  function ensureUI() {
    if (!document.body) return;
    if (UI.btn && UI.btn.isConnected) { placeSub(); return; }
    UI.btn = el("div", Z + "position:fixed;right:14px;bottom:86px;width:52px;height:52px;border-radius:26px;" +
      "display:flex;align-items:center;justify-content:center;font:bold 24px sans-serif;color:#fff;" +
      "box-shadow:0 3px 10px rgba(0,0,0,.45);user-select:none;-webkit-user-select:none;cursor:pointer;", "த");
    UI.btn.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); togglePanel(); }, true);

    UI.panel = el("div", Z + "position:fixed;right:12px;bottom:146px;width:270px;max-width:calc(100vw - 24px);" +
      "background:#1f1f1f;color:#fff;border-radius:14px;padding:14px;font:14px sans-serif;display:none;" +
      "box-shadow:0 6px 24px rgba(0,0,0,.6);");
    UI.panel.addEventListener("click", (e) => e.stopPropagation(), true);
    UI.panel.appendChild(el("div", "font-weight:bold;font-size:16px;margin-bottom:6px;", "🔊 தமிழ் டப்"));
    UI.status = el("div", "font-size:13px;color:#ccc;margin-bottom:10px;min-height:18px;line-height:1.35;");
    UI.panel.appendChild(UI.status);
    UI.go = el("button", "width:100%;padding:11px;border:0;border-radius:10px;font:bold 15px sans-serif;color:#fff;margin-bottom:12px;");
    UI.go.addEventListener("click", () => {
      if (S.active) { S.userOff = true; stop(); } else start();
    });
    UI.panel.appendChild(UI.go);

    const row = (label, ctl) => {
      const r = el("div", "margin:8px 0;");
      r.appendChild(el("div", "font-size:12px;color:#aaa;margin-bottom:3px;", label));
      r.appendChild(ctl);
      UI.panel.appendChild(r);
    };
    const selCss = "width:100%;padding:7px;border-radius:8px;background:#333;color:#fff;border:1px solid #555;font-size:14px;";
    UI.lang = el("select", selCss);
    LANGS.forEach(([c, n]) => { const o = el("option", null, n); o.value = c; UI.lang.appendChild(o); });
    UI.lang.addEventListener("change", () => { cfg.target = UI.lang.value; saveCfg(); if (S.active) start(); });
    row("டப் மொழி", UI.lang);

    UI.voice = el("select", selCss);
    [["google", "Google குரல் (இணையம்)"], ["phone", "போன் குரல் (TTS)"]].forEach(([c, n]) => {
      const o = el("option", null, n); o.value = c; UI.voice.appendChild(o);
    });
    UI.voice.addEventListener("change", () => { cfg.voice = UI.voice.value; saveCfg(); stopCurrent(); });
    row("குரல்", UI.voice);

    UI.vol = el("input", "width:100%;");
    UI.vol.type = "range"; UI.vol.min = "0"; UI.vol.max = "100";
    UI.vol.addEventListener("input", () => { cfg.origVol = UI.vol.value / 100; saveCfg(); });
    row("அசல் ஒலி அளவு", UI.vol);

    UI.speed = el("input", "width:100%;");
    UI.speed.type = "range"; UI.speed.min = "100"; UI.speed.max = "220";
    UI.speed.addEventListener("input", () => { cfg.maxSpeed = UI.speed.value / 100; saveCfg(); });
    row("அதிகபட்ச குரல் வேகம்", UI.speed);

    const chk = (label, key) => {
      const r = el("label", "display:flex;align-items:center;gap:8px;margin:8px 0;font-size:14px;");
      const c = el("input");
      c.type = "checkbox";
      c.addEventListener("change", () => { cfg[key] = c.checked; saveCfg(); if (key === "subs" && !c.checked) showSub(""); });
      r.appendChild(c);
      r.appendChild(el("span", null, label));
      UI.panel.appendChild(r);
      return c;
    };
    UI.auto = chk("வீடியோ திறந்ததும் தானாகத் தொடங்கு", "auto");
    UI.subs = chk("தமிழ் வசனங்களைக் காட்டு", "subs");
    UI.panel.appendChild(el("div", "font-size:11px;color:#888;margin-top:8px;line-height:1.4;",
      "Captions உள்ள YouTube வீடியோக்கள் டப் ஆகும். YouTube app-ல் Share → தமிழ் டப் மூலமும் திறக்கலாம்."));

    UI.toast = el("div", Z + "position:fixed;left:50%;transform:translateX(-50%);bottom:150px;max-width:86vw;" +
      "background:rgba(0,0,0,.85);color:#fff;padding:10px 14px;border-radius:10px;font:14px sans-serif;display:none;text-align:center;");

    UI.sub = el("div", "position:absolute;left:4%;right:4%;bottom:14%;text-align:center;pointer-events:none;z-index:60;display:none;");
    UI.subText = el("span", "background:rgba(0,0,0,.72);color:#ffeb3b;font:600 17px sans-serif;line-height:1.45;" +
      "padding:3px 8px;border-radius:6px;-webkit-box-decoration-break:clone;box-decoration-break:clone;");
    UI.sub.appendChild(UI.subText);

    document.body.appendChild(UI.panel);
    document.body.appendChild(UI.btn);
    document.body.appendChild(UI.toast);
    placeSub();
    renderUI();
  }
  function placeSub() {
    const p = player() || (getVideo() && getVideo().parentElement);
    if (p && UI.sub && UI.sub.parentElement !== p) p.appendChild(UI.sub);
  }
  function togglePanel() {
    UI.panel.style.display = UI.panel.style.display === "none" ? "block" : "none";
    renderUI();
  }
  function renderUI() {
    if (!UI.btn) return;
    UI.btn.style.background = S.active ? "#e65100" : "#555";
    UI.go.textContent = S.active ? "■ டப்பை நிறுத்து" : "▶ தமிழில் டப் செய்";
    UI.go.style.background = S.active ? "#c62828" : "#2e7d32";
    UI.lang.value = cfg.target;
    UI.voice.value = cfg.voice;
    UI.vol.value = String(Math.round(cfg.origVol * 100));
    UI.speed.value = String(Math.round(cfg.maxSpeed * 100));
    UI.auto.checked = !!cfg.auto;
    UI.subs.checked = !!cfg.subs;
    UI.status.textContent = S.status || (videoId() ? "தயார்" : "ஒரு வீடியோவைத் திறக்கவும்");
    UI.status.style.color = S.statusKind === "err" ? "#ff8a80" : S.statusKind === "ok" ? "#a5d6a7" : "#ccc";
  }
  function setStatus(text, kind) {
    S.status = text;
    S.statusKind = kind || "";
    renderUI();
  }
  let toastTimer = 0;
  function toast(text, ms) {
    if (!UI.toast) return;
    UI.toast.textContent = text;
    UI.toast.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { UI.toast.style.display = "none"; }, ms || 2500);
  }
  function showSub(text) {
    if (!UI.sub) return;
    if (!text || !cfg.subs) { UI.sub.style.display = "none"; return; }
    if (UI.subText.textContent !== text) UI.subText.textContent = text;
    UI.sub.style.display = "block";
  }
  function updateSubs(t) {
    let text = "";
    for (let k = S.segs.length - 1; k >= 0; k--) {
      const s = S.segs[k];
      if (s.start > t) continue;
      if (t < s.start + s.slot) text = s.text;
      break;
    }
    showSub(text);
  }

  setInterval(() => { try { tick(); } catch (_) { /* keep running */ } }, 250);
})();
