"use client";

const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) listener();
}

export function subscribeOwnerSession(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export async function loginOwner(email: string, password: string): Promise<void> {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ email, password }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.error || "Authentication failed.");
  }
  notifyListeners();
}

export async function logoutOwner(): Promise<void> {
  const response = await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "same-origin",
  });
  if (!response.ok) throw new Error("Could not end the owner session.");
  notifyListeners();
}

export function getAuthHeaders(): Record<string, string> {
  return { "Content-Type": "application/json" };
}
