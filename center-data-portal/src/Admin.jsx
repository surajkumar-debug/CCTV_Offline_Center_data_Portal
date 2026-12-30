import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

const ROLES = ["admin", "mis", "zm", "pm", "pc", "ap", "vendor"];
const num = v => Number(String(v ?? "").replace(/[^0-9.-]/g, "")) || 0;
const uniq = (rows, c) => [...new Set(rows.map(r => String(r.row_data[c] ?? "")).filter(Boolean))].sort();
const flip = (l, v) => l.includes(v) ? l.filter(x => x !== v) : [...l, v];
const blank = { email: "", password: "", role: "zm", scopes: {}, columns: [], vendors: "" };

export function Admin({ columns, rows }) {
  const [users, setUsers] = useState([]);
  const [u, setU] = useState(null);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    const { data, error } = await supabase.rpc("admin_list_users");
    if (error) setMsg(error.message);
    setUsers(data || []);
    return data || [];
  }
  useEffect(() => { load(); }, []);
  const patch = p => setU({ ...u, ...p });
  const full = !["admin", "mis"].includes(u?.role);

  async function account(body) {
    const { error } = await supabase.functions.invoke("admin-users", { body });
    if (!error) return;
    const d = await error.context?.json?.().catch(() => null);
    throw new Error(d?.error || error.message);
  }
  async function save() {
    setBusy(true); setMsg("");
    try {
      let id = u.id;
      if (!id) {
        const email = u.email.trim().toLowerCase();
        await account({ email, password: u.password });
        id = (await load()).find(x => x.email === email)?.id;
        setU({ ...u, id, password: "" });
      } else if (u.password) await account({ id, password: u.password });
      const { error } = await supabase.rpc("admin_save_access", {
        p_user: id, p_role: u.role, p_columns: u.columns,
        p_scopes: Object.fromEntries(Object.entries(u.scopes).filter(([, v]) => v.length)),
        p_vendors: u.vendors.split(/[,\n]/).map(v => v.trim()).filter(Boolean) });
      if (error) throw error;
      setMsg("Saved"); load();
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  }

  return <section className="table-panel admin">
    <div>
      <button className="primary" onClick={() => { setU({ ...blank }); setMsg(""); }}>+ Add user</button>
      <input className="find" placeholder="Search users" value={q} onChange={e => setQ(e.target.value)} />
      <ul>{users.filter(x => x.email.includes(q.toLowerCase())).map(x => <li key={x.id}><button className={u?.id === x.id ? "on" : ""} onClick={() => { setMsg(""); setU({ ...blank, ...x, password: "", scopes: x.scopes || {}, columns: x.columns || [], vendors: (x.vendors || []).join("\n") }); }}>{x.email}<small className="badge">{x.role}</small></button></li>)}</ul>
    </div>
    {!u ? <p className="muted">User chuno ya Add user dabao.</p> : <div>
      <h3>1. Login</h3>
      <div className="new-user"><input placeholder="Email" value={u.email} disabled={!!u.id} onChange={e => patch({ email: e.target.value })} />
        <input type="password" autoComplete="new-password" placeholder={u.id ? "New password (optional)" : "Password (8+)"} value={u.password} onChange={e => patch({ password: e.target.value })} /></div>
      <h3>2. Role</h3>
      <div className="chips">{ROLES.map(r => <button key={r} className={u.role === r ? "on" : ""} onClick={() => patch({ role: r })}>{r.toUpperCase()}</button>)}</div>
      {!full && <p className="muted">Admin aur MIS ko saara data dikhta hai.</p>}
      {full && <>
        <h3>3. Data access</h3>
        {u.role === "vendor" ? <textarea rows="3" placeholder="Vendor code per line (CODE or CODE:Type)" value={u.vendors} onChange={e => patch({ vendors: e.target.value })} /> : <>
          <select value="" onChange={e => patch({ scopes: { ...u.scopes, [e.target.value]: [] } })}><option value="">+ Column chuno</option>{columns.map(c => <option key={c}>{c}</option>)}</select>
          {Object.entries(u.scopes).map(([c, picked]) => <div key={c} className="rule"><b>{c}</b> <button className="ghost" onClick={() => { const s = { ...u.scopes }; delete s[c]; patch({ scopes: s }); }}>Remove</button>
            <div className="checks">{uniq(rows, c).map(v => <label key={v}><input type="checkbox" checked={picked.includes(v)} onChange={() => patch({ scopes: { ...u.scopes, [c]: flip(picked, v) } })} />{v}</label>)}</div></div>)}
        </>}
        <h3>4. Columns ({u.columns.length}/{columns.length}) <button className="ghost" onClick={() => patch({ columns })}>All</button> <button className="ghost" onClick={() => patch({ columns: [] })}>None</button></h3>
        <div className="checks">{columns.map(c => <label key={c}><input type="checkbox" checked={u.columns.includes(c)} onChange={() => patch({ columns: flip(u.columns, c) })} />{c}</label>)}</div>
      </>}
      <button className="primary" disabled={busy} onClick={save}>{busy ? "Saving…" : u.id ? "Save changes" : "Create user"}</button> {msg}
    </div>}
  </section>;
}

export function Summary({ rows, columns, onPick }) {
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const groups = columns.filter(c => ["projectcode", "vendorcode", "accountholder", "zmname", "zone", "vendortype"].some(w => norm(c).includes(w)));
  const [by, setBy] = useState("");
  const [sum, setSum] = useState("");
  const key = columns.includes(by) ? by : groups[0] || columns[0] || "";
  const map = new Map();
  rows.forEach(r => { const g = String(r.row_data[key] ?? ""); const v = map.get(g) || { n: 0, t: 0 }; v.n++; v.t += num(r.row_data[sum]); map.set(g, v); });
  const list = [...map].sort((a, b) => sum ? b[1].t - a[1].t : b[1].n - a[1].n);
  const max = Math.max(1, ...list.map(([, v]) => Math.abs(sum ? v.t : v.n)));
  const fmt = n => n.toLocaleString("en-IN");
  const cards = [["Records", rows.length], [key, list.length], ...(sum ? [["Total " + sum, rows.reduce((a, r) => a + num(r.row_data[sum]), 0)]] : [])];
  return <>
    <div className="kpis">{cards.map(([l, v]) => <div key={l}><small>{l}</small><strong>{fmt(v)}</strong></div>)}</div>
    <section className="table-panel">
      <div className="chips">{groups.map(c => <button key={c} className={c === key ? "on" : ""} onClick={() => setBy(c)}>{c}</button>)}</div>
      <div className="toolbar"><select value={key} onChange={e => setBy(e.target.value)}>{columns.map(c => <option key={c}>{c}</option>)}</select>
        <select value={sum} onChange={e => setSum(e.target.value)}><option value="">Count records</option>{columns.map(c => <option key={c} value={c}>Total: {c}</option>)}</select></div>
      {list.map(([g, v]) => <button className="bar" key={g} onClick={() => onPick(key, g)}><span>{g || "(Blank)"}</span><i><b style={{ width: Math.abs(sum ? v.t : v.n) / max * 100 + "%" }} /></i><em>{fmt(sum ? v.t : v.n)}</em></button>)}
    </section>
  </>;
}
