"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics-client";

/** Privacy-preserving, first-party event (no cookies, no personal data). */
export function ServiceViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    track("service_view", { service: slug });
  }, [slug]);
  return null;
}
