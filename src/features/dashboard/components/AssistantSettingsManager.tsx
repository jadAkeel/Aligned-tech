"use client";

import { useState, useEffect } from "react";
import {
  INITIAL_ASSISTANT_SETTINGS,
  type AssistantSettings,
} from "../dashboard-data";
import { getAuthHeaders } from "@/lib/auth/client-auth";
import { OwnerAuthModal } from "@/components/OwnerAuthModal";

interface AssistantSettingsManagerProps {
  isOwner?: boolean;
  onRequestOwnerLogin?: () => void;
}

export function AssistantSettingsManager({
  isOwner = false,
  onRequestOwnerLogin,
}: AssistantSettingsManagerProps) {
  const [settings, setSettings] = useState<AssistantSettings>(
    INITIAL_ASSISTANT_SETTINGS
  );
  const [isSaved, setIsSaved] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    fetch("/api/settings", { headers: getAuthHeaders() })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.settings) {
          setSettings(data.settings);
        }
      })
      .catch(() => {});
  }, [isOwner]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isOwner || settings.isPromptRedacted) {
      setErrorMessage("Owner authentication required to view and modify assistant settings.");
      if (onRequestOwnerLogin) {
        onRequestOwnerLogin();
      } else {
        setIsAuthModalOpen(true);
      }
      return;
    }

    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          modelName: settings.modelName,
          systemPrompt: settings.systemPrompt,
          greeting: settings.greeting,
          storeInformation: settings.storeInformation,
          temperature: settings.temperature,
          maxOutputTokens: settings.maxOutputTokens,
          personalityTraits: settings.personalityTraits,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        setErrorMessage("Owner authentication required to modify assistant settings.");
        if (onRequestOwnerLogin) {
          onRequestOwnerLogin();
        } else {
          setIsAuthModalOpen(true);
        }
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || "Failed to save assistant settings.");
        return;
      }

      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3500);
    } catch {
      setErrorMessage("Network error connecting to settings service.");
    }
  };

  if (!isOwner) {
    return (
      <div className="border border-[#CFC0AE] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#CFC0AE] bg-[#FAF8F3] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#667052]">Read-only reviewer view</p>
            <h2 className="mt-1 text-lg font-bold text-[#2B2722]">Assistant settings</h2>
            <p className="mt-1 text-xs text-[#6F655B]">The owner can change customer-facing tone and boutique information without a developer.</p>
          </div>
          <button
            type="button"
            onClick={onRequestOwnerLogin || (() => setIsAuthModalOpen(true))}
            className="self-start rounded-md bg-[#A44A2F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#853722] sm:self-auto"
          >
            Sign In as Owner
          </button>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-3">
          <ReviewerSetting label="Active model" value={settings.modelName} />
          <ReviewerSetting label="Conversation style" value="Natural Lebanese Arabizi" />
          <ReviewerSetting label="Grounding policy" value="Strict catalogue validation" />
        </div>
        <p className="border-t border-[#CFC0AE] px-5 py-4 text-xs leading-5 text-[#6F655B]">
          The private persona instructions, editable greeting, and verified store details are available only after owner authentication.
        </p>

        <OwnerAuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      </div>
    );
  }

  return (
    <div className="bg-[#FFFFFF] rounded-md border border-[#CFC0AE] overflow-hidden">
      <div className="p-5 border-b border-[#CFC0AE] bg-[#FAF8F3] flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-[#2B2722]">
            Assistant Configuration &amp; Behavior (R-019)
          </h3>
          <p className="text-xs text-[#6F655B] mt-0.5">
            {isOwner
              ? "Owner-configurable parameters governing persona, model selection, temperature, and grounding strictness."
              : "Read-only view of active assistant parameters for public reviewer evaluation."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {errorMessage && (
            <span className="text-xs px-3 py-1 rounded bg-[#FF453A]/20 text-[#FF453A] border border-[#FF453A]/30 font-semibold animate-fade-in">
              {errorMessage}
            </span>
          )}
          {isSaved && (
            <span className="text-xs px-3 py-1 rounded bg-[#5D704F]/20 text-[#5D704F] border border-[#5D704F]/30 font-semibold animate-fade-in">
              ✓ Settings Saved Successfully
            </span>
          )}
        </div>
      </div>

      {!isOwner && (
        <div className="p-3.5 mx-6 mt-4 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#5D704F]" />
            <span className="text-[#6F655B]">
              <strong className="text-[#2B2722]">Public Reviewer — Read Only:</strong> Assistant settings are locked for review. Sign in as Boutique Owner to modify tone, greeting, temperature, and verified boutique information.
            </span>
          </div>
          <button
            type="button"
            onClick={onRequestOwnerLogin || (() => setIsAuthModalOpen(true))}
            className="px-3 py-1.5 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white font-semibold whitespace-nowrap transition-colors self-start sm:self-auto"
          >
            Sign In as Owner
          </button>
        </div>
      )}

      <form onSubmit={handleSave} className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#2B2722] mb-1.5">
              Runtime LLM Model
            </label>
            <select
              value={settings.modelName}
              disabled={true}
              aria-label="Runtime LLM Model"
              className="w-full px-3 py-2 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-xs sm:text-sm text-[#2B2722] opacity-85 cursor-not-allowed"
            >
              <option value={settings.modelName}>{settings.modelName} (Active)</option>
            </select>
            <span className="text-[11px] text-[#8A7B6A] mt-1 block">
              Gemini is the only runtime provider. Deployment-controlled model ensures safety boundary is immutable.
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#2B2722] mb-1.5">
              Lebanese Arabizi Tone &amp; Formality
            </label>
            <select
              value={settings.personalityTraits.dialectFormality}
              disabled={!isOwner}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  personalityTraits: {
                    ...prev.personalityTraits,
                    dialectFormality: e.target.value as AssistantSettings["personalityTraits"]["dialectFormality"],
                  },
                }))
              }
              className="w-full px-3 py-2 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-xs sm:text-sm text-[#2B2722] focus:outline-none focus:border-[#A44A2F] disabled:opacity-65 disabled:cursor-not-allowed"
            >
              <option value="casual_beirut">Casual Beirut Boutique (&quot;Ahla fik&quot;, &quot;ktir mnasib&quot;)</option>
              <option value="standard_lebanese">Standard Lebanese Arabizi</option>
              <option value="formal">Polite Business Tone</option>
            </select>
            <span className="text-[11px] text-[#8A7B6A] mt-1 block">
              Controls dialect lexicon and greeting styles.
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#2B2722]">
                Sampling Temperature
              </label>
              <span className="text-xs font-mono text-[#667052]">
                {settings.temperature.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.05"
              value={settings.temperature}
              disabled={!isOwner}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  temperature: parseFloat(e.target.value),
                }))
              }
              className="w-full accent-[#A44A2F] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <span className="text-[11px] text-[#8A7B6A] mt-1 block">
              Lower temperatures (0.15 - 0.25) maximize factual consistency.
            </span>
          </div>

          <div className="rounded-md border border-[#CFC0AE] bg-[#FAF8F3] p-3 text-sm text-[#2B2722]">
            <span className="block text-xs font-bold uppercase tracking-wider mb-1">Grounding policy</span>
            Strict and always enforced. Unsafe or unsupported critical claims are blocked before display.
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#2B2722] mb-1.5">
            Customer greeting
          </label>
          <input
            value={settings.greeting}
            maxLength={300}
            disabled={!isOwner}
            onChange={(event) => setSettings((prev) => ({ ...prev, greeting: event.target.value }))}
            className="w-full p-3 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-sm text-[#2B2722] focus:outline-none focus:border-[#A44A2F] disabled:opacity-65 disabled:cursor-not-allowed"
          />
        </div>

        <fieldset className="space-y-3">
          <legend className="text-xs font-bold uppercase tracking-wider text-[#2B2722]">Verified store information</legend>
          <p className="text-[11px] text-[#8A7B6A]">Leave a field blank when the boutique has not supplied an answer. The assistant will say it does not know.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {([
              ["delivery", "Delivery"],
              ["returns", "Returns & exchanges"],
              ["openingHours", "Opening hours"],
              ["promotions", "Promotions"],
            ] as const).map(([field, label]) => (
              <label key={field} className="text-xs text-[#6F655B]">
                <span className="block font-semibold text-[#2B2722] mb-1">{label}</span>
                <textarea
                  rows={2}
                  maxLength={500}
                  disabled={!isOwner}
                  value={settings.storeInformation[field]}
                  onChange={(event) => setSettings((prev) => ({
                    ...prev,
                    storeInformation: { ...prev.storeInformation, [field]: event.target.value },
                  }))}
                  className="w-full p-2.5 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-sm text-[#2B2722] focus:outline-none focus:border-[#A44A2F] disabled:opacity-65 disabled:cursor-not-allowed"
                />
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#2B2722]">
              Persona &amp; response style
            </label>
            {settings.isPromptRedacted && (
              <span className="text-[11px] text-[#667052] font-semibold flex items-center gap-1">
                🔒 Protected Prompt
              </span>
            )}
          </div>

          {settings.isPromptRedacted && (
            <div className="mb-3 p-3 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <span className="text-[#6F655B]">
                Prompt instructions are protected for public reviewers. Sign in as Boutique Owner to view full text and edit configuration.
              </span>
              <button
                type="button"
                onClick={onRequestOwnerLogin || (() => setIsAuthModalOpen(true))}
                className="px-3 py-1 rounded-lg bg-[#A44A2F] hover:bg-[#853722] text-white font-medium whitespace-nowrap transition-colors self-start sm:self-auto"
              >
                Sign In as Owner
              </button>
            </div>
          )}

          <textarea
            rows={5}
            disabled={!isOwner || Boolean(settings.isPromptRedacted)}
            value={settings.systemPrompt}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, systemPrompt: e.target.value }))
            }
            className="w-full p-3 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-xs sm:text-sm text-[#2B2722] font-mono focus:outline-none focus:border-[#A44A2F] disabled:opacity-60 disabled:cursor-not-allowed"
          />
          <span className="text-[11px] text-[#8A7B6A] mt-1 block">
            This controls tone only. Catalogue grounding, prompt protection, and safety rules remain immutable.
          </span>
        </div>

        <div className="flex justify-end pt-4 border-t border-[#CFC0AE]">
          {isOwner ? (
            <button
              type="submit"
              disabled={Boolean(settings.isPromptRedacted)}
              className="px-6 py-2.5 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white text-xs sm:text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#A44A2F] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Save Configuration Changes
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequestOwnerLogin || (() => setIsAuthModalOpen(true))}
              className="px-6 py-2.5 rounded-md bg-[#FAF8F3] text-[#6F655B] hover:text-[#2B2722] border border-[#CFC0AE] text-xs sm:text-sm font-semibold transition-colors"
            >
              🔒 Sign In as Owner to Edit Settings
            </button>
          )}
        </div>
      </form>

      <OwnerAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
}

function ReviewerSetting({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[#E8DFC8] bg-[#FAF7F2] p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A7B6A]">{label}</p>
      <p className="mt-2 text-sm font-semibold text-[#2B2722]">{value}</p>
    </div>
  );
}
