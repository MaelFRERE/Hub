(() => {
  "use strict";
  if (!window.supabase?.createClient) return;
  const [url, publishableKey] = ["https://vyejonhbtiyurdbosidq.supabase.co", "sb_publishable_mLA3F6bZe2JgZrk94cK3wQ_ayHLYPkI"];
  const client = window.supabase.createClient(url, publishableKey, {
    auth: {storageKey:"mael-hub-private-session-v1", persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}
  });
  const msg = new URLSearchParams(location.hash.slice(1));
  const fromEmail = msg.has("access_token") || msg.has("error_code");
  let sessionPromise;
  const session = () => client.auth.getSession().then(result => result.data.session ?? null);
  if (fromEmail) sessionPromise = session().finally(() => {
    if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
  });
  window.privateDailyAuth = Object.freeze({
    fromEmail,
    async signIn(email, password) {
      const {error} = await client.auth.signInWithPassword({email,password});
      if (!error) return null;
      if (error.status === 429) return "Trop de tentatives. Réessaie dans un instant.";
      if (error.code === "email_not_confirmed") return "Ce compte n’a pas encore été confirmé.";
      if (error.code === "invalid_credentials" || error.status === 400) return "E-mail ou mot de passe incorrect.";
      return "Connexion indisponible pour le moment.";
    },
    async signOut() {
      const {error} = await client.auth.signOut({scope:"local"});
      if (error) throw error;
      sessionPromise = null;
    },
  });
  window.readPrivateGarminSummary = async ({signal}) => {
    if (sessionPromise) await sessionPromise;
    const active = await session();
    if (!active) return null;
    const response = await fetch(url + "/functions/v1/garmin-summary", {
      headers:{apikey:publishableKey, Authorization:"Bearer " + active.access_token},
      cache:"no-store", credentials:"omit", signal
    });
    if (!response.ok) return null;
    return response.json();
  };
  window.readPrivateDailyState = async ({signal}) => {
    if (sessionPromise) await sessionPromise;
    if (!await session()) return {state:"locked"};
    const {data,error} = await client.from("hub_daily_state")
      .select("day_paris,checked_at,state,readiness_rating,sleep_rating,sleep_minutes,recovery_minutes,advice")
      .eq("slot", 1).abortSignal(signal).maybeSingle();
    if (error) throw error;
    if (!data) return {state:"pending"};
    return {state:data.state,date:data.day_paris,checkedAt:data.checked_at,readinessRating:data.readiness_rating,
      sleepRating:data.sleep_rating,sleepMinutes:data.sleep_minutes,recoveryMinutes:data.recovery_minutes,advice:data.advice};
  };
})();
