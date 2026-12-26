/**
 * What stands around every signed-in page (PAT-01): the app's moves and words, the NavBar, the
 * lists the phone holds, the waits timed, the device's worker. One frame for the pages the
 * server draws (`(app)/layout.tsx`) and for Oggi's page kept on the device (`(device)`, W-237 A2).
 */
import { Suspense, type ReactNode } from "react";
import { HeldKeep, Keys, PageSaid, SHELL_LOOK, SidewaysWheel } from "@lifeos/kit";
import { DeviceStart } from "@lifeos/app/device/DeviceStart";
import { AppGo, AppLinks } from "./AppGo";
import { AppNav } from "./AppNav";
import { AppRoll } from "./AppRoll";
import { AppTimer } from "./AppTimer";
import { AppWords } from "./AppWords";
import { AsideSaid } from "./AsideSaid";

export function AppFrame({
  wait,
  load = true,
  children,
  after,
}: {
  /** The look of a page that loads. */
  wait: ReactNode;
  /** Whether the page is ready as soon as the app is (`AppTimer`). */
  load?: boolean;
  children: ReactNode;
  /** What the server adds at the end. */
  after?: ReactNode;
}) {
  return (
    // a move between pages by the router, not a page load: the pages', their links', the bar's
    // tabs' (task 6, DT-62)
    <AppGo>
      <AppLinks {...SHELL_LOOK}>
        {/* every piece's «cos'è», given once to the page (Q-304 (a)), from the script (task 3) */}
        <AppWords>
          {/* which lists this phone holds, told on every page and forgotten with it (DT-62); a
              page that lacks one waits as a page that loads, and loads again (W-236) */}
          <HeldKeep wait={wait}>{children}</HeldKeep>
        </AppWords>
        {/* with a mouse, the wheel moves the sideways row it starts on (W-15) */}
        <SidewaysWheel />
        {/* a line too long for its tile rolls in a loop instead of «…» (W-114, W-117) */}
        <AppRoll />
        {/* F2 changes what has the focus, Ctrl+Z undoes (W-258) */}
        <Keys />
        {/* what a piece says as it goes (`sayPage`, PAT-13) */}
        <PageSaid />
        <Suspense fallback={null}>
          <AppNav />
          {/* the waits on this phone, timed and sent as the page hides (DT-64) */}
          <AppTimer load={load} />
        </Suspense>
        {/* his data on this phone, only where the link turned it on (Q-585 (a), DT-60) */}
        <DeviceStart />
        <AsideSaid />
        {after}
      </AppLinks>
    </AppGo>
  );
}
