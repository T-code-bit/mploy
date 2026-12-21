import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initNativeShell } from "./lib/native";
import { registerServiceWorker } from "./lib/pwa";

try { if (localStorage.getItem("mploy-theme") === "dark") document.documentElement.classList.add("dark"); } catch { /* ignore */ }
initNativeShell();
registerServiceWorker();

createRoot(document.getElementById("root")!).render(<App />);
