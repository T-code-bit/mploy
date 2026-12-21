import { useEffect } from "react";

/**
 * Injects a JSON-LD <script> into <head> for the current route and
 * removes it on unmount / when the payload changes, so SPA navigation
 * never leaks stale structured data. Pass null/undefined to inject
 * nothing (e.g. while data is still loading).
 */
const useJsonLd = (id: string, payload: unknown) => {
  const serialized = payload == null ? null : JSON.stringify(payload);
  useEffect(() => {
    if (!serialized) return;
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = id;
    script.textContent = serialized;
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [id, serialized]);
};

export default useJsonLd;
