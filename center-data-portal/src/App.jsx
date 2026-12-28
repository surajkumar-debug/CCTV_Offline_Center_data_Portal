import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import { Search, RefreshCw, LogOut, LayoutDashboard, Building2, ShieldCheck } from "lucide-react";

const value = (row, key) => row?.row_data?.[key] ?? "";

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r => JSON.stringify(r.row_data || {}).toLowerCase().includes(q));
  }, [rows, query]);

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
      <header className="topbar"><div><p className="eyebrow">WORKSPACE / OVERVIEW</p><h1>Center List Datewise</h1></div><button className="ghost" onClick={signOut}><LogOut size={16}/> Sign out</button></header>
      {error && <div className="error">{error}</div>}
      <section className="stats">
        <article className="stat-card"><span>Visible records</span><strong>{rows.length.toLocaleString("en-IN")}</strong><small>Rows allowed by your access</small></article>
        <article className="stat-card"><span>Filtered records</span><strong>{filtered.length.toLocaleString("en-IN")}</strong><small>Current search result</small></article>
        <article className="stat-card"><span>Account role</span><strong className="role">{profile?.role || "vendor"}</strong><small>Controlled by database policy</small></article>
      </section>
      <section className="table-panel">
        <div className="table-heading"><div><h2>Center records</h2><p className="muted">Data synchronized from Google Sheets</p></div><button className="secondary" onClick={loadProfileAndRows} disabled={loading}><RefreshCw size={16} className={loading?"spin":""}/> Refresh</button></div>
        <div className="search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search visible records..."/></div>
        <div className="table-wrap"><table><thead><tr><th>Sheet row</th><th>Project Code</th><th>Center Name</th><th>City</th><th>Vendor Type</th><th>Vendor Code</th><th>Vendor Name</th></tr></thead>
          <tbody>{filtered.map(r=><tr key={r.id}><td>{r.sheet_row_number}</td><td>{value(r,"Project Code")}</td><td>{value(r,"Center Name")}</td><td>{value(r,"City")}</td><td>{r.vendor_type}</td><td>{r.vendor_code}</td><td>{value(r,"Vendor Name")}</td></tr>)}
          {!loading && filtered.length===0 && <tr><td colSpan="7" className="empty">No records found or no data has been synchronized yet.</td></tr>}
          {loading && <tr><td colSpan="7" className="empty">Loading records…</td></tr>}</tbody></table></div>
        <div className="table-footer"><span>Showing up to 5,000 records</span><span>{lastLoaded ? `Last loaded ${lastLoaded.toLocaleTimeString()}` : "Not loaded yet"}</span></div>
      </section>
    </main>
  </div>;
}