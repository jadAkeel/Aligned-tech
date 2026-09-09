"use client";

import { useState } from "react";
import {
  loginOwner,
  logoutOwner,
} from "@/lib/auth/client-auth";

interface OwnerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function OwnerAuthModal({ isOpen, onClose, onSuccess }: OwnerAuthModalProps) {
  const [email, setEmail] = useState("owner@kicksguide.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await loginOwner(email, password);
      setLoggedIn(true);
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutOwner().catch(() => {});
    setLoggedIn(false);
    onSuccess?.();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-auth-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-fade-in"
    >
      <div className="bg-[#FFFFFF] border border-[#CFC0AE] rounded-md max-w-md w-full p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-[#CFC0AE] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A44A2F]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#667052]">
                Boutique Security
              </span>
            </div>
            <h2 id="owner-auth-title" className="text-lg font-bold text-[#2B2722] mt-1">
              Store Owner Authentication
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-[#6F655B] hover:text-[#2B2722] text-xl font-bold p-1 rounded-lg hover:bg-[#E4D7C7] transition-colors"
          >
            ✕
          </button>
        </div>

        {loggedIn ? (
          <div className="space-y-4 py-2">
            <div className="p-4 rounded-md bg-[#5D704F]/10 border border-[#5D704F]/30 text-xs text-[#5D704F] flex items-center gap-3">
              <span className="text-base">✓</span>
              <div>
                <p className="font-bold">Authenticated as Boutique Owner</p>
                <p className="text-[#6F655B] mt-0.5">
                  You possess full CRUD and assistant configuration privileges.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2.5 rounded-md bg-[#FF453A]/20 hover:bg-[#FF453A]/30 text-[#FF453A] border border-[#FF453A]/40 text-xs font-bold transition-colors"
            >
              Log Out of Owner Session
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <p className="text-xs text-[#6F655B]">
              Restricted management actions (price updates, stock toggles, silhouette additions, visual approvals) require verified owner credentials.
            </p>

            {error && (
              <div className="p-3 rounded-md bg-[#FF453A]/10 border border-[#FF453A]/30 text-xs text-[#FF453A]">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6F655B] mb-1">
                Owner Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2.5 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-xs text-[#2B2722] focus:outline-none focus:border-[#A44A2F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6F655B] mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter owner password"
                className="w-full px-3 py-2.5 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-xs text-[#2B2722] focus:outline-none focus:border-[#A44A2F]"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-md bg-[#FAF8F3] hover:bg-[#E4D7C7] text-[#6F655B] hover:text-[#2B2722] border border-[#CFC0AE] text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 py-2.5 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-[#2B2722] text-xs font-bold transition-colors disabled:opacity-50"
              >
                {isLoading ? "Verifying..." : "Sign In as Owner"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
