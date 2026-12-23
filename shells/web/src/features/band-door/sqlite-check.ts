/**
 * Whether the bytes of a file are one whole SQLite database (W-233): its first 100 bytes say the
 * size it must have (https://sqlite.org/fileformat2.html §1.3). No table is read. Pure: the
 * phone's app reuses it (the study P-120, step 3).
 */
export type FileCheck =
  | {
      ok: true;
      /** The same mark, the same content: SQLite's own count of its changes, with the size. */
      mark: string;
    }
  | { ok: false; why: "empty" | "cut" | "foreign" };

const HEADER = 100;
const MAGIC = "SQLite format 3\0";

export function checkSqlite(bytes: Uint8Array): FileCheck {
  if (bytes.length === 0) return { ok: false, why: "empty" };
  for (let i = 0; i < Math.min(MAGIC.length, bytes.length); i++)
    if (bytes[i] !== MAGIC.charCodeAt(i)) return { ok: false, why: "foreign" };
  if (bytes.length < HEADER) return { ok: false, why: "cut" };
  const head = new DataView(bytes.buffer, bytes.byteOffset, HEADER);
  const said = head.getUint16(16);
  const page = said === 1 ? 65536 : said; // 65536 does not fit in the two bytes
  if (page < 512 || (page & (page - 1)) !== 0) return { ok: false, why: "foreign" };
  const changes = head.getUint32(24);
  // the page count holds only when the last writer kept it: else whole pages are all that is known
  const counted = head.getUint32(92) === changes && head.getUint32(28) > 0;
  const whole = counted
    ? bytes.length === page * head.getUint32(28)
    : bytes.length % page === 0;
  if (!whole) return { ok: false, why: "cut" };
  return { ok: true, mark: changes + "/" + bytes.length };
}
