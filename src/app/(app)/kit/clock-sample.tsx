"use client";
/** The 24-hour clock in the gallery (VIS-86, his §244): a time field, its clock open under it. */
import { useState } from "react";
import { ClockPicker, Field } from "@lifeos/kit";

export function ClockSample() {
  const [at, setAt] = useState<string | null>("21:45");
  return (
    <div className="k-stack g2">
      <Field name="ora-orologio" label="Ora" type="time" defaultValue="07:30" />
      <ClockPicker
        value={at}
        onSave={setAt}
        onClear={() => setAt(null)}
        onCancel={() => {}}
        reveal={false}
      />
    </div>
  );
}
