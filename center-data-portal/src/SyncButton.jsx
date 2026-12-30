import { useState } from "react";
import { supabase } from "./lib/supabase";

// Apps Script web app ka /exec URL yahan paste karo
const SYNC_URL = "https://script.google.com/macros/s/AKfycbz2JjRcZN-tqa1rgo2pwCPHa9s83LTZY-EEMaEhavDtsnfGRdkneMpweDPUOs45R0Rg/exec";

export function SyncButton({ onDone }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function run() {
    if (!SYNC_URL.startsWith("https://")) return setMsg("SyncButton.jsx mein web app URL daalo");
    setBusy(true); setMsg("");
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(SYNC_URL, { method: "POST", body: data.session.access_token });
      const out = await res.json();
      if (!out.ok) throw new Error(out.error);
      await onDone();
      setMsg("Sync ho gaya");
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  }
  return <><button className="primary" onClick={run} disabled={busy}>{busy ? "Syncing…" : "Sync from Sheet"}</button>{msg && <small>{msg}</small>}</>;
}
