(() => {
  "use strict";
  const root = document.querySelector("#daily-state");
  if (!root) return;
  const trigger = root.querySelector(".daily-trigger");
  const panel = root.querySelector("#daily-panel");
  const close = root.querySelector(".daily-close");
  const status = root.querySelector(".daily-status");
  const metrics = root.querySelector(".daily-metrics");
  const login = root.querySelector(".daily-login");
  const logout = root.querySelector(".daily-logout");
  const adviceRow = root.querySelector(".daily-advice");
  const field = name => root.querySelector('[data-daily-field="' + name + '"]');
  const garmin = root.querySelector(".daily-garmin");
  const garminSleep = garmin.querySelector("[data-garmin-sleep]");
  const garminRuns = garmin.querySelector("[data-garmin-runs]");
  const zone = "Europe/Paris";
  const score = n => Number.isInteger(n) && n >= 1 && n <= 5 ? n + "/5" : "Non disponible";
  const duration = n => Number.isInteger(n) && n >= 0 && n <= 10080 ?
    (n >= 60 ? Math.floor(n / 60) + " h" : "") + (n % 60 || n === 0 ? (n >= 60 ? " " : "") + n % 60 + " min" : "") : null;
  let aborter;
  let revision = 0;
  function clear() {
    garmin.hidden = true;
    garminSleep.hidden = true;
    garminSleep.textContent = "";
    garminRuns.hidden = true;
    garminRuns.textContent = "";
    metrics.hidden = true;
    adviceRow.hidden = true;
    login.hidden = true;
    login.elements.password.value = "";
    logout.hidden = true;
    for (const k of ["readiness", "sleep", "recovery", "advice"]) field(k).textContent = "";
  }
  async function fetchGarmin(epoch, signal, today) {
    try {
      const result = await window.readPrivateGarminSummary?.({signal});
      if (epoch !== revision || result?.date !== today) return;
      const minutes = duration(result.sleep?.minutes);
      const n = result.sleep?.score;
      const parts = [minutes, Number.isInteger(n) && n >= 0 && n <= 100 ? n + "/100" : null].filter(Boolean);
      if (parts.length) {
        garminSleep.textContent = "Dernière nuit : " + parts.join(" · ");
        garminSleep.hidden = false;
      }
      const y = new Date(today + "T12:00:00Z");
      y.setUTCDate(y.getUTCDate() - 1);
      if (result.activityDate === y.toISOString().slice(0, 10) && Array.isArray(result.runs)) {
        const km = new Intl.NumberFormat("fr-FR", {maximumFractionDigits:2});
        const runs = result.runs.slice(0,6).map(run => [
          run?.treadmill === true ? "Tapis" : "Course",
          Number.isInteger(run?.meters) && run.meters > 0 ? km.format(run.meters / 1000) + " km" : null,
          Number.isInteger(run?.seconds) && run.seconds > 0 ? duration(Math.round(run.seconds / 60)) : null
        ].filter(Boolean).join(" · "));
        garminRuns.textContent = runs.length ? "Hier : " + runs.join(" / ") : "Hier : aucune course synchronisée";
        garminRuns.hidden = false;
      }
      garmin.hidden = garminSleep.hidden && garminRuns.hidden;
    } catch { /* L'API est facultative : le bilan d'origine reste intact. */ }
  }
  async function fetchState() {
    clear();
    aborter?.abort();
    aborter = new AbortController();
    const epoch = ++revision;
    const provider = window.readPrivateDailyState;
    if (typeof provider !== "function") {
      status.textContent = "Connexion privée à configurer.";
      return;
    }
    status.textContent = "Chargement…";
    try {
      const current = await provider({signal: aborter.signal});
      if (epoch !== revision) return;
      if (current?.state === "locked") { status.textContent = "Connecte-toi pour voir ton état du jour."; login.hidden = false; return; }
      logout.hidden = false;
      const date = new Intl.DateTimeFormat("sv-SE", {timeZone: zone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
      void fetchGarmin(epoch, aborter.signal, date);
      const ts = new Date(current?.checkedAt ?? "");
      if (current?.state !== "ready" || current.date !== date || !Number.isFinite(+ts) || ts > Date.now()) {
        status.textContent = "En attente de synchro Garmin."; return;
      }
      field("readiness").textContent = score(current.readinessRating);
      const sleep = duration(current.sleepMinutes);
      field("sleep").textContent = score(current.sleepRating) + (sleep ? " · " + sleep : "");
      field("recovery").textContent = duration(current.recoveryMinutes) ?? "Non disponible";
      if (typeof current.advice === "string" && current.advice.trim()) {
        field("advice").textContent = current.advice.slice(0, 180);
        adviceRow.hidden = false;
      }
      status.textContent = "Actualisé à " + new Intl.DateTimeFormat("fr-FR", {timeZone: zone, hour:"2-digit", minute:"2-digit"}).format(ts);
      metrics.hidden = false;
    } catch (e) {
      if (epoch === revision) status.textContent = "Bilan indisponible pour le moment.";
    }
  }
  function hide(focus = false) {
    ++revision;
    aborter?.abort();
    clear();
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (focus) trigger.focus();
  }
  trigger.addEventListener("click", () => {
    if (!panel.hidden) return hide();
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    fetchState();
  });
  login.addEventListener("submit", async event => {
    event.preventDefault();
    const email = login.elements.email.value.trim();
    const password = login.elements.password.value;
    const button = login.querySelector("button");
    if (button.disabled) return;
    const at = revision;
    button.disabled = true;
    try {
      const message = await window.privateDailyAuth.signIn(email, password);
      if (at === revision) {
        if (message) { status.textContent = message; login.elements.password.focus(); }
        else fetchState();
      }
    } catch (e) {
      if (at === revision) status.textContent = "Connexion indisponible pour le moment.";
    } finally { login.elements.password.value = ""; button.disabled = false; }
  });
  logout.addEventListener("click", async () => {
    clear();
    try { await window.privateDailyAuth.signOut(); if (!panel.hidden) fetchState(); }
    catch (e) { if (!panel.hidden) { status.textContent = "Déconnexion non confirmée. Réessaie."; logout.hidden = false; } }
  });
  close.addEventListener("click", () => hide(true));
  document.addEventListener("click", event => { if (!panel.hidden && !root.contains(event.target)) hide(); });
  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) { event.stopPropagation(); event.preventDefault(); hide(true); }
  });
  window.addEventListener("pagehide", () => hide());
  if (window.privateDailyAuth?.fromEmail) trigger.click();
})();
