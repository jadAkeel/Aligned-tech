"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import {
  loginOwner,
} from "@/lib/auth/client-auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await loginOwner(email, password);
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#2B2722]">
      <Header />

      <main className="flex-1 max-w-md w-full mx-auto px-4 py-16 flex flex-col justify-center">
        <div className="bg-[#FFFFFF] border border-[#CFC0AE] rounded-md p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#A44A2F]/15 border border-[#A44A2F]/30 text-xs font-semibold text-[#A44A2F]">
              Boutique Operations Access
            </div>
            <h1 className="text-2xl font-black tracking-tight text-[#2B2722]">
              Owner Portal Sign In
            </h1>
            <p className="text-xs text-[#6F655B]">
              This is a private owner area. Sign in to manage catalogue stock, pricing, conversations, and assistant settings.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="p-3 rounded-md bg-[#FF453A]/10 border border-[#FF453A]/30 text-xs text-[#FF453A]">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6F655B] mb-1.5">
                  Owner Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="username"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-xs sm:text-sm text-[#2B2722] focus:outline-none focus:border-[#A44A2F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6F655B] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter owner password"
                  required
                  autoComplete="current-password"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF8F3] border border-[#CFC0AE] text-xs sm:text-sm text-[#2B2722] focus:outline-none focus:border-[#A44A2F]"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-md bg-[#A44A2F] hover:bg-[#853722] text-white text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 mt-2"
              >
                {isLoading ? "Authenticating..." : "Sign In to Operations"}
              </button>

              <div className="text-center pt-2">
                <Link
                  href="/"
                  className="text-xs text-[#6F655B] hover:text-[#2B2722] transition-colors"
                >
                  ← Return to Store
                </Link>
              </div>
          </form>
        </div>
      </main>

      <Footer />
    </div>
  );
}
