import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import "./styles.css";
import "./visual-prototypes.css";

// Volt is the selected appearance. The previously reviewed mist URL remains available.
const visual = new URLSearchParams(window.location.search).get("visual") === "mist"
  ? "mist"
  : "volt";
document.documentElement.dataset.visual = visual;
document.querySelector('meta[name="theme-color"]')?.setAttribute(
  "content",
  visual === "mist" ? "#143139" : "#1c1d23",
);

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
