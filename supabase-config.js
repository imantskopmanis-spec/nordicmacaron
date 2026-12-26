(() => {
  "use strict";
  const SUPABASE_URL = "https://pquqkyznsrrdihnaunuz.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_AhBYP92PSnCOVZ32SmYkWw_lDoO3cdd";

  if (window.supabase && typeof window.supabase.createClient === "function") {
    window.nordicSupabase = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    );
  }
})();
