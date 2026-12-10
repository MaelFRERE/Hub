(() => {
  "use strict";
  const root = document.querySelector("#daily-state");
  if (!root) return;
  const trigger = root.querySelector(".daily-trigger");
  const panel = root.querySelector("#daily-panel");
  const close = root.querySelector(".daily-close");
  const status = root.querySelector(".daily-status");
  const login = root.querySelector(".daily-login");
  const logout = root.querySelector(".daily-logout");
  const garmin = root.querySelector(".daily-garmin");
  const readings = Object.fromEntries([...garmin.querySelectorAll("[data-garmin]")].map(el => [el.dataset.garmin, el]));
  const parisDate = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"});
  const decimal = new Intl.NumberFormat("fr-FR", {maximumFractionDigits:2});
  const metric = (n, min, max, suffix) => typeof n === "number" && Number.isFinite(n) && n >= min && n <= max ?
    decimal.format(n) + suffix : null;
  const duration = n => Number.isInteger(n) && n >= 0 && n <= 1440 ?
    (n >= 60 ? Math.floor(n / 60) + " h" : "") + (n % 60 || n === 0 ? (n >= 60 ? " " : "") + n % 60 + " min" : "") : null;
  let aborter;
  let revision = 0;
  function show(key, value) {
    readings[key].textContent = value ?? "";
    readings[key].parentElement.hidden = value == null;
  }
  function clear() {
    garmin.hidden = true;
    Object.keys(readings).forEach(key => show(key,null));
    login.hidden = true;
    login.elements.password.value = "";
    logout.hidden = true;
  }
  function render(result,today) {
    if (result?.date !== today) return false;
    const sleep = [duration(result.sleep?.minutes), metric(result.sleep?.score,0,100,"/100")].filter(Boolean).join(" · ");
    show("sleep",sleep || null);
    show("bodyBattery",metric(result.bodyBattery,0,100,"/100"));
    show("restingBpm",metric(result.restingBpm,20,250," bpm"));
    show("hrvMs",metric(result.hrvMs,1,300," ms"));
    show("avgStress",metric(result.avgStress,0,100,"/100"));
    const y = new Date(today + "T12:00:00Z");
    y.setUTCDate(y.getUTCDate() - 1);
    if (result.activityDate === y.toISOString().slice(0,10) && Array.isArray(result.runs)) {
      const runs = result.runs.slice(0,6).map(run => [
        run?.treadmill === true ? "Tapis" : "Course",
        Number.isInteger(run?.meters) && run.meters > 0 ? decimal.format(run.meters / 1000) + " km" : null,
        Number.isInteger(run?.seconds) && run.seconds > 0 ? duration(Math.round(run.seconds / 60)) : null
      ].filter(Boolean).join(" · "));
      show("runs",runs.length ? runs.join(" / ") : "Aucune course synchronisée");
    }
    const hasData = Object.values(readings).some(el => !el.parentElement.hidden);
    garmin.hidden = !hasData;
    return hasData;
  }
  async function fetchState() {
    clear();
    aborter?.abort();
    aborter = new AbortController();
    const epoch = ++revision;
    const provider = window.readPrivateGarminSummary;
    if (typeof provider !== "function") {
      status.textContent = "Connexion privée indisponible.";
      return;
    }
    status.textContent = "Chargement…";
    try {
      const current = await provider({signal:aborter.signal});
      if (epoch !== revision) return;
      if (current?.state === "locked") {
        status.textContent = "Connecte-toi pour voir tes données Garmin.";
        login.hidden = false;
        return;
      }
      logout.hidden = false;
      if (current?.state === "forbidden") {
        status.textContent = "Ce compte n’a pas accès à ces données Garmin.";
        return;
      }
      status.textContent = render(current,parisDate.format(new Date())) ?
        "Garmin Connect · Dernière synchro disponible" : "Pas encore de données Garmin synchronisées aujourd’hui.";
    } catch {
      if (epoch === revision) {
        status.textContent = "Garmin est indisponible pour le moment.";
        logout.hidden = false;
      }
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
    ++revision;
    aborter?.abort();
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
