/**
 * The page shell of every signed-in page (PAT-01): the page, then the one NavBar and ⊕.
 * Pages never mount them; which addresses show them is `features/shell/nav.ts`.
 */
import { Suspense, type ReactNode } from "react";
import { AboutWords, RollText, SidewaysWheel } from "@lifeos/kit";
import { ABOUT_FOR_KIT, ABOUT_TERMS } from "@/i18n/about";
import { AppNav } from "@/features/shell/AppNav";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="k-shell">
      {/* every piece's «cos'è», given once to the page (Q-304 (a)) */}
      <AboutWords words={ABOUT_FOR_KIT} terms={ABOUT_TERMS}>
        {children}
      </AboutWords>
      {/* with a mouse, the wheel moves the sideways row it starts on (W-15) */}
      <SidewaysWheel />
      {/* a line too long for its tile rolls in a loop instead of «…» (W-114, W-117) */}
      <RollText />
      <Suspense fallback={null}>
        <AppNav />
      </Suspense>
    </div>
  );
}
