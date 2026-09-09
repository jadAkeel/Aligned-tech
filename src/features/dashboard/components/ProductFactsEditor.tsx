"use client";

import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/domain/product";
import { useGroups } from "@/lib/domain/product";
import { getAuthHeaders } from "@/lib/auth/client-auth";

const textFields = ["name", "sku", "slug", "description", "primaryColor", "upperMaterial", "outsoleMaterial", "closureType"] as const;
const listFields = ["secondaryColors", "bestFor", "notRecommendedFor", "visualStyleTags"] as const;
const levelOptions = ["unknown", "low", "medium", "high"];
const selects = {
  useGroup: useGroups,
  genderFit: ["unisex", "men", "women"],
  ankleProfile: ["unknown", "low", "mid", "high"],
  toeShape: ["unknown", "round", "almond", "wide"],
  cushioningLevel: levelOptions, supportLevel: levelOptions,
  flexibilityLevel: levelOptions, gripLevel: levelOptions,
} as const;
const label = (key: string) => key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`).replace(/^./, (letter) => letter.toUpperCase());
const inputClass = "w-full rounded-lg border border-[#CFC0AE] bg-[#FAF8F3] p-2 text-[#2B2722] focus-visible:outline-2 focus-visible:outline-[#A44A2F] disabled:opacity-65 disabled:cursor-not-allowed";

export function ProductFactsEditor({
  product,
  onClose,
  onSaved,
  readOnly = false,
  onRequestOwnerLogin,
}: {
  product: Product;
  onClose: () => void;
  onSaved: () => Promise<void>;
  readOnly?: boolean;
  onRequestOwnerLogin?: () => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);

  return (
    <dialog ref={dialog} onCancel={onClose} aria-labelledby="facts-title" className="m-auto max-h-[90dvh] w-[min(95vw,48rem)] overflow-y-auto rounded-md border border-[#CFC0AE] bg-[#FFFFFF] p-5 text-[#2B2722] backdrop:bg-black/80">
      <div className="flex items-center justify-between border-b border-[#CFC0AE] pb-3 mb-3">
        <div>
          <h3 id="facts-title" className="text-lg font-bold">
            {readOnly ? `Catalogue Facts: ${product.name}` : `Edit ${product.name}`}
          </h3>
          <p className="text-xs text-[#6F655B] mt-0.5">
            {readOnly
              ? "Verified catalogue attributes used for deterministic grounding. Owner access is required to edit them."
              : "Enter verified catalogue facts. Leave unknown measurements blank and select unknown where appropriate."}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="text-[#6F655B] hover:text-[#2B2722] text-xl font-bold p-1 rounded-lg hover:bg-[#E4D7C7] transition-colors"
        >
          ✕
        </button>
      </div>

      {readOnly && onRequestOwnerLogin && (
        <div className="mb-4 p-3 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] flex items-center justify-between text-xs">
          <span className="text-[#6F655B]">
            Editing catalogue facts requires verified Boutique Owner credentials.
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestOwnerLogin();
            }}
            className="px-3 py-1 rounded-md bg-[#A44A2F] text-white font-semibold hover:bg-[#853722] transition-colors shrink-0"
          >
            Sign In as Owner
          </button>
        </div>
      )}

      <form onSubmit={async (event) => {
        event.preventDefault();
        if (readOnly) return;
        setSaving(true); setError("");
        const values = new FormData(event.currentTarget);
        const payload: Record<string, unknown> = {};
        for (const key of textFields) payload[key] = String(values.get(key) || "");
        for (const key of listFields) payload[key] = String(values.get(key) || "").split(",").map((v) => v.trim()).filter(Boolean);
        for (const key of Object.keys(selects)) payload[key] = values.get(key);
        payload.priceAmount = Number(values.get("priceAmount"));
        payload.weightGrams = values.get("weightGrams") ? Number(values.get("weightGrams")) : null;
        for (const key of ["breathable", "waterResistant"]) payload[key] = values.get(key) === "unknown" ? null : values.get(key) === "true";
        try {
          const response = await fetch(`/api/catalog/products/${product.id}`, { method: "PATCH", headers: getAuthHeaders(), body: JSON.stringify(payload) });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not save details");
          await onSaved();
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save details"); }
        finally { setSaving(false); }
      }}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {textFields.map((key) => (
            <label key={key} className="text-sm">
              {label(key)}
              <input
                className={inputClass}
                name={key}
                defaultValue={product[key]}
                required={!readOnly && key !== "description"}
                disabled={readOnly || saving}
                maxLength={key === "description" ? 1200 : 160}
              />
            </label>
          ))}
          {(["priceAmount", "weightGrams"] as const).map((key) => (
            <label key={key} className="text-sm">
              {key === "priceAmount" ? "Price (USD)" : "Weight (grams; blank if unknown)"}
              <input
                className={inputClass}
                name={key}
                type="number"
                min="0.01"
                step="0.01"
                required={!readOnly && key === "priceAmount"}
                disabled={readOnly || saving}
                defaultValue={product[key] ?? ""}
              />
            </label>
          ))}
          {Object.entries(selects).map(([key, options]) => (
            <label key={key} className="text-sm">
              {label(key)}
              <select
                className={inputClass}
                name={key}
                defaultValue={String(product[key as keyof Product])}
                disabled={readOnly || saving}
              >
                {options.map((option) => (
                  <option key={option} value={option}>{option.replace(/_/g, " ")}</option>
                ))}
              </select>
            </label>
          ))}
          {(["breathable", "waterResistant"] as const).map((key) => (
            <label key={key} className="text-sm">
              {label(key)}
              <select
                className={inputClass}
                name={key}
                defaultValue={product[key] === null ? "unknown" : String(product[key])}
                disabled={readOnly || saving}
              >
                <option value="unknown">Unknown</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </label>
          ))}
          {listFields.map((key) => (
            <label key={key} className="text-sm">
              {label(key)} (comma separated)
              <input
                className={inputClass}
                name={key}
                defaultValue={product[key].join(", ")}
                disabled={readOnly || saving}
              />
            </label>
          ))}
        </div>
        {error && <p role="alert" className="my-3 text-[#FFB38A]">{error}</p>}
        <div className="mt-5 flex justify-end gap-3 border-t border-[#CFC0AE] pt-4">
          <button type="button" onClick={onClose} className="rounded-md border border-[#CFC0AE] px-4 py-2 text-xs font-semibold hover:bg-[#FAF8F3]">
            {readOnly ? "Close" : "Cancel"}
          </button>
          {!readOnly && (
            <button type="submit" disabled={saving} className="rounded-md bg-[#A44A2F] text-white px-4 py-2 text-xs font-semibold hover:bg-[#853722] disabled:opacity-50">
              {saving ? "Saving…" : "Save details"}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
