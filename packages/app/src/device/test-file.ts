/** A test's stand-in for a worker's file (`answers.ts`). */
import type { FileHandle } from "./answers";

/** One file of the browser's private store, in memory; `each`: told its bytes at every step. */
export class MemoryFile implements FileHandle {
  constructor(
    public bytes: Uint8Array = new Uint8Array(0),
    private readonly each: (bytes: Uint8Array) => void = () => {},
  ) {}
  getSize = () => this.bytes.length;
  read(to: Uint8Array, { at }: { at: number }) {
    const from = this.bytes.subarray(at, at + to.length);
    to.set(from);
    return from.length;
  }
  write(from: Uint8Array, { at }: { at: number }) {
    // half of it on the disk is a step too
    for (const n of [from.length >> 1, from.length]) {
      if (at + n > this.bytes.length) this.truncate(at + n);
      this.bytes.set(from.subarray(0, n), at);
      this.each(this.bytes.slice());
    }
    return from.length;
  }
  truncate(size: number) {
    const next = new Uint8Array(size);
    next.set(this.bytes.subarray(0, size));
    this.bytes = next;
    this.each(this.bytes.slice());
  }
  flush() {}
  close() {}
}
