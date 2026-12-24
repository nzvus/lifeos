import net from "node:net";
import { sql } from "drizzle-orm";
import { afterEach, expect, test, vi } from "vitest";
import { createDb } from "@lifeos/core/db/client";
import { register } from "./instrumentation";

/** A database that only counts: who connects, and on which connection each statement comes. */
function counting() {
  const statements: number[] = [];
  const sockets: net.Socket[] = [];
  const message = (type: string, body: Buffer) => {
    const head = Buffer.alloc(5);
    head.write(type);
    head.writeInt32BE(body.length + 4, 1);
    return Buffer.concat([head, body]);
  };
  const ready = message("Z", Buffer.from("I"));
  const server = net.createServer((socket) => {
    const mine = sockets.push(socket);
    socket.on("error", () => {});
    socket.once("data", () => {
      socket.write(Buffer.concat([message("R", Buffer.alloc(4)), ready]));
      socket.on("data", (d) => {
        if (d.toString("latin1", 0, 1) === "X") return;
        statements.push(mine);
        socket.write(Buffer.concat([message("C", Buffer.from("SELECT 0\0")), ready]));
      });
    });
  });
  return new Promise<{
    url: string;
    statements: number[];
    sockets: net.Socket[];
    close: () => void;
  }>((ok) =>
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as net.AddressInfo;
      ok({
        url: `postgres://u:p@127.0.0.1:${port}/d`,
        statements,
        sockets,
        close: () => {
          for (const s of sockets) s.destroy();
          server.close();
        },
      });
    }),
  );
}

afterEach(() => vi.unstubAllEnvs());

const start = async (url: string) => {
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  vi.stubEnv("DATABASE_URL", url);
  await register();
};

test("the database is asked as the server starts, before any request; the first read finds that connection", async () => {
  const base = await counting();
  await start(base.url);
  await vi.waitFor(() => expect(base.sockets).toHaveLength(1));
  expect(base.statements).toEqual([]);
  await createDb(base.url).execute(sql`select 1`);
  expect(base.statements).toEqual([1]);
  expect(base.sockets).toHaveLength(1);
  base.close();
});

test("a first read that comes while it still wakes waits for the same connection or its own, and is answered", async () => {
  const base = await counting();
  await start(base.url);
  await createDb(base.url).execute(sql`select 1`);
  expect(base.statements).toHaveLength(1);
  base.close();
});

test("a database that does not answer never stops the start: the read says it", async () => {
  const base = await counting();
  base.close();
  await start(base.url);
  await new Promise((r) => setTimeout(r, 100));
  await expect(createDb(base.url).execute(sql`select 1`)).rejects.toThrow();
  await start("not an address");
});

test("a woken connection the database closes before the first read is only opened again", async () => {
  const base = await counting();
  await start(base.url);
  await vi.waitFor(() => expect(base.sockets).toHaveLength(1));
  await new Promise((r) => setTimeout(r, 100));
  base.sockets[0]!.destroy();
  await new Promise((r) => setTimeout(r, 100));
  await createDb(base.url).execute(sql`select 1`);
  expect(base.statements).toEqual([2]);
  base.close();
});

test("a local folder and another runtime have nothing to wake", async () => {
  const base = await counting();
  vi.stubEnv("NEXT_RUNTIME", "edge");
  vi.stubEnv("DATABASE_URL", base.url);
  await register();
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  vi.stubEnv("DATABASE_URL", "");
  await register();
  await new Promise((r) => setTimeout(r, 100));
  expect(base.sockets).toHaveLength(0);
  base.close();
});
