// Two runs at once never get one port (scripts/free-port.ts), whoever listens first.
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { afterEach, expect, test } from "vitest";

const runs = [];
/** A run of its own: it asks for `count` ports, says the first, and lives until it is stopped. */
function run(count = 1) {
  const file = path.resolve(import.meta.dirname, "free-port.ts");
  const code = `import { freePort } from ${JSON.stringify(file)};
    console.log(await freePort(${count})); setInterval(() => {}, 1000);`;
  const p = spawn(process.execPath, ["--input-type=module", "-e", code]);
  runs.push(p);
  let said = "";
  p.stderr.on("data", (d) => (said += d));
  return new Promise((ok, no) => {
    p.stdout.once("data", (d) => ok({ p, port: Number(d) }));
    p.once("exit", () => no(new Error(said)));
  });
}
const end = (p) =>
  new Promise((gone) => {
    if (p.exitCode !== null || p.signalCode !== null) return gone();
    p.once("exit", gone);
    p.kill("SIGKILL");
  });
afterEach(async () => {
  await Promise.all(runs.splice(0).map(end));
});

test("eight runs at once have eight ports, though none listens yet", async () => {
  const got = await Promise.all(Array.from({ length: 8 }, () => run()));
  expect(new Set(got.map((r) => r.port)).size).toBe(8);
});

test("ports in a row: no other run has one of them", async () => {
  const [a, b, c] = await Promise.all([run(4), run(2), run(4)]);
  const all = [
    ...[0, 1, 2, 3].map((i) => a.port + i),
    ...[0, 1].map((i) => b.port + i),
    ...[0, 1, 2, 3].map((i) => c.port + i),
  ];
  expect(new Set(all).size).toBe(10);
  expect(all.every((p) => String(p).length === 4)).toBe(true);
});

test("a port somebody listens on is passed over, on one address or on all", async () => {
  for (const host of ["127.0.0.1", "::"]) {
    const first = await run();
    await end(first.p);
    const other = net.createServer();
    await new Promise((ok) => other.listen(first.port, host, ok));
    expect((await run()).port).not.toBe(first.port);
    await new Promise((ok) => other.close(ok));
  }
});

test("a run killed gives its port back, and not before", async () => {
  const { p, port } = await run();
  const held = () =>
    new Promise((is) => {
      const s = net.createServer();
      s.once("error", () => is(true));
      s.listen(`\0lifeos-port-${port}`, () => s.close(() => is(false)));
    });
  expect(await held()).toBe(true);
  await end(p);
  expect(await held()).toBe(false);
});
