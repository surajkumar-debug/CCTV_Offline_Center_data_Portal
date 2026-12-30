import { useState } from "react";
import { useDismiss } from "./useDismiss";
import { LogOut } from "lucide-react";
import { ChangePassword } from "./Extra";

export function Header({ user, role, fullName, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(() => setOpen(false));
  const name = fullName || user.user_metadata?.full_name || user.email.split("@")[0].split(/[._-]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
  const initials = name.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase();
  return <header className="apphead">
    <div><h1>Welcome, {name}</h1><p className="muted">Center List Datewise</p></div>
    <div className="profile" ref={ref}>
      <button className="who" onClick={() => setOpen(!open)} aria-expanded={open}><i>{initials}</i><span><b>{name}</b><small>{(role || "").toUpperCase()}</small></span>▾</button>
      {open && <div className="menu">
        <b>{name}</b><small>{user.email}</small><small>Role: {(role || "").toUpperCase()}</small>
        <ChangePassword />
        <button className="ghost" onClick={onSignOut}><LogOut size={15} /> Sign out</button>
      </div>}
    </div>
  </header>;
}
