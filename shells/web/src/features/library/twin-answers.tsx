"use client";
/**
 * The answers of «Possibili doppioni» (PAT-43) told with «Annulla» (PAT-21, W-286): the page stays
 * the server's, only its keys are here. The page's own toast says it (`sayPage`): a pair answered is
 * gone before he reads it.
 */
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Group, Key, sayPage, type KeyRank } from "@lifeos/kit";
import type { Answer, VerbServer } from "@/features/objects/use-object-verbs";
import { objects } from "@/i18n/objects";

type Told = Pick<VerbServer, "revert"> & {
  /** What is said once it is done. */
  said: string;
};
type Drawn = Told & { children: ReactNode };

function useTell({ revert, said }: Told) {
  const router = useRouter();
  return async (answer: Promise<Answer>) => {
    const r = await answer;
    if (!r.ok) {
      const no = objects.refused;
      return sayPage(r.refused === "not_found" ? no.not_found : no.other);
    }
    const { undo } = r;
    const back = async () => {
      const done = await revert(undo!);
      router.refresh();
      return done.ok;
    };
    sayPage(said, undo ? back : undefined);
  };
}

/** One answer by a tap. */
export function TwinKey({
  rank,
  does,
  children,
  ...told
}: Drawn & { rank: KeyRank; does: () => Promise<Answer> }) {
  const tell = useTell(told);
  return (
    <Key rank={rank} does={() => tell(does())}>
      {children}
    </Key>
  );
}

/** One answer with what is typed in it (the marca's name). */
export function TwinForm({
  send,
  children,
  ...told
}: Drawn & { send: (data: FormData) => Promise<Answer> }) {
  const tell = useTell(told);
  return (
    <Group flow="wrap" send={(data) => tell(send(data))}>
      {children}
    </Group>
  );
}
