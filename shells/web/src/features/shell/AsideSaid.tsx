"use client";
/**
 * Says, by the kit's toast (PAT-74), what became of a change made on this device: refused and set
 * aside (Q-683 (a)), or waiting as the switch was turned off (ADR-0070). Its words and its hand
 * (`aside-said.ts`) are loaded only there: a browser never turned on loads and says nothing.
 */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isLeaving, localLevel } from "@lifeos/app/device/start";
import { useToast } from "@lifeos/kit";

export function AsideSaid() {
  const { say, toast } = useToast();
  const router = useRouter();
  useEffect(() => {
    if (!localLevel() && !isLeaving()) return;
    let end: (() => void) | null = () => {};
    import("./aside-said").then(
      (m) => end && (end = m.saying(say, () => router.refresh())),
      // no network and not kept: the next page load asks again
      () => {},
    );
    return () => {
      end?.();
      end = null;
    };
  }, [say, router]);
  return toast;
}
