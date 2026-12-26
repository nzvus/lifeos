/**
 * The page shell of every signed-in page (PAT-01): the page, then the one NavBar and ⊕.
 * Pages never mount them; which addresses show them is `features/shell/nav.ts`.
 */
import { Suspense, type ReactNode } from "react";
import { bandUser } from "@/app/_server/band";
import { BandStart } from "@/features/band/Band";
import { RingStart } from "@/features/ring/Ring";
import { AppFrame } from "@/features/shell/AppFrame";
import Loading from "./loading";

/** The band's run (W-233): only where the page is a web view's, the phone app's. */
async function BandHere() {
  const user = await bandUser();
  return user && <BandStart {...user} />;
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppFrame
      wait={<Loading />}
      after={
        <>
          <Suspense fallback={null}>
            <BandHere />
          </Suspense>
          <Suspense fallback={null}>
            <RingStart />
          </Suspense>
        </>
      }
    >
      {children}
    </AppFrame>
  );
}
