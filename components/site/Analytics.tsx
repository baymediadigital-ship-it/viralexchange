"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ignoreThisBrowser, track } from "@/lib/analytics/client";

/** Counts a page view on every navigation. See lib/analytics/client.ts. */
export function Analytics() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith("/admin")) return ignoreThisBrowser();
    track("pageview", pathname);
  }, [pathname]);
  return null;
}
