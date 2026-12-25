/**
 * What Oggi was last read from, kept beside the store in a file of its own (W-237; ADR-0070): the
 * rows each select of today's and tomorrow's Oggi answered, never the day drawn. A worker that
 * starts gives them to its memory (`memory.ts` `unpack`) and computes the day at the page's own
 * minute, before the database is open; what is not here waits for the database.
 *
 * Why a day read so is the one the database would give now — argued from: (P1) a select's answer
 * is a function of its text, its values and the rows of its tables (`memory.ts`); (P2) the file is
 * emptied, on the disk, before any write that may change one of its answers is sent, and written
 * only with none under way and every answer still the database's: a worker killed at any moment
 * leaves the file true or empty; (P3) one worker at a time holds the file and the store, the file
 * taken before the store and given back after it (`worker.ts`); (P4) another schema, engine or
 * form of this file (`STAMP`) empties it. A build older than this file knows none of it: so each
 * answer is asked again once the database is open, and a day that comes out another is drawn again.
 * Another build of our code changes no row: its selects that changed are not found, and are asked.
 *
 * On the disk: the body's length twice (the second its complement), then the body, JSON. The
 * length is written last, once the body is on the disk; zero: nothing. Node-free.
 */
import type { Packed } from "./memory";

/** What is used of a file's handle in a worker (`createSyncAccessHandle`). */
export type FileHandle = {
  getSize(): number;
  read(to: Uint8Array, o: { at: number }): number;
  write(from: Uint8Array, o: { at: number }): number;
  truncate(size: number): void;
  flush(): void;
  close(): void;
};
/** `owner`: whose rows they are. */
export type KeptAnswers = { owner: string; answers: Packed };

const HEAD = 8;
const head = (length: number, check: number) =>
  new Uint8Array(new Uint32Array([length, check]).buffer);

export class AnswersFile {
  /** What the file holds; null: nothing. */
  private text: string | null = null;

  constructor(
    private readonly file: FileHandle,
    /** What the answers rest on beside the rows: the schema, the engine. */
    private readonly stamp: string,
  ) {}

  /** What a worker before this one left; null (and the file emptied) when it is not to be used. */
  read(): KeptAnswers | null {
    const at = new Uint32Array(2);
    const got = this.file.read(new Uint8Array(at.buffer), { at: 0 });
    const [length, check] = [at[0]!, at[1]!];
    if (got < HEAD || length === 0) return null;
    try {
      if (check !== ~length >>> 0 || this.file.getSize() < HEAD + length)
        throw new Error("cut");
      const body = new Uint8Array(length);
      this.file.read(body, { at: HEAD });
      this.text = new TextDecoder().decode(body);
      const { stamp, ...kept } = JSON.parse(this.text) as KeptAnswers & { stamp: string };
      if (stamp !== this.stamp) throw new Error("another schema");
      return kept;
    } catch {
      this.text = "";
      this.drop();
      return null;
    }
  }

  /** Emptied on the disk, before it answers: called before a write is sent. */
  drop(): void {
    if (this.text === null) return;
    this.file.write(head(0, 0), { at: 0 });
    this.file.flush();
    this.text = null;
  }

  write(kept: KeptAnswers): void {
    const text = JSON.stringify({ stamp: this.stamp, ...kept });
    if (text === this.text) return;
    this.drop();
    const body = new TextEncoder().encode(text);
    this.file.truncate(HEAD + body.length);
    // the cut left the head as it was: zero
    this.file.write(body, { at: HEAD });
    this.file.flush();
    // held from here on: were the next line cut in two, `drop` still empties it
    this.text = text;
    this.file.write(head(body.length, ~body.length >>> 0), { at: 0 });
    this.file.flush();
  }

  close(): void {
    this.file.close();
  }
}

type Client = {
  query(...a: unknown[]): Promise<unknown>;
  exec(...a: unknown[]): Promise<unknown>;
  transaction(...a: unknown[]): Promise<unknown>;
};
/** Stands for the database until it is open: a call opens it, and waits. */
export class LaterClient implements Client {
  constructor(private readonly open: () => Promise<unknown>) {}
  private at = async () => (await this.open()) as Client;
  query = async (...a: unknown[]) => (await this.at()).query(...a);
  exec = async (...a: unknown[]) => (await this.at()).exec(...a);
  transaction = async (...a: unknown[]) => (await this.at()).transaction(...a);
}

/** How long after the last write, or the start, the answers are written, in ms. */
const AFTER = 400;
const DAY_MS = 86_400_000;
/** Today, and tomorrow: the first opening of a day finds its answers too. */
const DAYS = 2;

type Keeping = {
  file: AnswersFile;
  memory: {
    usedBy(keys: Set<string>, run: () => Promise<unknown>): Promise<void>;
    pack(keys: Iterable<string>): Packed | null;
  };
  /** Whose rows the device holds; null: none yet, nothing is written. */
  owner: () => string | null;
  /** Oggi read as at this instant, in its turn among the page's asks. */
  read: (now: Date) => Promise<unknown>;
  alone: (run: () => Promise<void>) => Promise<void>;
  /** The page's clock. */
  now: () => number;
  /**
   * Told once every answer is on the disk: from here on a write to any table Oggi reads empties
   * the file, and what is drawn ahead (`painted.ts`). One answer left out (`pack`): not told.
   */
  kept?: () => void;
};

/**
 * Writes the answers a while after the last call of `soon`, a day at a time among the page's asks
 * so a tap waits for one at most.
 */
export class Keeper {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ended = false;
  constructor(private readonly it: Keeping) {}

  soon(ms = AFTER): void {
    if (this.ended) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.keep().catch(() => {}), ms);
  }

  /** Read and written now; false when a write came in between (`soon` again), or none is held. */
  async keep(): Promise<boolean> {
    const { file, memory, owner, read, alone, now } = this.it;
    const keys = new Set<string>();
    const whose = owner();
    if (!whose) return false;
    for (let n = 0; n < DAYS; n += 1)
      await alone(async () => {
        if (this.ended) return;
        const at = new Date(now() + n * DAY_MS);
        await memory.usedBy(keys, () => read(at));
      });
    if (this.ended || !keys.size || owner() !== whose) return false;
    const answers = memory.pack(keys);
    if (answers) {
      file.write({ owner: whose, answers });
      if (answers.answers.length === keys.size) this.it.kept?.();
    } else this.soon();
    return !!answers;
  }

  /** No answer is written from now on: the store is closing. */
  end(): void {
    this.ended = true;
    if (this.timer) clearTimeout(this.timer);
  }
}
