import { useEffect, useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import Button from "./Button";
import {
  clearDeferredInstallPrompt,
  getDeferredInstallPrompt,
  isIosDevice,
  isStandalonePwa,
  subscribeInstallPrompt,
} from "../../util/pwaInstall";

const DISMISS_KEY = "spandan-pwa-install-dismissed";

const readDismissed = () => {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
};

export default function InstallPrompt() {
  const [promptEvent, setPromptEvent] = useState(getDeferredInstallPrompt);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(readDismissed);

  useEffect(() => {
    setIos(isIosDevice());
    setInstalled(isStandalonePwa());
    return subscribeInstallPrompt((next) => {
      setPromptEvent(next);
      if (!next && isStandalonePwa()) setInstalled(true);
    });
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* Storage can be blocked in private mode. */
    }
  };

  const install = async () => {
    if (!promptEvent) return;
    promptEvent.prompt();
    try {
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === "accepted") setInstalled(true);
    } finally {
      clearDeferredInstallPrompt();
    }
  };

  if (installed || dismissed) return null;
  if (!promptEvent && !ios) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[1200] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4">
      <div className="mx-auto flex w-full max-w-lg items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-raised">
        <img
          src="/pwa-192x192.png"
          alt=""
          className="h-12 w-12 shrink-0 rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Install app</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
            {promptEvent
              ? "Add Spandan Olympiad to your home screen for quicker access."
              : 'Tap Share, then "Add to Home Screen".'}
          </p>
        </div>
        {promptEvent ? (
          <Button type="button" onClick={install} className="shrink-0 !px-3">
            Install
          </Button>
        ) : null}
        <button
          type="button"
          aria-label="Dismiss install prompt"
          onClick={dismiss}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-primary-soft hover:text-primary"
        >
          <CloseIcon fontSize="small" />
        </button>
      </div>
    </div>
  );
}
