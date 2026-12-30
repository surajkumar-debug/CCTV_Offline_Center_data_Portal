import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const val = (r, k) => String(r.row_data?.[k] ?? "");

export function HeaderFilter({ open, rows, filters, setFilters, close }) {
  const [q, setQ] = useState("");
  const all = [...new Set(rows.map(r => val(r, open.col)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const picked = filters[open.col] ?? all;
  const set = list => setFilters({ ...filters, [open.col]: list });
  const shown = all.filter(v => v.toLowerCase().includes(q.toLowerCase()));
  return <div className="filter-pop" style={{ top: open.top, left: Math.max(8, Math.min(open.left, window.innerWidth - 268)) }}>
    <input autoFocus placeholder="Search values" value={q} onChange={e => setQ(e.target.value)} />
    <div className="filter-actions"><button onClick={() => set(shown)}>Select shown</button><button onClick={() => set([])}>Clear all</button><button onClick={() => { const n = { ...filters }; delete n[open.col]; setFilters(n); close(); }}>Reset</button><button onClick={close}>Done</button></div>
    <div className="filter-list">{shown.map(v => <label key={v}><input type="checkbox" checked={picked.includes(v)} onChange={() => set(picked.includes(v) ? picked.filter(x => x !== v) : [...picked, v])} />{v || "(Blank)"}</label>)}</div>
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
  const edit = x => { setMsg(""); setU({ ...x, zones: (x.zones || []).join(", "), vendors: (x.vendors || []).join("\n"), columns: x.columns || [] }); };
  async function save() {
    const split = s => s.split(/[,\n]/).map(v => v.trim()).filter(Boolean);
    const { error } = await supabase.rpc("admin_save_access", { p_user: u.id, p_role: u.role, p_zones: split(u.zones), p_columns: u.columns, p_vendors: split(u.vendors) });
    setMsg(error ? error.message : "Access saved");
    if (!error) load();
  }
  return <section className="table-panel admin">
    <ul>{users.map(x => <li key={x.id}><button className={u?.id === x.id ? "on" : ""} onClick={() => edit(x)}>{x.email}<small>{x.role}</small></button></li>)}</ul>
    <div>{msg && <p className="error">{msg}</p>}{!u ? <p className="muted">Select a user to set access.</p> : <>
      <label>Role <select value={u.role} onChange={e => setU({ ...u, role: e.target.value })}>{["admin", "mis", "zm", "vendor"].map(r => <option key={r}>{r}</option>)}</select></label>
      {u.role === "zm" && <label>Zones (comma separated)<input value={u.zones} onChange={e => setU({ ...u, zones: e.target.value })} /></label>}
      {u.role === "vendor" && <label>Vendor codes, one per line (CODE or CODE:Type)<textarea rows="4" value={u.vendors} onChange={e => setU({ ...u, vendors: e.target.value })} /></label>}
      {["zm", "vendor"].includes(u.role) && <>
        <p>Visible columns <button className="ghost" onClick={() => setU({ ...u, columns })}>All</button> <button className="ghost" onClick={() => setU({ ...u, columns: [] })}>None</button></p>
        <div className="checks">{columns.map(c => <label key={c}><input type="checkbox" checked={u.columns.includes(c)} onChange={() => setU({ ...u, columns: u.columns.includes(c) ? u.columns.filter(x => x !== c) : [...u.columns, c] })} />{c}</label>)}</div>
      </>}
      <button className="primary" onClick={save}>Save access</button>
    </>}</div>
  </section>;
}
