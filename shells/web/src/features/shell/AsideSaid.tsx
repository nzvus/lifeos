"use client";
/**
 * Says, once, that a change made on this device was refused and set aside (Q-683 (a), DT-66): the
 * kit's toast (PAT-74), when it happens or, with no page on screen then, at the next one. At both
 * levels of the switch; with it off no worker speaks, so nothing is said.
 */
import { useEffect } from "react";
import { asideToSay, heard } from "@lifeos/app/device/start";
import { useToast } from "@lifeos/kit";
import { common } from "@/i18n/common";

export function AsideSaid() {
  const { say, toast } = useToast();
  useEffect(() => {
    const look = () => {
      const n = asideToSay();
      if (n) say(common.net.aside(n));
    };
    look();
    const stop = heard(look);
    document.addEventListener("visibilitychange", look);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", look);
    };
  }, [say]);
  return toast;
}
