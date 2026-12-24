"use client";
/** «Esci»: the device's diary shut (W-237), Better Auth ends the session, then the sign-in page. */
import { shut } from "@lifeos/app/device/start";
import { Key } from "@lifeos/kit";
import { useState } from "react";
import { authClient } from "./auth-client";

export function SignOut() {
  const [busy, setBusy] = useState(false);
  return (
    <Key
      busy={busy}
      onPress={async () => {
        setBusy(true);
        shut();
        await authClient.signOut();
        // a sync of another tab, taken just before the session ended, may have opened it
        shut();
        window.location.assign("/sign-in");
      }}
    >
      Esci
    </Key>
  );
}
