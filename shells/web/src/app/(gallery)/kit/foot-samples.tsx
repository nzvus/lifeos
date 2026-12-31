/**
 * The pieces that sit at a page's foot, last in the gallery so no photo above them moves: the
 * dock (PAT-99), then a live activity's control (PAT-63) and its screen of round K;
 * the last, not photographed, what only a hold's check needs (`e2e/holds.spec.ts`).
 */
import { DockSample } from "./dock-sample";
import { HoldsSample } from "./holds-sample";
import { LiveRunSample } from "./live-run-sample";
import { LiveSample } from "./live-sample";

export function FootSamples() {
  return (
    <>
      <DockSample />
      <LiveSample />
      <LiveRunSample />
      <HoldsSample />
    </>
  );
}
