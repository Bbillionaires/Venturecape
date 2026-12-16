"use client";

import { useId, useMemo, useRef, useState, useEffect, type KeyboardEvent } from "react";
import { searchCountries, flagEmoji, getCountry } from "@/lib/countries";

/**
 * Keyboard-accessible, searchable country list. Independent of WebGL and of the
 * GeoJSON file: it uses the bundled ISO list, including small countries and
 * territories.
 */
export function CountrySelector({
  selectedCode,
  onSelect,
  autoFocus = false,
  label = "Search for your business's country",
}: {
  selectedCode: string | null;
  onSelect: (code: string) => void;
  autoFocus?: boolean;
  label?: string;
}) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchCountries(query), [query]);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (code: string) => `${id}-opt-${code}`;

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const activeCode = results[active]?.code;
  useEffect(() => {
    if (!activeCode) return;
    const el = document.getElementById(optionId(activeCode));
    el?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCode]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Home" && e.ctrlKey) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && e.ctrlKey) {
      e.preventDefault();
      setActive(results.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[active]) onSelect(results[active].code);
    }
  };

  const selected = getCountry(selectedCode);

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <label htmlFor={`${id}-input`} className="field-label">
        {label}
      </label>
      <input
        ref={inputRef}
        id={`${id}-input`}
        type="search"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeCode ? optionId(activeCode) : undefined}
        autoComplete="off"
        className="field-input"
        placeholder="Type a country or territory…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        data-testid="country-search"
      />
      <p className="sr-only" aria-live="polite">
        {results.length} {results.length === 1 ? "result" : "results"}. Use up and down arrows, then Enter to select.
      </p>
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label="Countries and territories"
        className="max-h-56 min-h-24 overflow-y-auto rounded-lg border border-white/10 bg-black/40 p-1 sm:max-h-72"
      >
        {results.length === 0 && <li className="p-3 text-sm text-muted">No matching country or territory.</li>}
        {results.map((c, i) => {
          const isSelected = c.code === selectedCode;
          const isActive = i === active;
          return (
            <li
              key={c.code}
              id={optionId(c.code)}
              role="option"
              aria-selected={isSelected}
              className={`flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm ${
                isActive ? "bg-gold/20 text-white" : "text-ink"
              } ${isSelected ? "ring-1 ring-gold" : ""}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => {
                setActive(i);
                onSelect(c.code);
              }}
            >
              <span aria-hidden="true">{flagEmoji(c.code)}</span>
              <span className="flex-1">{c.name}</span>
              {c.territory && <span className="text-xs text-muted">territory</span>}
              {isSelected && <span className="text-xs text-gold-light">selected</span>}
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted" aria-live="polite" data-testid="country-selected">
        {selected ? (
          <>
            Selected: <strong className="text-white">{selected.name}</strong>
          </>
        ) : (
          "No country selected yet."
        )}
      </p>
    </div>
  );
}
