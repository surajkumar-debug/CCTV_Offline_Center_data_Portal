import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import { Search, RefreshCw, LogOut, LayoutDashboard, Building2, ShieldCheck, Download, X } from "lucide-react";

const PAGE = 50;
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const text = (row, key) => String(row?.row_data?.[key] ?? "");
const unique = list => [...new Set(list.filter(Boolean))].sort();

import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const val = (r, k) => String(r.row_data?.[k] ?? "");



export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [lastLoaded, setLastLoaded] = useState(null);
  const [type, setType] = useState("");
  const [code, setCode] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadProfileAndRows();
    else { setProfile(null); setRows([]); }
  }, [session]);

  async function loadProfileAndRows() {
    setLoading(true); setError("");
    try {
      const { data: p, error: pe } = await supabase.from("profiles").select("full_name, role").eq("id", session.user.id).single();
      if (pe) throw pe;
      setProfile(p);
      const { data, error: de } = await supabase.from("center_list_datewise").select("id,sheet_row_number,vendor_code,vendor_type,row_data,updated_at").order("sheet_row_number").limit(5000);
      if (de) throw de;
      setRows(data || []);
      setLastLoaded(new Date());
    } catch (e) { setError(e.message || "Unable to load portal data."); }
    finally { setLoading(false); }
  }

  async function signIn(e) {
    e.preventDefault(); setError("");
    const { error: e1 } = await supabase.auth.signInWithPassword({ email, password });
    if (e1) setError(e1.message);
  }

  async function signOut() { await supabase.auth.signOut(); }

  // Sheet ka column order "__columns" se aata hai (jsonb key order save nahi karta)
  const columns = useMemo(() => {
    const saved = rows.find(r => r.row_data?.__columns)?.row_data.__columns;
    const all = saved || [...new Set(rows.flatMap(r => Object.keys(r.row_data || {})))].filter(k => k !== "__columns");
    const main = all.find(k => norm(k) === "centername") || all.find(k => norm(k).includes("centername"));
    return main ? [main, ...all.filter(k => k !== main)] : all;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(r =>
      (!type || r.vendor_type === type) &&
      (!code || r.vendor_code === code) &&
      (!q || columns.some(k => text(r, k).toLowerCase().includes(q))));
  }, [rows, columns, query, type, code]);

  useEffect(() => setPage(0), [query, type, code]);
  useEffect(() => {
    const esc = e => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages - 1);

  function downloadCsv() {
    const cell = v => {
      let s = String(v);
      if (/^[=+@\t\r]|^-(?!\d)/.test(s)) s = "'" + s;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = [columns.map(cell).join(","), ...filtered.map(r => columns.map(k => cell(text(r, k))).join(","))];
    const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "center-list.csv"; link.click();
    URL.revokeObjectURL(url);
  }

  if (!supabase) return <main className="center"><section className="panel"><h1>Portal setup required</h1><p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in your Vercel environment variables, then redeploy.</p></section></main>;

  if (!session) return <main className="login-shell"><form className="login-card" onSubmit={signIn}>
    <div className="brand-mark"><Building2 size={25}/></div><p className="eyebrow">CENTER DATA MANAGEMENT</p>
    <h1>Welcome back</h1><p className="muted">Sign in to access your assigned center data.</p>
    {error && <div className="error">{error}</div>}
    <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="name@company.com"/></label>
    <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Your password"/></label>
    <button className="primary full">Sign in</button>
    <p className="tiny">User accounts are created by the portal administrator in Supabase.</p>
  </form></main>;

  return <div className="app-shell">
    <aside className="sidebar"><div className="side-brand"><div className="brand-mark small"><Building2 size={19}/></div><span>Center Portal</span></div>
      <div className="nav-active"><LayoutDashboard size={18}/> Overview</div>
      <div className="side-note"><ShieldCheck size={16}/> Secure vendor access</div>
      <div className="side-user"><div className="avatar">{(profile?.full_name || session.user.email).slice(0,1).toUpperCase()}</div><div><b>{profile?.full_name || "Portal User"}</b><small>{profile?.role || "vendor"}</small></div></div>
    </aside>
    <main className="content">
      <header className="topbar"><div><h1>Center List Datewise</h1><p className="muted">{filtered.length.toLocaleString("en-IN")} of {rows.length.toLocaleString("en-IN")} records, {columns.length} columns{lastLoaded && `, loaded ${lastLoaded.toLocaleTimeString()}`}</p></div><button className="ghost" onClick={signOut}><LogOut size={16}/> Sign out</button></header>
      {error && <div className="error">{error}</div>}
      <section className="table-panel">
        <div className="toolbar">
          <div className="search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search all columns"/></div>
          <select value={type} onChange={e=>setType(e.target.value)} aria-label="Vendor type"><option value="">All vendor types</option>{unique(rows.map(r=>r.vendor_type)).map(v=><option key={v}>{v}</option>)}</select>
          <select value={code} onChange={e=>setCode(e.target.value)} aria-label="Vendor code"><option value="">All vendor codes</option>{unique(rows.map(r=>r.vendor_code)).map(v=><option key={v}>{v}</option>)}</select>
          <button className="secondary" onClick={loadProfileAndRows} disabled={loading}><RefreshCw size={16} className={loading?"spin":""}/> Refresh</button>
          <button className="primary" onClick={downloadCsv} disabled={!filtered.length}><Download size={16}/> Download CSV</button>
        </div>
        <div className="table-wrap"><table>
          <thead><tr>{columns.map(k=><th key={k}>{k}</th>)}</tr></thead>
          <tbody>
            {filtered.slice(current*PAGE, (current+1)*PAGE).map(r=><tr key={r.id} tabIndex={0} onClick={()=>setSelected(r)} onKeyDown={e=>e.key==="Enter" && setSelected(r)}>{columns.map(k=><td key={k} title={text(r,k)}>{text(r,k)}</td>)}</tr>)}
            {!filtered.length && <tr><td colSpan={columns.length || 1} className="empty">{loading ? "Loading records…" : "No records found. Clear the filters or press Refresh."}</td></tr>}
          </tbody>
        </table></div>
        <div className="table-footer"><span>Click a row to see full details</span>
          <span className="pager"><button className="ghost" disabled={current===0} onClick={()=>setPage(current-1)}>Previous</button> Page {current+1} of {pages} <button className="ghost" disabled={current>=pages-1} onClick={()=>setPage(current+1)}>Next</button></span></div>
      </section>
    </main>
    {selected && <div className="overlay" onClick={()=>setSelected(null)}>
      <aside className="drawer" onClick={e=>e.stopPropagation()}>
        <header><h2>{text(selected, columns[0]) || "Record"}</h2><button className="ghost" onClick={()=>setSelected(null)} aria-label="Close"><X size={16}/></button></header>
        <p className="muted">Sheet row {selected.sheet_row_number}</p>
        <dl>{columns.filter(k=>text(selected,k)).map(k=><div key={k}><dt>{k}</dt><dd>{text(selected,k)}</dd></div>)}</dl>
      </aside>
    </div>}
  </div>;
}
