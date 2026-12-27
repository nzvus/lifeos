/**
 * A port of its own for each run that starts a server, so two runs on one computer (a worktree
 * each) stand side by side: Playwright's two configs, the replay, the floors' scripts.
 *
 * Finding a port free is not enough: the server listens minutes later, after its build, and
 * another run would find the same one free. So a run first takes the port's name in the kernel (a
 * socket of Linux's abstract namespace: one process only can hold it, and it goes with the
 * process, however that ends) and keeps it to its own end. What is left: a program that is no run
 * of ours, takes the port in those minutes, and has it typed, since the kernel gives none under
 * 32768 by itself; the server then says «address in use» and the run fails, never a wrong answer.
 *
 * Four digits, as the fixed ports were: a page's or an answer's bytes never change with the port.
 */
import net from "node:net";

const FIRST = 3400;
const LAST = 3599; // under 3659, the first port after 3400 that Chrome refuses to open

/** Listening on `at`, or null when somebody already does; it never keeps the process alive. */
const listen = (at: number | string) =>
  new Promise<net.Server | null>((done, fail) => {
    const s = net.createServer().unref();
    s.once("error", (e: NodeJS.ErrnoException) =>
      e.code === "EADDRINUSE" ? done(null) : fail(e),
    );
    s.listen(at, () => done(s));
  });
const close = (s: net.Server) => new Promise((done) => s.close(done));

/** The first of `count` free ports in a row, this process's until it ends. */
export async function freePort(count = 1): Promise<number> {
  let names: net.Server[] = [];
  for (let port = FIRST; port <= LAST; port++) {
    const name = await listen(`\0lifeos-port-${port}`);
    const there = name && (await listen(port));
    if (there) {
      await close(there);
      names.push(name);
      if (names.length === count) return port - count + 1;
    } else {
      await Promise.all([...names, ...(name ? [name] : [])].map(close));
      names = [];
    }
  }
  throw new Error(`no ${count} free ports in a row from ${FIRST} to ${LAST}`);
}
