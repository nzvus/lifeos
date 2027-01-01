"use client";
/**
 * What a tile with signs grows into when it is touched (PAT-115, PAT-13; the user's 1 Jan: «una tile
 * informativa al tocco»): the one info tile with its sentence (`sign-says.ts`), whole. The one piece
 * every sign uses; late, as every grown part (`inside.ts`).
 */
import type { Grown } from "./grown";
import { GrownPart } from "./GrownPart";
import { InfoTile } from "./InfoTile";
import type { SignSaid } from "./sign-says";

export function SignPart({ grown, said }: { grown: Grown; said: SignSaid }) {
  return (
    <GrownPart grown={grown} label={said.title}>
      <InfoTile {...said} explain={{ open: true }} />
    </GrownPart>
  );
}
