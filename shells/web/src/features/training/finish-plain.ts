"use client";
/**
 * What «Finisci» asks when the sheet's own script is not here (W-237; `FinishSheet`, asked for once
 * the gym is drawn): nothing while it is on its way; not fetched (no network), the bare question —
 * a session is never kept from ending by a script.
 */
import { createElement } from "react";
import { Confirm } from "@lifeos/kit";
import { training } from "@/i18n/training";

const W = training.gym;
type Ask = { busy: boolean; onBack: () => void; onFinish: () => void };

const waits = () => null;
const plain = ({ busy, onBack, onFinish }: Ask) =>
  createElement(Confirm, {
    open: true,
    question: W.finishAsk,
    verb: W.finish,
    busy,
    onCancel: onBack,
    onConfirm: onFinish,
  });

/** The sheet, or what stands for it: `sheet` as `useLater` gives it. */
export const orPlain = <P extends Ask>(
  sheet: ((p: P) => React.ReactNode) | null | undefined,
): ((p: P) => React.ReactNode) => sheet ?? (sheet === null ? waits : plain);
