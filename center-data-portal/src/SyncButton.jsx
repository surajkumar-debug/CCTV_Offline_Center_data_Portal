import { useState } from "react";
import { supabase } from "./lib/supabase";

// Paste your Apps Script web app /exec URL here
const SYNC_URL = "https://script.google.com/macros/s/AKfycbz2JjRcZN-tqa1rgo2pwCPHa9s83LTZY-EEMaEhavDtsnfGRdkneMpweDPUOs45R0Rg/exec";

export function SyncButton({ onDone }) {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  async function run(action) {
    if (!SYNC_URL.startsWith("https://")) return setMsg("Web app URL is missing in SyncButton.jsx");
    setBusy(action); setMsg("");
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(SYNC_URL, { method: "POST", body: JSON.stringify({ action, token: data.session.access_token }) });
      const out = await res.json();
      if (!out.ok) throw new Error(out.error);
      if (action === "sync") await onDone();
      setMsg(action === "sync" ? "Portal data updated" : "Sheet updated. Now click Sync to Portal.");
    } catch (e) { setMsg(e.message); }
    setBusy("");
  }
  return <div className="syncbar">
    <button className="secondary" disabled={!!busy} onClick={() => run("import")}>{busy === "import" ? "Updating sheet…" : "1. Update Sheet"}</button>
    <button className="primary" disabled={!!busy} onClick={() => run("sync")}>{busy === "sync" ? "Syncing…" : "2. Sync to Portal"}</button>
    <span>{msg}</span>
  </div>;
}
