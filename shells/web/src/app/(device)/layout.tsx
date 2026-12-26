/**
 * The frame of the page kept on the device (W-237 A2): the signed-in pages' own, less what only
 * the server can say (the band's run), so the build draws it once, for nobody in particular.
 */
import { Suspense, type ReactNode } from "react";
import { EARLY } from "@lifeos/app/device/start";
import { RingStart } from "@/features/ring/Ring";
import { AppFrame } from "@/features/shell/AppFrame";
import Loading from "../(app)/loading";

export default function DeviceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* run as the page is read, before any script of the app; by a move it is not, nor needed.
          `sw.js` keeps the page with a copy above the stylesheets, which hold back what is below */}
      <script
        data-early=""
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: EARLY }}
      />
      {/* the ring's piece here too: a pausa goes on while Oggi is on screen (W-281) */}
      <AppFrame
        wait={<Loading />}
        load={false}
        after={
          <Suspense fallback={null}>
            <RingStart />
          </Suspense>
        }
      >
        {children}
      </AppFrame>
    </>
  );
}
