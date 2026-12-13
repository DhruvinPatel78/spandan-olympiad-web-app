let deferredPrompt = null;
const listeners = new Set();

const notify = () => {
  listeners.forEach((listener) => listener(deferredPrompt));
};

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
}

export const getDeferredInstallPrompt = () => deferredPrompt;

export const clearDeferredInstallPrompt = () => {
  deferredPrompt = null;
  notify();
};

export const subscribeInstallPrompt = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const isStandalonePwa = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

const PWA_LAST_ACTIVE_KEY = "pwaLastActiveAt";
export const PWA_CLOSE_LOGOUT_MS = 5 * 60 * 1000;

export const markPwaActive = () => {
  if (typeof window === "undefined" || !isStandalonePwa()) return;
  localStorage.setItem(PWA_LAST_ACTIVE_KEY, String(Date.now()));
};

export const clearPwaActiveMark = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(PWA_LAST_ACTIVE_KEY);
};

export const shouldLogoutAfterPwaClose = () => {
  if (typeof window === "undefined" || !isStandalonePwa()) return false;
  const lastActive = Number(localStorage.getItem(PWA_LAST_ACTIVE_KEY) || 0);
  if (!Number.isFinite(lastActive) || lastActive <= 0) return false;
  const elapsed = Date.now() - lastActive;
  return elapsed >= PWA_CLOSE_LOGOUT_MS;
};

export const isIosDevice = () => {
  const ua = window.navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  return (
    window.navigator.platform === "MacIntel" &&
    window.navigator.maxTouchPoints > 1
  );
};
