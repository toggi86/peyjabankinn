import { useEffect, useState } from "react";
import api from "../api/client";

let request;

/** The public keys for Google login and the bot check. A key is empty when the feature is off. */
export function useAuthConfig() {
  const [config, setConfig] = useState({});

  useEffect(() => {
    let active = true;
    request ??= api.get("auth/config/").then((res) => res.data);
    request.then(
      (data) => active && setConfig(data),
      () => {
        request = undefined; // try again on the next page
      }
    );
    return () => {
      active = false;
    };
  }, []);

  return config;
}

const scripts = {};

export function loadScript(src) {
  scripts[src] ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      delete scripts[src];
      script.remove();
      reject(new Error(`Could not load ${src}`));
    };
    document.head.appendChild(script);
  });
  return scripts[src];
}
