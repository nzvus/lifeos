"use client";
/**
 * «Esci»: the device's diary shut (W-237), Better Auth ends the session, then the sign-in page.
 * Called at its address, as its browser client does: that client weighs 12 KB packed, for one call.
 */
import { shut } from "@lifeos/app/device/start";
import { Key } from "@lifeos/kit";
import { useState } from "react";

export function SignOut() {
  const [busy, setBusy] = useState(false);
  return (
    <Key
      busy={busy}
      onPress={async () => {
        setBusy(true);
        shut();
        await fetch("/api/auth/sign-out", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        // a sync of another tab, taken just before the session ended, may have opened it
        shut();
        window.location.assign("/sign-in");
      }}
    >
      Esci
    </Key>
  );
}
