export function isSupportedImageUrl(value: string, license?: "pexels" | "unsplash"): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    const pexels = url.hostname === "images.pexels.com" && /^\/photos\/\d+\/[^/]+\.(?:jpeg|jpg|png|webp)$/i.test(url.pathname);
    const unsplash = url.hostname === "images.unsplash.com" && /^\/photo-[\w-]+$/.test(url.pathname);
    return license === "pexels" ? pexels : license === "unsplash" ? unsplash : pexels || unsplash;
  } catch { return false; }
}

export function isSupportedSourcePage(value: string, license: "pexels" | "unsplash"): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    return license === "pexels"
      ? ["www.pexels.com", "pexels.com"].includes(url.hostname) && /^\/photo\/[\w-]+\/?$/.test(url.pathname)
      : ["www.unsplash.com", "unsplash.com"].includes(url.hostname) && /^\/photos\/[\w-]+\/?$/.test(url.pathname);
  } catch { return false; }
}

