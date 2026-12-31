"use client";
/**
 * «Un foglio per tipo» (V-14, W-160): a kind's entries, all or from one day to another, or one
 * thing alone, as a sheet to save or as text to paste. The sheet is a plain form asked with GET;
 * the text is the same address with `come=testo`, copied here. The things of a kind are asked when
 * it is picked: the page carries none of them.
 */
import { useEffect, useRef, useState } from "react";
import { Field, FormError, Group, Key, Say, type FieldOption } from "@lifeos/kit";
import { common } from "@/i18n/common";
import { exported as W } from "@/i18n/export";

const AT = "/profilo/csv";

async function ask<T>(query: [string, string][]): Promise<T> {
  const r = await fetch(AT + "?" + new URLSearchParams(query).toString());
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
}

export function ExportForm({ kinds }: { kinds: FieldOption[] }) {
  const [kind, setKind] = useState(kinds[0]?.value ?? "");
  const [things, setThings] = useState<FieldOption[]>([]);
  const [thing, setThing] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const [error, setError] = useState("");
  // an answer for what was picked before says nothing of what is picked now
  const asked = useRef("");
  const now = [kind, thing, from, to].join(" ");
  asked.current = now;
  useEffect(() => {
    setSaid("");
    setError("");
  }, [now]);
  useEffect(() => {
    let left = false;
    setThing("");
    setThings([]);
    ask<FieldOption[]>([
      ["tipo", kind],
      ["come", "cose"],
    ]).then(
      (all) => {
        if (!left) setThings(all);
      },
      () => {
        if (!left) setError(common.net.none);
      },
    );
    return () => {
      left = true;
    };
  }, [kind]);

  const backwards = from !== "" && to !== "" && from > to;
  const copy = async () => {
    const query: [string, string][] = [
      ["tipo", kind],
      ["cosa", thing],
      ["dal", from],
      ["al", to],
      ["come", "testo"],
    ];
    setBusy(true);
    setSaid("");
    setError("");
    try {
      const { text, rows } = await ask<{ text: string; rows: number }>(query);
      if (rows > 0) await navigator.clipboard.writeText(text);
      if (asked.current === now) setSaid(rows > 0 ? W.copied(rows) : W.none);
    } catch {
      if (asked.current === now) setError(W.failed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Group send={{ get: AT }} holds="rows">
      <Say as="name">{W.title}</Say>
      <Say as="help" inline>
        {W.help}
      </Say>
      <Field
        name="tipo"
        label={W.kind}
        type="choice"
        required
        grows
        options={kinds}
        defaultValue={kind}
        onChange={setKind}
      />
      {things.length > 0 && (
        <Field
          key={kind}
          name="cosa"
          label={W.thing}
          type="choice"
          required
          grows
          options={[{ value: "", label: W.all }, ...things]}
          defaultValue=""
          onChange={setThing}
        />
      )}
      <Group flow="grid">
        <Field name="dal" label={W.from} type="date" onChange={setFrom} />
        <Field name="al" label={W.to} type="date" onChange={setTo} />
      </Group>
      <Say as="help" inline>
        {W.range}
      </Say>
      <FormError text={backwards ? W.backwards : error || undefined} />
      <Group flow="wrap">
        <Key sends off={backwards}>
          {W.download}
        </Key>
        <Key onPress={copy} busy={busy} off={backwards}>
          {W.copy}
        </Key>
      </Group>
      {said && (
        <Say as="note" now="status">
          {said}
        </Say>
      )}
    </Group>
  );
}
