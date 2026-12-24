"use client";
/** «Esci»: Better Auth ends the session, then the sign-in page. */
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
        await authClient.signOut();
        window.location.assign("/sign-in");
      }}
    >
      Esci
    </Key>
  );
}
