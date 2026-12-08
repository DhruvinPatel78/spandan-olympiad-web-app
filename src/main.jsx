import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Provider } from "react-redux";
import store from "./store";
import App from "./App.jsx";
import { clearApiCache } from "./util/apiCache";
import "./util/pwaInstall";
import "./index.css";

// Full reload and bfcache restore should never reuse SPA GET cache.
clearApiCache();
window.addEventListener("pageshow", (event) => {
  if (event.persisted) clearApiCache();
});

const removeNetlifyBadge = () => {
  document.getElementById("nl-badge-frame")?.remove();
};

removeNetlifyBadge();
new MutationObserver(removeNetlifyBadge).observe(document.body, {
  childList: true,
  subtree: true,
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
