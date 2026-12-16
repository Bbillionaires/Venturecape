"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { Emblem } from "@/components/site/Emblem";
import { CountrySelector } from "@/components/country/CountrySelector";
import { getCountry } from "@/lib/countries";
import { readStoredCountry } from "@/lib/country-storage";
import { useFocusTrap } from "./useFocusTrap";
import type { GlobeFailure } from "./GlobeView";
import type { EntranceMode } from "@/components/country/CountryProvider";

const GlobeView = dynamic(() => import("./GlobeView"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Loading globe…</div>,
});

export type EntranceState = "loading" | "intro" | "globe" | "website";

const VIDEO_TIMEOUT_MS = 15_000; // hard cap on the intro
const VIDEO_START_TIMEOUT_MS = 5_000; // slow device / stalled network
const STARFIELD_INTRO_MS = 6_500;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/**
 * Full-screen entrance: intro (video, or branded starfield fallback) → globe →
 * explicit country confirmation → website. Skipping the animation never skips
 * the country confirmation.
 */
export default function CinematicEntrance({
  mode,
  hasIntroVideo,
  currentCode,
  onConfirm,
  onClose,
}: {
  mode: EntranceMode;
  hasIntroVideo: boolean;
  currentCode: string | null;
  onConfirm: (code: string) => void;
  /** Only provided when the visitor already has a confirmed country (change-country flow). */
  onClose?: () => void;
}) {
  const [state, setState] = useState<EntranceState>("loading");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [pending, setPending] = useState<string | null>(currentCode);
  const [globeFailure, setGlobeFailure] = useState<GlobeFailure | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Decide the first state on mount.
  useEffect(() => {
    const rm = prefersReducedMotion();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a browser media query on mount (unavailable during SSR)
    setReducedMotion(rm);
    if (mode === "auto") {
      const stored = readStoredCountry();
      if (stored && getCountry(stored.code)) {
        setState("website");
        return;
      }
      setState(rm ? "globe" : "intro");
    } else if (mode === "intro") {
      setState(rm ? "globe" : "intro");
    } else {
      setState("globe");
    }
  }, [mode]);

  // "website" means we're done; tell the parent (auto mode with valid storage).
  useEffect(() => {
    if (state === "website" && onClose) onClose();
  }, [state, onClose]);

  useFocusTrap(dialogRef, state === "intro" || state === "globe");

  const toGlobe = useCallback(() => setState((s) => (s === "intro" ? "globe" : s)), []);

  // Escape: during intro it skips the animation; on the globe it only closes
  // when a country is already confirmed (change-country flow).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (state === "intro") toGlobe();
      else if (state === "globe" && onClose) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [state, toGlobe, onClose]);

  if (state === "loading" || state === "website") return null;

  const pendingCountry = getCountry(pending);

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vc-entrance-title"
      aria-describedby="vc-entrance-desc"
      tabIndex={-1}
      className="fixed inset-0 z-[100] overflow-y-auto overflow-x-hidden bg-space text-ink"
      data-testid="entrance"
      data-state={state}
    >
      {state === "intro" ? (
        <Intro hasVideo={hasIntroVideo} onDone={toGlobe} />
      ) : (
        <div className="relative min-h-full">
          <div className="starfield" aria-hidden="true" />
          <div className="relative mx-auto grid min-h-full max-w-7xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-center lg:py-10">
            <header className="lg:col-span-2 fade-in text-center">
              <div className="mx-auto flex items-center justify-center gap-3">
                <Emblem className="h-10 w-10" />
                <p className="font-display text-xl tracking-wide text-gold-light">VentureCape</p>
              </div>
              <h2 id="vc-entrance-title" className="mt-3 font-display text-3xl sm:text-5xl">
                <span className="text-gold-gradient">Opportunity Has No Borders</span>
              </h2>
              <p className="mt-1 text-lg text-ink/90">Every Venture Needs a Cape</p>
              <p id="vc-entrance-desc" className="mx-auto mt-3 max-w-2xl text-base text-muted">
                Select the country where your business is located to begin your journey.
              </p>
            </header>

            <section
              aria-label="Globe"
              className="relative h-[42vh] min-h-[260px] min-w-0 overflow-hidden rounded-2xl gold-border bg-black/30 sm:h-[52vh] lg:h-[62vh]"
            >
              {globeFailure ? (
                <div className="grid h-full place-items-center p-6 text-center" data-testid="globe-fallback">
                  <div>
                    <Emblem className="mx-auto h-20 w-20 opacity-80" />
                    <p className="mt-4 text-sm text-muted">
                      {globeFailure === "webgl"
                        ? "Your device or browser does not support the 3D globe."
                        : "The interactive map could not be loaded."}{" "}
                      Please use the searchable list to choose your country.
                    </p>
                  </div>
                </div>
              ) : (
                <GlobeView
                  selectedCode={pending}
                  onSelect={setPending}
                  onFailure={setGlobeFailure}
                  reducedMotion={reducedMotion}
                />
              )}
            </section>

            <section aria-label="Choose your country" className="card flex min-w-0 flex-col gap-4 p-4 sm:p-5">
              <CountrySelector selectedCode={pending} onSelect={setPending} autoFocus />
              <p className="text-xs text-muted">
                Your choice tailors language, currency display and which legal review applies. It is stored only on this
                device, is never inferred from your IP address, and does not determine governing law — registration,
                operating and transaction jurisdictions are collected separately when you apply.
              </p>
              <button
                type="button"
                className="btn-gold w-full"
                disabled={!pendingCountry}
                onClick={() => pendingCountry && onConfirm(pendingCountry.code)}
                data-testid="confirm-country"
              >
                {pendingCountry ? `Confirm ${pendingCountry.name} and continue` : "Select a country to continue"}
              </button>
              {onClose && (
                <button type="button" className="text-sm text-muted underline" onClick={onClose}>
                  Keep my current country
                </button>
              )}
            </section>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

function Intro({ hasVideo, onDone }: { hasVideo: boolean; onDone: () => void }) {
  const [useVideo, setUseVideo] = useState(hasVideo);
  const videoRef = useRef<HTMLVideoElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    skipRef.current?.focus();
  }, []);

  // Video path: autoplay, with fallbacks for autoplay refusal, errors, stalls and a hard cap.
  useEffect(() => {
    if (!useVideo) return;
    const v = videoRef.current;
    if (!v) return;
    let started = false;
    const onPlaying = () => {
      started = true;
    };
    v.addEventListener("playing", onPlaying);
    const startTimer = window.setTimeout(() => {
      if (!started) setUseVideo(false); // slow device / stalled: fall back to the starfield
    }, VIDEO_START_TIMEOUT_MS);
    const capTimer = window.setTimeout(onDone, VIDEO_TIMEOUT_MS);
    v.play()?.catch(() => setUseVideo(false)); // autoplay refused
    return () => {
      v.removeEventListener("playing", onPlaying);
      window.clearTimeout(startTimer);
      window.clearTimeout(capTimer);
    };
  }, [useVideo, onDone]);

  // Starfield path: fixed-length branded sequence, then globe.
  useEffect(() => {
    if (useVideo) return;
    const t = window.setTimeout(onDone, STARFIELD_INTRO_MS);
    return () => window.clearTimeout(t);
  }, [useVideo, onDone]);

  const src =
    typeof document !== "undefined" && document.createElement("video").canPlayType("video/webm; codecs=vp9")
      ? "/media/venturecape-intro.webm"
      : "/media/venturecape-intro.mp4";

  return (
    <div className="relative h-full min-h-screen w-full overflow-hidden" data-testid="intro">
      <h2 id="vc-entrance-title" className="sr-only">
        VentureCape introduction
      </h2>
      <p id="vc-entrance-desc" className="sr-only">
        A short cinematic introduction. Press Skip animation to go straight to country selection.
      </p>
      {useVideo ? (
        <video
          ref={videoRef}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          src={src}
          poster="/media/intro-poster.webp"
          muted
          playsInline
          autoPlay
          preload="auto"
          onEnded={onDone}
          onError={() => setUseVideo(false)}
          aria-hidden="true"
          data-testid="intro-video"
        />
      ) : (
        <div className="pointer-events-none absolute inset-0" data-testid="intro-starfield" aria-hidden="true">
          <div className="starfield" />
          <div className="absolute inset-0 grid place-items-center">
            <div className="emblem-rise flex flex-col items-center">
              <Emblem className="h-28 w-28 drop-shadow-[0_0_30px_rgba(212,175,55,0.6)]" />
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-[18%] text-center">
            <p className="fade-in font-display text-3xl text-gold-gradient sm:text-5xl" style={{ animationDelay: "1.5s" }}>
              Every Venture Needs a Cape
            </p>
            <p className="fade-in mt-3 text-lg text-ink/80" style={{ animationDelay: "3s" }}>
              Opportunity Has No Borders
            </p>
          </div>
        </div>
      )}
      <div className="absolute right-4 top-4 z-20" style={{ top: "max(1rem, env(safe-area-inset-top))" }}>
        <button ref={skipRef} type="button" onClick={onDone} className="btn-outline bg-space/60 backdrop-blur" data-testid="skip-intro">
          Skip animation
        </button>
      </div>
    </div>
  );
}
