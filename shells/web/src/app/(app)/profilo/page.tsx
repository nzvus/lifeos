/**
 * «Impostazioni» (V-14; the board Settings): sections with their drawing and
 * a line of why — Account (who is signed in, «Esci»), «Corpo e giornata»
 * (sex, birth year, height, time zone, when the day starts; what today's
 * targets are and where they come from), «Tracker e tipi» (your kinds, the
 * foods), «Preferiti e disusati» (his five numbers, Q-315 (a)), «Aspetto», «I tuoi dati» (export, the trash with its count).
 */
import { readAsleepBand } from "@lifeos/core/day/hours";
import { SLEEP_KINDS } from "@lifeos/core/goals/read";
import { Box, F, Glyph, PageHeader, type GlyphOf } from "@lifeos/kit";
import type { ReactNode } from "react";
import { getSession, requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readSettingsCounts } from "@lifeos/core/account/counts";
import { readSettings } from "@lifeos/core/account/settings";
import { readDayTargets } from "@lifeos/core/day";
import { weekCostsReader } from "@lifeos/core/energy";
import { logicalDay } from "@lifeos/core/engines/time";
import { RackForm, SettingsForm, UseRuleForm } from "@/features/account/SettingsForm";
import { SignOut } from "@/features/account/SignOut";
import { ThemePicker } from "@/features/account/ThemePicker";
import {
  savePlaceForm,
  saveRackForm,
  saveSettingsForm,
  saveUseRuleForm,
} from "./actions";
import { rackText } from "@lifeos/core/engines/training";
import { ownerClock } from "@/app/_server/clock";
import { readPlace } from "@lifeos/core/account/place";
import { readUserKinds } from "@lifeos/core/day";
import { offered } from "@lifeos/core/entries";
import { kindRegistry } from "@lifeos/core/kinds";
import { kindRows } from "@/features/day/entry-form";
import { BAND_FIELDS } from "@lifeos/core/band";
import { BandRow } from "@/features/band/Band";
import { FIELDS, NAMES } from "@/features/day/words";
import { bandUser } from "@/app/_server/band";
import { bandDoor } from "@/i18n/band-door";

