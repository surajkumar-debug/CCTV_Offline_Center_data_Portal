import { useState } from "react";

const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const num = v => Number(String(v ?? "").replace(/[^0-9.-]/g, "")) || 0;
const fmt = n => Math.round(n).toLocaleString("en-IN");
const COLORS = ["#0f8b83", "#4f6bed", "#e8943a", "#c2447a", "#7a5cc7", "#3b9b4a", "#d9534f", "#6b7f8a"];
// [label, possible header names]
const SUMS = ["Camera Amount", "Node Amount", "Setup Amount", "ISP Amount", "Manpower Amount", "Monitor Amount", "Laptop Amount", "UPS Amount", "Others Amount", "Ideal Subtotal", "Camera not Received in Data", "Offline Camera (HMS)", "Duplicate Camera", "Not Received Camera Duduction", "Duplicate Camera Deduction", ["ISP Deduction HMS", "ISP Deduction"], "Offline Camera Deduction", "Deduction Base on Calling Data", "Total Deduction in Ideal Billing", "Subtotal Post Deduction in Ideal Billing", "Cam Deduction", ["ISP Deduction Calling", "ISP Deduction (2)"], "Monitor Deduction", "UPS Deduction", "CCTV Data Deduction", "CSR Not Recived", "CSR Rejected Deduction", "Foldering Deduction", "Total Deductions"].map(x => [].concat(x));

export function Dashboard({ rows, columns, onPick }) {
  const find = (...names) => columns.find(c => names.map(norm).includes(norm(c)));
  const project = find("Project Code"), zm = find("ZM Name"), zone = find("Zone"), tc = find("TC Code") || find("Center Name");
  const vendor = find("Vendor Code"), ctype = find("Center Type");
  const get = (r, c) => String(r.row_data[c] ?? "").trim();
  const dims = [project, zm, zone].filter(Boolean);
  const [off, setOff] = useState([]);
  const by = dims.filter(d => !off.includes(d));
  const uniq = (list, f) => new Set(list.map(f).filter(Boolean)).size;
  const centers = list => uniq(list, r => tc && get(r, tc) && get(r, project) + "|" + get(r, tc));
  const sums = SUMS.map(names => [names[0], find(...names)]).filter(([, c]) => c);

  const split = col => {
    const m = new Map();
    if (col) rows.forEach(r => { const k = get(r, col) || "(Blank)"; m.set(k, [...(m.get(k) || []), r]); });
    return [...m].map(([k, list]) => [k, centers(list)]).sort((a, b) => b[1] - a[1]);
  };
  const groups = new Map();
  rows.forEach(r => { const k = JSON.stringify(by.map(d => get(r, d))); groups.set(k, [...(groups.get(k) || []), r]); });
  const table = [...groups].map(([k, list]) => ({ key: k, vals: JSON.parse(k), tc: list.filter(r => tc && get(r, tc)).length, uc: centers(list), sums: sums.map(([, c]) => list.reduce((a, r) => a + num(r.row_data[c]), 0)) }));

  const cards = [["Projects", project && uniq(rows, r => get(r, project))], ["Vendors", vendor && uniq(rows, r => get(r, vendor))], ["Unique centers", tc && centers(rows)], ["Center days", rows.length],
    ...split(ctype).slice(0, 3).map(([k, v]) => [k + " (unique)", v]), ...split(zone).map(([k, v]) => [k + " zone", v])].filter(([, v]) => v !== undefined);

  const Donut = ({ title, col }) => {
    const data = split(col).slice(0, 8), total = data.reduce((a, d) => a + d[1], 0) || 1;
    let used = 0;
    return <div className="chart"><h3>{title}</h3><div className="donut">
      <svg viewBox="0 0 42 42" role="img" aria-label={title}>{data.map(([k, v], i) => { const p = v / total * 100, el = <circle key={k} cx="21" cy="21" r="15.915" fill="none" strokeWidth="7" stroke={COLORS[i]} strokeDasharray={`${p} ${100 - p}`} strokeDashoffset={25 - used} />; used += p; return el; })}</svg>
      <ul>{data.map(([k, v], i) => <li key={k}><button onClick={() => k !== "(Blank)" && onPick(col, k)}><i style={{ background: COLORS[i] }} />{k} <b>{fmt(v)}</b></button></li>)}</ul></div></div>;
  };
  const top = split(project).slice(0, 10), max = Math.max(1, ...top.map(d => d[1]));

  return <div className="dash">
    <div className="kpis">{cards.map(([l, v]) => <div key={l}><small>{l}</small><strong>{fmt(v)}</strong></div>)}</div>
    <div className="charts">
      {zone && <Donut title="Unique centers by zone" col={zone} />}
      {ctype && <Donut title="Central vs center" col={ctype} />}
      {project && <div className="chart"><h3>Top projects by unique centers</h3><div className="columns">{top.map(([k, v], i) => <button key={k} title={k} onClick={() => onPick(project, k)}><b>{v}</b><i style={{ height: v / max * 120, background: COLORS[i % 8] }} /><span>{k}</span></button>)}</div></div>}
    </div>
    <section className="table-panel">
      <div className="chips">{dims.map(d => <button key={d} className={off.includes(d) ? "" : "on"} onClick={() => setOff(off.includes(d) ? off.filter(x => x !== d) : [...off, d])}>{d}</button>)}</div>
      <div className="table-wrap"><table className="sum">
        <thead><tr>{[...by, "Count of TC Code", "Unique centers", ...sums.map(s => s[0])].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{table.map(g => <tr key={g.key}>{g.vals.map((v, i) => <td key={i}>{v}</td>)}<td>{fmt(g.tc)}</td><td>{fmt(g.uc)}</td>{g.sums.map((v, i) => <td key={i}>{fmt(v)}</td>)}</tr>)}</tbody>
        <tfoot><tr>{by.map((d, i) => <td key={d}>{i ? "" : "Grand total"}</td>)}<td>{fmt(table.reduce((a, g) => a + g.tc, 0))}</td><td>{fmt(centers(rows))}</td>{sums.map(([l], i) => <td key={l}>{fmt(table.reduce((a, g) => a + g.sums[i], 0))}</td>)}</tr></tfoot>
      </table></div>
    </section>
  </div>;
}
