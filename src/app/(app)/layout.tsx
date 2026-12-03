/**
 * The page shell of every signed-in page (PAT-01): the page, then the one NavBar and ⊕.
 * Pages never mount them; which addresses show them is `features/shell/nav.ts`.
 */
import { Suspense, type ReactNode } from "react";
import { SidewaysWheel } from "@lifeos/kit";
import { AppNav } from "@/features/shell/AppNav";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="k-shell">
      {children}
      {/* with a mouse, the wheel moves the sideways row it starts on (W-15) */}
      <SidewaysWheel />
      <Suspense fallback={null}>
        <AppNav />
      </Suspense>
    </div>
  );
}
