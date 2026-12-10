import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  ready: (callback: () => void) => void;
  render: (container: HTMLElement, options: {
    sitekey: string;
    action: "contact";
    language: "es" | "en";
    size: "flexible";
    "response-field": false;
    callback: (token: string) => void;
    "expired-callback": () => void;
    "error-callback": () => void;
    "timeout-callback": () => void;
    "unsupported-callback": () => void;
  }) => string | undefined;
  isExpired: (widgetId: string) => boolean;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

let scriptLoad: Promise<TurnstileApi> | undefined;

function loadTurnstile() {
  if (!scriptLoad) {
    scriptLoad = new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      // Turnstile requires async and defer to be disabled when using ready().
      script.async = false;
      const onError = () => {
        script.remove();
        reject(new Error("Turnstile could not load"));
      };
      script.onerror = onError;
      script.onload = () => {
        const api = (window as Window & { turnstile?: TurnstileApi }).turnstile;
        if (!api) {
          onError();
          return;
        }
        try {
          api.ready(() => resolve(api));
        } catch {
          onError();
        }
      };
      document.head.append(script);
    }).catch((error: unknown) => {
      scriptLoad = undefined;
      throw error;
    });
  }
  return scriptLoad;
}

export function useTurnstile(siteKey: string, locale: "es" | "en") {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<{ api: TurnstileApi; id: string } | null>(null);
  const tokenRef = useRef("");
  const [status, setStatus] = useState<"pending" | "ready" | "expired" | "failed">("pending");

  useEffect(() => {
    const container = containerRef.current;
    if (!siteKey || !container) return;

    let active = true;
    const invalidate = (nextStatus: "failed" | "expired") => {
      if (!active) return;
      tokenRef.current = "";
      setStatus(nextStatus);
    };
    const fail = () => invalidate("failed");

    setStatus("pending");
    loadTurnstile().then((api) => {
      if (!active) return;
      const id = api.render(container, {
        sitekey: siteKey,
        action: "contact",
        language: locale,
        size: "flexible",
        "response-field": false,
        callback: (token) => {
          if (!active) return;
          tokenRef.current = token;
          setStatus(token ? "ready" : "failed");
        },
        "expired-callback": () => invalidate("expired"),
        "error-callback": fail,
        "timeout-callback": fail,
        "unsupported-callback": fail,
      });
      if (id) widgetRef.current = { api, id };
      else fail();
    }).catch(fail);

    return () => {
      active = false;
      tokenRef.current = "";
      const widget = widgetRef.current;
      widgetRef.current = null;
      if (widget) widget.api.remove(widget.id);
    };
  }, [siteKey, locale]);

  const resetWidget = () => {
    tokenRef.current = "";
    const widget = widgetRef.current;
    if (!widget) return;
    setStatus("pending");
    try {
      widget.api.reset(widget.id);
    } catch {
      setStatus("failed");
    }
  };

  const takeToken = () => {
    const widget = widgetRef.current;
    if (!widget || !tokenRef.current) return "";
    if (widget.api.isExpired(widget.id)) {
      resetWidget();
      return "";
    }
    const token = tokenRef.current;
    tokenRef.current = "";
    setStatus("pending");
    return token;
  };

  return { containerRef, status, takeToken, resetWidget };
}