function Section({
  name,
  of,
  help,
  children,
}: {
  name: string;
  of: GlyphOf;
  help?: string;
  children: ReactNode;
}) {
  return (
    <section className="k-section g3" aria-label={name}>
      <h2>
        <span className="k-hicon">
          <Glyph of={of} size="m" />
        </span>
        {name}
      </h2>
      {help && <span className="k-meta">{help}</span>}
      {children}
    </section>
  );
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ luogo?: string | string[] }>;
}) {
  const { luogo: placeParam } = await searchParams;
  const owner = await requireOwner();
  const session = await getSession();
  const db = await getDb();
  const s = await readSettings(db, owner);
  const today = logicalDay(new Date(), {
    timeZone: s.timeZone,
    boundaryMin: s.boundaryMin,
  });
  // the timing and his numbers of «preferito» and «disusato» come with the day's clock
  const clock = { timeZone: s.timeZone, boundaryMin: s.boundaryMin };
  const [counts, targets, place, { timing, use, rack }, asleep] = await Promise.all([
    readSettingsCounts(db, owner, new Date()),
    readDayTargets(db, owner, today, weekCostsReader(db, owner, today)),
    readPlace(db, owner),
    ownerClock(),
    // the day's start clock: the hours of his nights (Q-493 C3)
    readAsleepBand(db, owner, SLEEP_KINDS, clock, today),
  ]);
  const band = await bandUser(); // null in a browser; its clock is the one just read
  // «Un foglio per tipo»: the specialised kinds, then those ⊕ enters (the person's own too).
  const userKinds = (await readUserKinds(db, owner)).filter((k) => !k.archivedAt);
  const csvKinds = [
    { key: "meal", title: "Pasti" },
    { key: "session", title: "Allenamenti" },
    { key: "movement", title: "Spese" },
    ...kindRows(kindRegistry(userKinds).all.filter(offered), (k) => k).map((r) => ({
      key: r.key,
      title: r.entry.title,
    })),
  ];
  return (
    <main className="k-page has-bd">
      <PageHeader
        title="Profilo"
        context="tu, i tuoi dati e ciò che vale per ogni giorno"
        back={{ label: "Oggi", href: "/oggi" }}
        of={{ place: "impostazioni" }}
      />
      <Section name="Account" of={{ fam: "settings", kind: "account" }}>
        <div className="k-line between">
          <span className="k-body">{session?.user.email}</span>
          <SignOut />
        </div>
      </Section>
      <Section
        name="Corpo e giornata"
        of={{ fam: "body" }}
        help="Servono al motore degli obiettivi: le kcal e le proteine di ogni giorno nascono da qui."
      >
        <Box
          density="row"
          rail={false}
          entry={{
            fam: "body",
            sub: "weight",
            title: "Obiettivi di oggi",
            value: targets ? F.num(targets.kcal, "kcal") : "da calcolare",
            meta: targets
              ? (targets.protein ? F.num(targets.protein, "g") + " proteine · " : "") +
                "dall’obiettivo e dal modello del giorno, non a mano"
              : "servono pesate e sesso, anno e altezza qui sotto",
            href: "/oggi/andamento/obiettivi",
            hrefLabel: "Apri gli obiettivi",
          }}
        />
        <SettingsForm
          action={saveSettingsForm}
          boundaryBand={asleep}
          initial={{
            sex: s.sex ?? "",
            birthYear: s.birthYear === null ? "" : String(s.birthYear),
            heightCm: s.heightCm === null ? "" : F.input(Number(s.heightCm), 1),
            timeZone: s.timeZone,
            boundary: F.time(s.boundaryMin),
            slackMin: String(timing.slackMin),
            pastPlanned: timing.pastPlanned,
          }}
        />
      </Section>
      <Section name="Tracker e tipi" of={{ fam: "catalog", kind: "types" }}>
        <Box
          density="row"
          rail={false}
          entry={{
            fam: "catalog",
            title: "Ingredienti",
            value: F.n(counts.foods, 0),
            meta: "con le loro marche",
            href: "/cibo/elenco",
            hrefLabel: "Apri gli ingredienti nell’Elenco",
          }}
        />
        <Box
          density="row"
          rail={false}
          entry={{
            fam: "settings",
            title: "I tuoi tipi",
            value: F.n(counts.kinds, 0),
            meta: counts.kinds
              ? "tracker tuoi, oltre a quelli di base"
              : "per ora solo quelli di base",
            href: "/oggi/elenco#tracker",
            hrefLabel: "I tuoi tracker, e uno nuovo",
          }}
        />
      </Section>
      <Section
        name="Preferiti e disusati"
        of={{ ui: "star" }}
        help="La stella e la riga spenta nell’Elenco si calcolano dall’uso, con questi numeri."
      >
        <UseRuleForm
          action={saveUseRuleForm}
          initial={Object.fromEntries(
            Object.entries(use).map(([k, n]) => [k, String(n)]),
          )}
        />
      </Section>
      <Section
        name="Il tempo"
        of={{ fam: "env", kind: "weather" }}
        help="La tua città: su Oggi la temperatura, l’umidità, l’aria e la luce del giorno (Open-Meteo)."
      >
        <form action={savePlaceForm} className="k-line g2">
          <input
            className="k-text"
            style={{ flex: 1, minWidth: 0 }}
            name="city"
            defaultValue={place?.name ?? ""}
            placeholder="per esempio: Bologna"
            aria-label="La tua città"
          />
          <button type="submit" className="k-btn secondary">
            Salva
          </button>
        </form>
        {placeParam === "nontrovato" && (
          <p className="k-help" role="alert">
            Non trovo questa città: prova col nome in italiano o in inglese.
          </p>
        )}
        {placeParam === "ok" && place && (
          <p className="k-help" role="status">
            Fatto: {place.name}.
          </p>
        )}
      </Section>
      <Section
        name="Manubri"
        of={{ fam: "train", kind: "session" }}
        help="I manubri della tua palestra, kg ciascuno: il passo propone il prossimo che hai. «2–10» vuol dire ogni kg."
      >
        <RackForm action={saveRackForm} initial={{ rack: rack ? rackText(rack) : "" }} />
      </Section>
      <Section name="Aspetto" of={{ ui: "theme" }}>
        <ThemePicker />
      </Section>
      <Section
        name="I tuoi dati"
        of={{ fam: "settings", kind: "data" }}
        help="Sempre tuoi: scaricali quando vuoi."
      >
        <a className="k-plain" href="/profilo/esporta" download>
          <Box
            density="row"
            rail={false}
            entry={{
              fam: "settings",
              sub: "data",
              title: "Scarica tutto",
              value: "JSON",
              meta: "ogni tabella, anche il cestino",
            }}
          />
        </a>
        <form action="/profilo/csv" method="get" className="k-stack g1">
          <label className="k-label" htmlFor="f-csv">
            Un foglio per tipo
          </label>
          <span className="k-help">
            Le voci di un tipo come foglio di calcolo (CSV): una riga per voce, un pasto
            una riga per cibo con i suoi valori.
          </span>
          <div className="k-line g2">
            <select
              id="f-csv"
              name="tipo"
              className="k-select"
              style={{ flex: 1, minWidth: 0 }}
            >
              {csvKinds.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.title}
                </option>
              ))}
            </select>
            <button type="submit" className="k-btn secondary">
              Scarica
            </button>
          </div>
        </form>
        <Box
          density="row"
          rail={false}
          entry={{
            fam: "settings",
            sub: "trash",
            title: "Cestino",
            value: F.n(counts.trash, 0),
            meta: "si svuota da solo dopo 30 giorni",
            href: "/profilo/cestino",
            hrefLabel: "Apri il cestino",
          }}
        />
        {/* the smartband, only in the phone app (W-233, DT-67) */}
        {band && (
          <BandRow
            {...band}
            names={{
              steps: NAMES["steps"]!,
              sleep: NAMES["sleep"]!,
              vitals: NAMES["vitals"]!,
            }}
            fields={Object.fromEntries(BAND_FIELDS.vitals.map((k) => [k, FIELDS[k]!]))}
          />
        )}
        {/* a trial, deleted after (W-233) */}
        <Box
          density="row"
          rail={false}
          entry={{
            fam: "settings",
            sub: "data",
            title: bandDoor.title,
            ...bandDoor.row,
            href: "/prova-banda",
            hrefLabel: "Apri la prova",
          }}
        />
      </Section>
    </main>
  );
}
