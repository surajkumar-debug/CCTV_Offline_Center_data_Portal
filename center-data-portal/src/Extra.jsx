import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { useDismiss } from "./useDismiss";

const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const val = (r, k) => String(r.row_data?.[k] ?? "");

export function HeaderFilter({ open, rows, filters, setFilters, close }) {
  const [q, setQ] = useState("");
  const ref = useDismiss(close);
  const all = [...new Set(rows.map(r => val(r, open.col)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const picked = filters[open.col] ?? all;
  const set = list => setFilters({ ...filters, [open.col]: list });
  const shown = all.filter(v => v.toLowerCase().includes(q.toLowerCase()));
  return <div className="filter-pop" ref={ref} style={{ top: open.top, left: Math.max(8, Math.min(open.left, window.innerWidth - 268)) }}>
    <header><b title={open.col}>{open.col}</b><small>{picked.length} of {all.length} selected</small></header>
    <input autoFocus placeholder="Search values" value={q} onChange={e => setQ(e.target.value)} />
    <label className="all"><input type="checkbox" checked={shown.every(v => picked.includes(v))} onChange={c => set(c.target.checked ? [...new Set([...picked, ...shown])] : picked.filter(v => !shown.includes(v)))} />Select all</label>
    <div className="filter-list">{shown.map(v => <label key={v}><input type="checkbox" checked={picked.includes(v)} onChange={() => set(picked.includes(v) ? picked.filter(x => x !== v) : [...picked, v])} />{v || "(Blank)"}</label>)}</div>
    <footer><button className="ghost" onClick={() => { const n = { ...filters }; delete n[open.col]; setFilters(n); close(); }}>Clear filter</button><button className="primary" onClick={close}>Done</button></footer>
  </div>;
}

export function Summary({ rows, columns }) {
  const wanted = ["projectcode", "vendorcode", "accountholder", "zmname", "zone", "vendortype"];
  const groups = columns.filter(c => wanted.some(w => norm(c).includes(w)));
  const [by, setBy] = useState("");
  const [sum, setSum] = useState("");
  const key = by || groups[0] || columns[0] || "";
  const map = {};
  rows.forEach(r => {
    const g = val(r, key) || "(Blank)";
    map[g] ??= { n: 0, total: 0 };
    map[g].n++;
    map[g].total += Number(val(r, sum).replace(/[^0-9.-]/g, "")) || 0;
  });
  return <section className="table-panel">
    <div className="toolbar">
      <label>Group by <select value={key} onChange={e => setBy(e.target.value)}>{(groups.length ? groups : columns).map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Total of <select value={sum} onChange={e => setSum(e.target.value)}><option value="">None</option>{columns.map(c => <option key={c}>{c}</option>)}</select></label>
    </div>
    <div className="table-wrap"><table><thead><tr><th>{key}</th><th>Records</th>{sum && <th>Total {sum}</th>}</tr></thead>
      <tbody>{Object.entries(map).sort((a, b) => b[1].n - a[1].n).map(([g, v]) => <tr key={g}><td>{g}</td><td>{v.n}</td>{sum && <td>{v.total.toLocaleString("en-IN")}</td>}</tr>)}</tbody></table></div>
  </section>;
}

export function Admin({ columns }) {
  const [users, setUsers] = useState([]);
  const [u, setU] = useState(null);
  const [msg, setMsg] = useState("");
  async function load() {
    const { data, error } = await supabase.rpc("admin_list_users");
    if (error) setMsg(error.message); else setUsers(data || []);
  }
  useEffect(() => { load(); }, []);
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [field, setField] = useState("");
  async function account(body) {
    const { error } = await supabase.functions.invoke("admin-users", { body });
    const detail = error && await error.context?.json?.().catch(() => null);
    setMsg(error ? detail?.error || error.message : body.id ? "Password changed" : "User created, ab access set karo");
    if (!error) { setPass(""); setEmail(""); load(); }
  }
  const edit = x => { setMsg(""); setPass(""); setU({ ...x, scopes: Object.fromEntries(Object.entries(x.scopes || {}).map(([k, v]) => [k, v.join(", ")])), vendors: (x.vendors || []).join("\n"), columns: x.columns || [] }); };
  async function save() {
    const split = s => s.split(/[,\n]/).map(v => v.trim()).filter(Boolean);
    const { error } = await supabase.rpc("admin_save_access", { p_user: u.id, p_role: u.role, p_scopes: Object.fromEntries(Object.entries(u.scopes).map(([k, v]) => [k, split(v)]).filter(([, v]) => v.length)), p_columns: u.columns, p_vendors: split(u.vendors) });
    setMsg(error ? error.message : "Access saved");
    if (!error) load();
  }
  return <section className="table-panel admin">
    <div><div className="new-user"><input placeholder="New user email" value={email} onChange={e => setEmail(e.target.value)} /><input type="password" autoComplete="new-password" placeholder="Password (8+)" value={u ? "" : pass} onFocus={() => setU(null)} onChange={e => setPass(e.target.value)} /><button className="primary" onClick={() => account({ email, password: pass })}>Create user</button></div>
    <ul>{users.map(x => <li key={x.id}><button className={u?.id === x.id ? "on" : ""} onClick={() => edit(x)}>{x.email}<small>{x.role}</small></button></li>)}</ul></div>
    <div>{msg && <p className="error">{msg}</p>}{!u ? <p className="muted">Select a user to set access.</p> : <>
      <label>Role <select value={u.role} onChange={e => setU({ ...u, role: e.target.value })}>{["admin", "mis", "zm", "pc", "vendor"].map(r => <option key={r}>{r}</option>)}</select></label>
      {["zm", "pc"].includes(u.role) && <div>
        <p>Data rules (column chuno, values comma se). Saare rules match hone chahiye.</p>
        <select value={field} onChange={e => { const k = e.target.value; setField(""); if (k) setU({ ...u, scopes: { ...u.scopes, [k]: u.scopes[k] || "" } }); }}><option value="">+ Add rule (Zone, ZM Name, PC...)</option>{columns.map(c => <option key={c}>{c}</option>)}</select>
        {Object.entries(u.scopes).map(([k, v]) => <label key={k}>{k}<input value={v} onChange={e => setU({ ...u, scopes: { ...u.scopes, [k]: e.target.value } })} /></label>)}
      </div>}
      {u.role === "vendor" && <label>Vendor codes, one per line (CODE or CODE:Type)<textarea rows="4" value={u.vendors} onChange={e => setU({ ...u, vendors: e.target.value })} /></label>}
      {["zm", "pc", "vendor"].includes(u.role) && <>
        <p>Visible columns <button className="ghost" onClick={() => setU({ ...u, columns })}>All</button> <button className="ghost" onClick={() => setU({ ...u, columns: [] })}>None</button></p>
        <div className="checks">{columns.map(c => <label key={c}><input type="checkbox" checked={u.columns.includes(c)} onChange={() => setU({ ...u, columns: u.columns.includes(c) ? u.columns.filter(x => x !== c) : [...u.columns, c] })} />{c}</label>)}</div>
      </>}
      <button className="primary" onClick={save}>Save access</button>
      <div className="new-user"><input type="password" autoComplete="new-password" placeholder="Naya password (8+)" value={pass} onChange={e => setPass(e.target.value)} /><button className="ghost" onClick={() => account({ id: u.id, password: pass })}>Set password</button></div>
    </>}</div>
  </section>;
}

export function OtpLogin() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState("");
  async function send() {
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
    setMsg(error ? error.message : "OTP sent to your email");
    if (!error) setSent(true);
  }
  async function verify() {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) setMsg(error.message);
  }
  return <details className="otp"><summary>Login with OTP / Forgot password</summary>
    <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
    {sent && <input inputMode="numeric" placeholder="OTP" value={code} onChange={e => setCode(e.target.value)} />}
    <button type="button" className="primary" onClick={sent ? verify : send}>{sent ? "Verify and login" : "Send OTP"}</button>
    {sent && <button type="button" className="ghost" onClick={send}>Resend</button>}
    <p className="muted">{msg || "Forgot password? Log in with OTP, then use Change password."}</p>
  </details>;
}

export function ChangePassword() {
  const [show, setShow] = useState(false);
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");
  async function save() {
    if (pass.length < 8) return setMsg("Use at least 8 characters");
    const { error } = await supabase.auth.updateUser({ password: pass });
    setMsg(error ? error.message : "Password changed");
    if (!error) setPass("");
  }
  if (!show) return <button className="ghost" onClick={() => setShow(true)}>Change password</button>;
  return <span className="new-user"><input type="password" autoComplete="new-password" placeholder="New password" value={pass} onChange={e => setPass(e.target.value)} /><button className="primary" onClick={save}>Save</button><button className="ghost" onClick={() => { setShow(false); setMsg(""); setPass(""); }}>Close</button>{msg}</span>;
}
