/**
 * The pieces that sit at a page's foot, last in the gallery so no photo above them moves: the
 * dock (PAT-99), then a live activity's control (PAT-63) and its screen of round K.
 */
import { DockSample } from "./dock-sample";
import { LiveRunSample } from "./live-run-sample";
import { LiveSample } from "./live-sample";

export function FootSamples() {
  return (
    <>
      <DockSample />
      <LiveSample />
      <LiveRunSample />
    </>
  );
}
