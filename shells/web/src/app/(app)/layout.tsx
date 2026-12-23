/**
 * The page shell of every signed-in page (PAT-01): the page, then the one NavBar and ⊕.
 * Pages never mount them; which addresses show them is `features/shell/nav.ts`.
 */
import { Suspense, type ReactNode } from "react";
import { HeldKeep, Keys, RollText, SidewaysWheel } from "@lifeos/kit";
import { bandUser } from "@/app/_server/band";
import { BandStart } from "@/features/band/Band";
import { AppWords } from "@/features/shell/AppWords";
import { AppNav } from "@/features/shell/AppNav";
import { AppGo, AppLinks } from "@/features/shell/AppGo";
import { AppTimer } from "@/features/shell/AppTimer";
import { DeviceStart } from "@lifeos/app/device/DeviceStart";
import Loading from "./loading";

/** The band's run (W-233): only where the page is a web view's, the phone app's. */
async function BandHere() {
  const user = await bandUser();
  return user && <BandStart {...user} />;
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    // a move between pages by the router, not a page load: the pages', their links', the bar's
    // tabs' (task 6, DT-62)
    <AppGo>
      <AppLinks className="k-shell">
        {/* every piece's «cos'è», given once to the page (Q-304 (a)), from the script (task 3) */}
        <AppWords>
          {/* which lists this phone holds, told on every page and forgotten with it (DT-62); a
              page that lacks one waits as a page that loads, and loads again (W-236) */}
          <HeldKeep wait={<Loading />}>{children}</HeldKeep>
        </AppWords>
        {/* with a mouse, the wheel moves the sideways row it starts on (W-15) */}
        <SidewaysWheel />
        {/* a line too long for its tile rolls in a loop instead of «…» (W-114, W-117) */}
        <RollText />
        {/* F2 changes what has the focus, Ctrl+Z undoes (W-258) */}
        <Keys />
        <Suspense fallback={null}>
          <AppNav />
          {/* the waits on this phone, timed and sent as the page hides (DT-64) */}
          <AppTimer />
        </Suspense>
        {/* his data on this phone, only where the link turned it on (Q-585 (a), DT-60) */}
        <DeviceStart />
        <Suspense fallback={null}>
          <BandHere />
        </Suspense>
      </AppLinks>
    </AppGo>
  );
}
