import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useDismiss } from "./useDismiss";
import { Filter } from "lucide-react";

const W = 170;
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const ink = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? "#102b3b" : "#fff"; };

export function DataTable({ userKey, columns, meta, all, rows, filters, onFilter, onRow, tools }) {
  const pop = useDismiss(() => setPanel(false));
  const [prefs, setPrefs] = useState(() => read(userKey));
  const [panel, setPanel] = useState(false);
  useEffect(() => { try { localStorage.setItem(userKey, JSON.stringify(prefs)); } catch {} }, [prefs, userKey]);

  const order = [...(prefs.order || []).filter(c => columns.includes(c)), ...columns.filter(c => !(prefs.order || []).includes(c))];
  const hidden = prefs.hidden || [], pinned = prefs.pinned || [], frozen = prefs.frozen ?? 1;
  const shown = order.filter(c => !hidden.includes(c));
  const set = patch => setPrefs({ ...prefs, ...patch });
  const toggle = (list, v) => list.includes(v) ? list.filter(x => x !== v) : [...list, v];
  const move = (i, d) => { const n = [...order]; if (!n[i + d]) return; [n[i], n[i + d]] = [n[i + d], n[i]]; set({ order: n }); };
  const width = c => prefs.widths?.[c] || W;
  const size = c => ({ width: width(c), minWidth: width(c), maxWidth: width(c) });
  const stick = i => i < frozen ? { position: "sticky", left: 44 + shown.slice(0, i).reduce((a, c) => a + width(c), 0) } : {};
  const resize = (e, c) => {
    e.preventDefault();
    const x = e.clientX, start = width(c);
    const drag = ev => setPrefs(p => ({ ...p, widths: { ...p.widths, [c]: Math.max(70, Math.min(600, start + ev.clientX - x)) } }));
    const stop = () => { window.removeEventListener("pointermove", drag); window.removeEventListener("pointerup", stop); };
    window.addEventListener("pointermove", drag);
    window.addEventListener("pointerup", stop);
  };

  const groups = [];
  shown.forEach((c, i) => {
    const g = meta[c]?.g || "", last = groups[groups.length - 1];
    if (last && last.g === g && i !== frozen) last.n++; else groups.push({ g, n: 1, i });
  });
  const hasGroups = groups.some(x => x.g);
  const pinRows = all.filter(r => pinned.includes(r.id));
  const headH = hasGroups ? 60 : 32;

  const line = (r, pin) => <tr key={r.id} className={pin >= 0 ? "pinned" : ""} onClick={() => onRow(r)}>
    <td className="pin" style={pin >= 0 ? { top: headH + pin * 28 } : {}}><button title="Freeze row" onClick={e => { e.stopPropagation(); set({ pinned: toggle(pinned, r.id) }); }}>{pin >= 0 ? "★" : "☆"}</button></td>
    {shown.map((c, i) => <td key={c} title={String(r.row_data[c] ?? "")} style={{ ...size(c), ...stick(i), ...(pin >= 0 ? { position: "sticky", top: headH + pin * 28, zIndex: i < frozen ? 3 : 2 } : {}) }}>{r.row_data[c]}</td>)}
  </tr>;

  return <>
    {tools && createPortal(<>
      <label className="freeze">Freeze <input type="number" min="0" max="5" value={frozen} onChange={e => set({ frozen: Math.max(0, Math.min(5, Number(e.target.value))) })} /></label>
      <span className="popwrap" ref={pop}><button className="ghost" onClick={() => setPanel(!panel)}>Columns ▾</button>
        {panel && <div className="colpanel">{order.map((c, i) => <div key={c}>
          <label><input type="checkbox" checked={!hidden.includes(c)} onChange={() => set({ hidden: toggle(hidden, c) })} />{c}</label>
          <button onClick={() => move(i, -1)}>↑</button><button onClick={() => move(i, 1)}>↓</button></div>)}</div>}</span>
      <button className="ghost" onClick={() => setPrefs({})}>Reset view</button>
    </>, tools)}
    <div className="table-wrap"><table className="grid">
      <thead>
        {hasGroups && <tr className="groups"><th className="pin" />{groups.map(x => <th key={x.i} colSpan={x.n} style={stick(x.i)}>{x.g}</th>)}</tr>}
        <tr><th className="pin" style={{ top: headH - 32 }} />{shown.map((c, i) => {
          const bg = meta[c]?.c && meta[c].c !== "#ffffff" ? meta[c].c : "#f3f7f8";
          return <th key={c} title={c} style={{ ...size(c), ...stick(i), top: headH - 32, zIndex: i < frozen ? 5 : 4, background: bg, color: ink(bg) }}><span>{c}</span>
            <button className={filters[c] ? "fbtn on" : "fbtn"} aria-label={"Filter " + c} onClick={e => { const b = e.currentTarget.getBoundingClientRect(); onFilter({ col: c, top: b.bottom + 4, left: b.left }); }}><Filter size={14} strokeWidth={2.5}/></button><i className="resize" title="Drag to resize" onPointerDown={e => resize(e, c)} /></th>;
        })}</tr>
      </thead>
      <tbody>{pinRows.map((r, i) => line(r, i))}{rows.filter(r => !pinned.includes(r.id)).map(r => line(r, -1))}</tbody>
    </table>{!rows.length && !pinRows.length && <p className="empty">No records found</p>}</div>
  </>;
}
