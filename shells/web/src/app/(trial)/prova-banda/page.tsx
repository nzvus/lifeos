/**
 * `/prova-banda` — A TRIAL, DELETED AFTER (W-233; the study P-120 part 5, step 2): does Chrome on
 * the phone open again, without asking, a file chosen once? 3 openings over 2 days. The file and
 * what is read of it never leave the phone. To delete: `app/(trial)`, `features/band-door` (its
 * `sqlite-check.ts` goes to the phone's app), `i18n/band-door.ts`, `e2e/band-door.spec.ts`,
 * its row in Impostazioni, its rows in `page-states.json` and `scripts/floors*`.
 */
import { PageHeader } from "@lifeos/kit";
import { requireOwner } from "@/app/_server/owner";
import { BandDoor } from "@/features/band-door/BandDoor";
import { bandDoor } from "@/i18n/band-door";

export default async function BandTrialPage() {
  await requireOwner();
  return (
    <main className="k-page">
      <PageHeader
        title={bandDoor.title}
        context={bandDoor.context}
        back={{ label: "Profilo", href: "/profilo" }}
        of={{ place: "impostazioni" }}
      />
      <BandDoor />
    </main>
  );
}
