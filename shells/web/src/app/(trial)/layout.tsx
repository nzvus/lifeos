/**
 * The shell of a page on trial (W-233; deleted with it): the one NavBar, as `(app)/layout.tsx`
 * (PAT-01), and nothing that talks to the server on its own — no timer of the waits (DT-64), no
 * device's copy (DT-60): the page on trial promises that it sends nothing.
 */
import { Suspense, type ReactNode } from "react";
import { RollText } from "@lifeos/kit";
import { AppNav } from "@/features/shell/AppNav";

export default function TrialLayout({ children }: { children: ReactNode }) {
  return (
    <div className="k-shell">
      {children}
      <RollText />
      <Suspense fallback={null}>
        <AppNav />
      </Suspense>
    </div>
  );
}
