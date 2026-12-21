import { useEffect, useState } from "react";
import { isFestiveSeason } from "@/lib/festive-season";

/** Festive layer on/off, rechecked every minute so open pages turn off
 *  automatically at Nairobi midnight on 3 Jan 2027. */
export function useFestiveSeason(): boolean {
  const [active, setActive] = useState(() => isFestiveSeason());
  useEffect(() => {
    const refresh = () => setActive(isFestiveSeason());
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return active;
}

