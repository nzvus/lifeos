/**
 * The page shell of every signed-in page (PAT-01): the page, ⊕'s sheet when opened over it
 * (`@capture`), then the one NavBar and ⊕.
 * Pages never mount them; which addresses show them is `features/shell/nav.ts`.
 */
import { Suspense, type ReactNode } from "react";
import { SidewaysWheel } from "@lifeos/kit";
import { AppNav } from "@/features/shell/AppNav";

export default function AppLayout({
  children,
  capture,
}: {
  children: ReactNode;
  /** ⊕ opened from a page: `/aggiungi` intercepted over it (`@capture`, PAT-60). */
  capture: ReactNode;
}) {
  return (
    <div className="k-shell">
      {children}
      {capture}
      {/* with a mouse, the wheel moves the sideways row it starts on (W-15) */}
      <SidewaysWheel />
      <Suspense fallback={null}>
        <AppNav />
      </Suspense>
    </div>
  );
}
