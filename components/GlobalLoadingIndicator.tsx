"use client";

import { useEffect, useState, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function GlobalLoadingIndicator() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isNavigating, setIsNavigating] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Clear loading state whenever the route finishes changing
  useEffect(() => {
    setIsNavigating(false);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, [pathname, searchParams]);

  useEffect(() => {
    const startLoading = () => {
      setIsNavigating(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      // Safety fallback so indicator never stays stuck
      timeoutRef.current = setTimeout(() => {
        setIsNavigating(false);
      }, 12000);
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Ignore modified clicks (new tab / download)
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

      const anchor = target.closest("a");
      if (anchor) {
        const href = anchor.getAttribute("href");
        const targetAttr = anchor.getAttribute("target");
        const isDownload = anchor.hasAttribute("download");

        if (
          !href ||
          targetAttr === "_blank" ||
          isDownload ||
          href.startsWith("#") ||
          href.startsWith("mailto:") ||
          href.startsWith("tel:")
        ) {
          return;
        }

        // Check if same-origin internal navigation to a different URL
        try {
          const url = new URL(href, window.location.origin);
          if (url.origin === window.location.origin) {
            const currentFull = window.location.pathname + window.location.search;
            const nextFull = url.pathname + url.search;
            if (currentFull !== nextFull) {
              startLoading();
            }
          }
        } catch {
          // Ignore invalid URLs
        }
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!isNavigating) return null;

  return (
    <>
      {/* Top Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-[9999] h-1 bg-blue-100 overflow-hidden pointer-events-none">
        <div className="h-full w-1/2 bg-gradient-to-r from-blue-600 via-indigo-500 to-blue-600 animate-[pulse_1s_ease-in-out_infinite] rounded-r-full shadow-[0_0_10px_rgba(37,99,235,0.6)]" />
      </div>

      {/* Subtle Floating Loading Pill */}
      <div className="fixed inset-0 z-[9998] bg-slate-900/15 backdrop-blur-[1px] flex items-center justify-center pointer-events-auto">
        <div className="bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl rounded-2xl px-6 py-4 flex items-center gap-3 animate-in zoom-in-95 duration-150">
          <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
          <span className="text-sm font-bold text-slate-800">Loading...</span>
        </div>
      </div>
    </>
  );
}
