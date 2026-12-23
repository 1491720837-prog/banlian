import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import "./styles.css";
import "./visual-prototypes.css";

// Opt-in review URLs share the application and its existing session state.
const visual = new URLSearchParams(window.location.search).get("visual");
if (visual === "mist" || visual === "volt") {
  document.documentElement.dataset.visual = visual;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    "content",
    visual === "mist" ? "#143139" : "#1c1d23",
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
