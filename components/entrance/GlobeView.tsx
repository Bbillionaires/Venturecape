"use client";

import { useEffect, useRef, useState } from "react";
import type { GlobeInstance } from "globe.gl";
import { featureCentroid, isWebGLAvailable, validateCountryGeoJson, type CountryFeature } from "@/lib/geo";

export type GlobeFailure = "webgl" | "geojson" | "runtime";

/**
 * Interactive WebGL globe. Loaded with `ssr: false` inside the client boundary.
 * Any failure is reported via `onFailure`; the searchable list keeps working.
 */
export default function GlobeView({
  selectedCode,
  onSelect,
  onFailure,
  reducedMotion,
}: {
  selectedCode: string | null;
  onSelect: (code: string) => void;
  onFailure: (reason: GlobeFailure) => void;
  reducedMotion: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<GlobeInstance | null>(null);
  const featuresRef = useRef<CountryFeature[]>([]);
  const selectedRef = useRef<string | null>(selectedCode);
  const hoverRef = useRef<CountryFeature | null>(null);
  // Stable callback refs so the globe never needs re-binding.
  const onSelectRef = useRef(onSelect);
  const onFailureRef = useRef(onFailure);
  const [hoverName, setHoverName] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onFailureRef.current = onFailure;
  }, [onSelect, onFailure]);

  // Create once; dispose on unmount.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (!isWebGLAvailable()) {
      onFailureRef.current("webgl");
      return;
    }
    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;
    const abort = new AbortController();

    const capColor = (f: object) => {
      const feat = f as CountryFeature;
      if (feat.properties.iso_a2 && feat.properties.iso_a2 === selectedRef.current) return "rgba(212,175,55,0.85)";
      if (feat === hoverRef.current && feat.properties.selectable) return "rgba(245,215,122,0.35)";
      return feat.properties.selectable ? "rgba(16,28,48,0.15)" : "rgba(120,120,120,0.12)";
    };

    (async () => {
      try {
        const res = await fetch("/data/countries.geojson", { signal: abort.signal });
        if (!res.ok) throw new Error(`GeoJSON HTTP ${res.status}`);
        const { features } = validateCountryGeoJson(await res.json());
        if (disposed) return;
        featuresRef.current = features;

        const { default: Globe } = await import("globe.gl");
        if (disposed) return;
        const globe = new Globe(el, { rendererConfig: { antialias: true, alpha: true } });
        globeRef.current = globe;
        globe
          .width(el.clientWidth)
          .height(el.clientHeight)
          .backgroundColor("rgba(0,0,0,0)")
          .globeImageUrl("/textures/earth.jpg")
          .showAtmosphere(true)
          .atmosphereColor("#F5D77A")
          .atmosphereAltitude(0.18)
          .polygonsData(features)
          .polygonAltitude((f: object) => ((f as CountryFeature).properties.iso_a2 === selectedRef.current ? 0.03 : 0.006))
          .polygonCapColor(capColor)
          .polygonSideColor(() => "rgba(212,175,55,0.25)")
          .polygonStrokeColor(() => "#D4AF37")
          .polygonsTransitionDuration(reducedMotion ? 0 : 300)
          .polygonLabel((f: object) => {
            const div = document.createElement("div");
            div.textContent = (f as CountryFeature).properties.name; // textContent: no HTML injection
            div.style.cssText =
              "background:#101C30;color:#F5D77A;padding:4px 8px;border-radius:6px;border:1px solid #D4AF37;font:600 12px system-ui";
            return div;
          })
          .onPolygonHover((f: object | null) => {
            hoverRef.current = (f as CountryFeature) ?? null;
            setHoverName(f ? (f as CountryFeature).properties.name : null);
            el.style.cursor = f && (f as CountryFeature).properties.selectable ? "pointer" : "grab";
            globe.polygonCapColor(capColor);
          })
          .onPolygonClick((f: object) => {
            const feat = f as CountryFeature;
            setHoverName(feat.properties.name);
            if (feat.properties.selectable && feat.properties.iso_a2) onSelectRef.current(feat.properties.iso_a2);
          });

        const controls = globe.controls();
        controls.autoRotate = !reducedMotion;
        controls.autoRotateSpeed = 0.45;
        controls.enableZoom = true;
        controls.minDistance = 140;
        controls.maxDistance = 520;
        globe.pointOfView({ lat: 18, lng: -40, altitude: 2.3 }, 0);

        resizeObserver = new ResizeObserver(() => {
          if (!globeRef.current || !el) return;
          globeRef.current.width(el.clientWidth).height(el.clientHeight);
        });
        resizeObserver.observe(el);
        setReady(true);
      } catch (err) {
        if (disposed || (err as Error)?.name === "AbortError") return;
        const msg = String((err as Error)?.message ?? err);
        onFailureRef.current(/geojson|feature/i.test(msg) ? "geojson" : "runtime");
      }
    })();

    const onVisibility = () => {
      const g = globeRef.current;
      if (!g) return;
      if (document.hidden) g.pauseAnimation();
      else g.resumeAnimation();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      abort.abort();
      document.removeEventListener("visibilitychange", onVisibility);
      resizeObserver?.disconnect();
      const g = globeRef.current;
      globeRef.current = null;
      if (g) {
        try {
          g.pauseAnimation();
          g.renderer().dispose();
          g.renderer().forceContextLoss();
          g._destructor();
        } catch {
          /* best effort */
        }
      }
      el.replaceChildren();
    };
    // reducedMotion is read once at creation by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // React to selection changes (from either the globe or the list).
  useEffect(() => {
    selectedRef.current = selectedCode;
    const g = globeRef.current;
    if (!g) return;
    g.polygonCapColor(g.polygonCapColor()); // re-evaluate accessors
    g.polygonAltitude(g.polygonAltitude());
    const feat = featuresRef.current.find((f) => f.properties.iso_a2 === selectedCode);
    if (feat) {
      g.controls().autoRotate = false;
      g.pointOfView({ ...featureCentroid(feat), altitude: 1.9 }, reducedMotion ? 0 : 1200);
    }
  }, [selectedCode, ready, reducedMotion]);

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="img"
        aria-label="Interactive globe. Drag to rotate, scroll or pinch to zoom, click or tap a country to select it. The searchable list offers the same choices."
        data-testid="globe-canvas"
      />
      {!ready && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-muted">Loading globe…</div>
      )}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-navy/80 px-3 py-1 text-sm text-gold-light" aria-hidden="true">
        {hoverName ?? "Hover or tap a country"}
      </div>
    </div>
  );
}
