import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { logout } from "../store/authSlice";
import {
  clearPwaActiveMark,
  isStandalonePwa,
  markPwaActive,
  shouldLogoutAfterPwaClose,
} from "./pwaInstall";

export default function PwaAutoLogout() {
  const dispatch = useDispatch();
  const loggedIn = useSelector((state) => state.auth.loggedIn);

  useEffect(() => {
    if (!isStandalonePwa()) return undefined;

    const logoutIfClosedTooLong = () => {
      if (!loggedIn) return;
      if (shouldLogoutAfterPwaClose()) {
        clearPwaActiveMark();
        dispatch(logout());
        return;
      }
      markPwaActive();
    };

    const markClosed = () => {
      if (loggedIn) markPwaActive();
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        markClosed();
        return;
      }
      logoutIfClosedTooLong();
    };

    const onPageShow = () => logoutIfClosedTooLong();

    if (loggedIn) logoutIfClosedTooLong();

    const heartbeat = loggedIn
      ? window.setInterval(() => {
          if (document.visibilityState === "visible") markPwaActive();
        }, 15000)
      : null;

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", markClosed);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("freeze", markClosed);

    return () => {
      if (heartbeat) window.clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", markClosed);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("freeze", markClosed);
    };
  }, [dispatch, loggedIn]);

  return null;
}
