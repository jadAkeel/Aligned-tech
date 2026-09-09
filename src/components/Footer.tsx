import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[#CFC0AE] bg-[#FAF8F3] py-8 text-sm text-[#6F655B]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div>
          <Link href="/" className="text-lg font-extrabold text-[#2B2722]">KicksGuide</Link>
          <p className="mt-1">Find a pair for your everyday.</p>
        </div>
        <p className="text-xs">© {new Date().getFullYear()} KicksGuide</p>
      </div>
    </footer>
  );
}
