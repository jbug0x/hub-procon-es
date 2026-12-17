import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

import { App } from "./App";
import { SessionProvider } from "./session";
import "./styles.css";
import { themeCss } from "./theme";

const style = document.createElement("style");
style.textContent = themeCss();
document.head.prepend(style);

const root = document.getElementById("root");
if (!root) throw new Error("Elemento #root não encontrado.");
createRoot(root).render(
  <StrictMode>
    <BrowserRouter basename="/painel">
      <SessionProvider>
        <App />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);
