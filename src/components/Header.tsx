"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/#catalog-preview", label: "Catalogue" },
  { href: "/#concierge", label: "Find my pair" },
];

export function Header() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("");

  useEffect(() => {
    if (pathname !== "/") return;
    const updateSection = () => {
      if (window.location.hash && window.scrollY < 1) {
        setActiveSection(`/${window.location.hash}`);
        return;
      }
      const marker = window.innerHeight * 0.35;
      const section = [...links].reverse().find(({ href }) => {
        const id = href.split("#")[1];
        const element = id ? document.getElementById(id) : null;
        return element && element.getBoundingClientRect().top <= marker;
      });
      setActiveSection(section?.href || "");
    };
    updateSection();
    window.addEventListener("scroll", updateSection, { passive: true });
    window.addEventListener("resize", updateSection);
    window.addEventListener("hashchange", updateSection);
    return () => {
      window.removeEventListener("scroll", updateSection);
      window.removeEventListener("resize", updateSection);
      window.removeEventListener("hashchange", updateSection);
    };
  }, [pathname]);

  const navigation = links.map(({ href, label }) => {
    const active = pathname === "/" ? activeSection === href : pathname === href;
    return (
      <Link key={href} href={href}
        onClick={() => setMobileMenuOpen(false)}
        aria-current={active ? (href.includes("#") ? "location" : "page") : undefined}
        className={`min-touch-target flex items-center px-3 py-2 text-sm border-b-2 transition-colors ${active ? "border-[#A44A2F] text-[#A44A2F]" : "border-transparent text-[#6F655B] hover:text-[#2B2722]"}`}
      >{label}</Link>
    );
  });

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F3] border-b border-[#CFC0AE]">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-50 focus:bg-white focus:p-3">Skip to main content</a>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-20 gap-4">
        <Link href="/" aria-label="KicksGuide home" className="text-2xl font-extrabold tracking-tight text-[#2B2722] shrink-0">
          KicksGuide
        </Link>
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-3">{navigation}</nav>
        <button type="button" aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden min-touch-target px-3 text-sm border border-[#CFC0AE]">
          {mobileMenuOpen ? "Close" : "Menu"}
        </button>
      </div>
      {mobileMenuOpen && <nav id="mobile-navigation" aria-label="Mobile navigation" className="md:hidden px-4 pb-4 border-t border-[#CFC0AE]">{navigation}</nav>}
    </header>
  );
}
