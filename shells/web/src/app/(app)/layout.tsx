/**
 * The page shell of every signed-in page (PAT-01): the page, then the one NavBar and ⊕.
 * Pages never mount them; which addresses show them is `features/shell/nav.ts`.
 */
import { Suspense, type ReactNode } from "react";
import { RollText, SidewaysWheel } from "@lifeos/kit";
import { AppWords } from "@/features/shell/AppWords";
import { AppNav } from "@/features/shell/AppNav";
import { AppGo } from "@/features/shell/AppGo";
import { AppTimer } from "@/features/shell/AppTimer";
import { DeviceStart } from "@lifeos/app/device/DeviceStart";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="k-shell">
      {/* every piece's «cos'è», given once to the page (Q-304 (a)), from the script (task 3) */}
      {/* a move between pages by the router, not a page load (task 6, DT-62) */}
      <AppGo>
        <AppWords>{children}</AppWords>
      </AppGo>
      {/* with a mouse, the wheel moves the sideways row it starts on (W-15) */}
      <SidewaysWheel />
      {/* a line too long for its tile rolls in a loop instead of «…» (W-114, W-117) */}
      <RollText />
      {/* its tabs move by the router too (task 6) */}
      <AppGo>
        <Suspense fallback={null}>
          <AppNav />
          {/* the waits on this phone, timed and sent as the page hides (DT-64) */}
          <AppTimer />
        </Suspense>
        {/* his data on this phone, only where the link turned it on (Q-585 (a), DT-60) */}
        <DeviceStart />
      </AppGo>
    </div>
  );
}
