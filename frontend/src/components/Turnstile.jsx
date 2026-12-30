import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { loadScript } from "../utils/authConfig";

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

// Lets the form be sent, so the server can answer with an error instead of a button that stays off
const FAILED = "failed";

/** Cloudflare's bot check. Only visible when Cloudflare wants the user to do something. */
export default function Turnstile({ siteKey, onToken }) {
  const box = useRef(null);
  const { i18n } = useTranslation();

  useEffect(() => {
    let widget;
    let active = true;
    loadScript(SCRIPT).then(
      () => {
        if (!active) return;
        widget = window.turnstile.render(box.current, {
          sitekey: siteKey,
          appearance: "interaction-only",
          size: "flexible",
          language: i18n.language,
          callback: onToken,
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(FAILED),
        });
      },
      () => active && onToken(FAILED)
    );
    return () => {
      active = false;
      if (widget) window.turnstile.remove(widget);
    };
  }, [siteKey, onToken, i18n.language]);

  return <div ref={box} />;
}
