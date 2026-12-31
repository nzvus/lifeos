"use client";
/**
 * The answers of «Possibili doppioni» (PAT-43) told by a toast with «Annulla» (PAT-21, W-286): the
 * page stays the server's, only its keys are here. The toast is the list's, not a pair's: a pair
 * answered is gone from the page before he reads it.
 */
import { createContext, use, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Group, Key, useToast, type KeyRank } from "@lifeos/kit";
import type { Answer, VerbServer } from "@/features/objects/use-object-verbs";
import { objects } from "@/i18n/objects";

type Told = (answer: Promise<Answer>, words: string) => Promise<void>;
const Tell = createContext<Told>(async () => {});

export function TwinAnswers({
  revert,
  children,
}: Pick<VerbServer, "revert"> & { children: ReactNode }) {
  const router = useRouter();
  const { say, toast } = useToast();
  const tell: Told = async (answer, words) => {
    const r = await answer;
    if (!r.ok) {
      const no = objects.refused;
      return say(r.refused === "not_found" ? no.not_found : no.other);
    }
    const { undo } = r;
    const back = async () => {
      const done = await revert(undo!);
      router.refresh();
      return done.ok;
    };
    say(words, undo ? back : undefined);
  };
  return (
    <Tell value={tell}>
      {children}
      {toast}
    </Tell>
  );
}

/** One answer by a tap, `said` once it is done. */
export function TwinKey({
  rank,
  does,
  said,
  children,
}: {
  rank: KeyRank;
  does: () => Promise<Answer>;
  said: string;
  children: ReactNode;
}) {
  const tell = use(Tell);
  return (
    <Key rank={rank} does={() => tell(does(), said)}>
      {children}
    </Key>
  );
}

/** One answer with what is typed in it (the marca's name). */
export function TwinForm({
  send,
  said,
  children,
}: {
  send: (data: FormData) => Promise<Answer>;
  said: string;
  children: ReactNode;
}) {
  const tell = use(Tell);
  return (
    <Group flow="wrap" send={(data) => tell(send(data), said)}>
      {children}
    </Group>
  );
}
