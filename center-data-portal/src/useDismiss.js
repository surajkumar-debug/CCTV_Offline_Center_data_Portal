import { useEffect, useRef } from "react";

// Close a popup on outside click or Esc
export function useDismiss(close) {
  const ref = useRef(null);
  const fn = useRef(close);
  fn.current = close;
  useEffect(() => {
    const down = e => ref.current && !ref.current.contains(e.target) && fn.current();
    const key = e => e.key === "Escape" && fn.current();
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, []);
  return ref;
}
