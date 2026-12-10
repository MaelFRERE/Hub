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
    if (!active) return {state:"locked"};
    const response = await fetch(url + "/functions/v1/garmin-summary", {
      headers:{apikey:publishableKey, Authorization:"Bearer " + active.access_token},
      cache:"no-store", credentials:"omit", signal
    });
    if (response.status === 401) return {state:"locked"};
    if (response.status === 403) return {state:"forbidden"};
    if (!response.ok) throw Error("unavailable");
    return response.json();
  };
})();
