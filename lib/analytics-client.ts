import { COUNTRY_STORAGE_KEY } from "./country-storage";

export type AnalyticsEvent = "service_view" | "cta_click" | "calculator_run" | "application_submitted" | "network_submitted";

/**
 * First-party, cookieless analytics. Respects Do Not Track / Global Privacy
 * Control. Sends only event name, path, selected country code and small
 * non-personal metadata.
 */
export function track(event: AnalyticsEvent, meta: Record<string, string> = {}) {
  try {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
    let country: string | undefined;
    try { country = JSON.parse(localStorage.getItem(COUNTRY_STORAGE_KEY) || "null")?.code; } catch {}
    const body = JSON.stringify({ event, path: location.pathname, country, meta });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
    else fetch("/api/events", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
  } catch {
    /* analytics must never break the page */
  }
}
