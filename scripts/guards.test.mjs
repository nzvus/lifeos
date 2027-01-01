// The guards of change 2026-11-06-guards, each tried on a case it must stop: the Claude Code
// hooks (PAT-91), the skills (PAT-92), «built» needs a test (PRD-42), the copy detector
// (PRD-53). They run the real scripts: python3 and node, as CI has them.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { localWorkers } from "../vitest.config";
import { MOST } from "./client-weight.mjs";
import { over } from "./push-weight.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "guards-"));
// The hooks log each run and refusal (W-228): here into a throwaway file, never the real ledger.
const LOG = path.join(tmp(), "checks-test.jsonl");
process.env.FLEET_CHECKLOG = LOG;
const logged = () =>
  fs
    .readFileSync(LOG, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
const hook = (sub, input, env = {}) =>
  spawnSync("python3", [path.join(ROOT, "scripts/hooks/guard.py"), sub], {
    input: JSON.stringify(input),
    encoding: "utf8",
    env: { ...process.env, ...env },
  });

describe("Claude Code hooks (PAT-91)", () => {
  it("blocks a spec edit when no change is open, allows it inside changes/", () => {
    const root = tmp();
    fs.mkdirSync(path.join(root, "docs/spec/changes/archive"), { recursive: true });
    const env = { CLAUDE_PROJECT_DIR: root };
    const spec = hook(
      "pre-edit",
      { tool_input: { file_path: `${root}/docs/spec/model.md` } },
      env,
    );
    expect(spec.status).toBe(2);
    expect(spec.stderr).toContain("PRD-41");
    const inbox = hook(
      "pre-edit",
      { tool_input: { file_path: `${root}/docs/spec/changes/BACKLOG.md` } },
      env,
    );
    expect(inbox.status).toBe(0);
    fs.mkdirSync(path.join(root, "docs/spec/changes/2026-11-07-x"));
    expect(
      hook("pre-edit", { tool_input: { file_path: `${root}/docs/spec/model.md` } }, env)
        .status,
    ).toBe(0);
  });

  it("sends lint errors of an edited file back to Claude", () => {
    // The probe lives in a temp root with the real lint config, never in the repo's src/:
    // a test that walks src/ in parallel listed it, then failed to read it (ENOENT; RULES_LOG
    // 18 and 20 Dec).
    const root = tmp();
    fs.copyFileSync(
      path.join(ROOT, "eslint.config.mjs"),
      path.join(root, "eslint.config.mjs"),
    );
    for (const d of ["eslint", "node_modules"])
      fs.symlinkSync(path.join(ROOT, d), path.join(root, d));
    const file = path.join(root, "shells/web/src/features/zz-guard-probe.tsx");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'export const P = () => <input type="search" />;\n');
    const r = hook(
      "post-edit",
      { tool_input: { file_path: file } },
      { CLAUDE_PROJECT_DIR: root },
    );
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("lifeos/no-search-input");
    fs.rmSync(root, { recursive: true });
  }, 60_000);

  it("logs each run and refusal in fleet's one log, its id in the reason (W-228)", () => {
    const runs = path.join(path.dirname(LOG), "runs-test.tsv");
    const count = (check) =>
      fs.existsSync(runs)
        ? fs.readFileSync(runs, "utf8").split(`\t${check}\t`).length - 1
        : 0;
    const before = { guard: count("lifeos guard"), wait: count("lifeos ci_wait") };
    const push = (command) => hook("pre-push", { tool_input: { command } });
    expect(push("git status").stderr).toBe("");
    const refused = push("gh pr create --title x");
    const wait = spawnSync("python3", [path.join(ROOT, "scripts/hooks/ci_wait.py")], {
      input: JSON.stringify({ tool_input: { command: "gh pr checks 1 --watch" } }),
      encoding: "utf8",
    });
    expect(count("lifeos guard")).toBe(before.guard + 2);
    expect(count("lifeos ci_wait")).toBe(before.wait + 1);
    for (const [r, check, key] of [
      [refused, "lifeos guard", "pr-not-draft"],
      [wait, "lifeos ci_wait", "foreground-wait"],
    ]) {
      expect(r.status).toBe(2);
      const id = r.stderr.match(/\[alarm ([0-9a-f]{8})\]/)?.[1];
      expect(logged()).toContainEqual(expect.objectContaining({ id, check, key }));
    }
  });

  it("logs whether a Stop block was answered with work or with words (W-228)", () => {
    // no changed file in an empty root: the tests pass, and what followed the block is still logged
    const root = tmp();
    execFileSync("git", ["init", "-q", root]);
    const id = execFileSync(
      "python3",
      [
        "-c",
        'import sys; sys.path.insert(0, ".claude/hooks"); from checklog import alarm_id; print(alarm_id("lifeos guard", "stop-tests"))',
      ],
      { cwd: ROOT, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: root } },
    ).trim();
    const block = {
      type: "user",
      timestamp: "t1",
      message: { content: `x [alarm ${id}]` },
    };
    const work = { type: "assistant", message: { content: [{ type: "tool_use" }] } };
    const file = path.join(root, "t.jsonl");
    fs.writeFileSync(file, [block, work].map((r) => JSON.stringify(r)).join("\n"));
    hook(
      "stop",
      { stop_hook_active: true, transcript_path: file },
      { CLAUDE_PROJECT_DIR: root },
    );
    expect(logged()).toContainEqual(
      expect.objectContaining({ followed: id, how: "work" }),
    );
  });

  it("ignores files outside the v2 workspaces", () => {
    const r = hook("post-edit", {
      tool_input: { file_path: path.join(ROOT, "README.md") },
    });
    expect(r.status).toBe(0);
  });

  it("sees a push however it is typed, and checks the worktree it is in (RULES_LOG 22 Dec)", () => {
    const main = tmp();
    const git = (...a) => execFileSync("git", ["-C", main, ...a], { stdio: "ignore" });
    fs.mkdirSync(path.join(main, "scripts"));
    fs.writeFileSync(path.join(main, "scripts/check.py"), "");
    git("init", "-q");
    git("add", ".");
    git("-c", "user.name=t", "-c", "user.email=t@example.test", "commit", "-qm", "x");
    const side = path.join(main, "side");
    git("worktree", "add", "-q", side);
    fs.writeFileSync(path.join(side, "scripts/check.py"), "raise SystemExit(1)\n");
    const status = (command, cwd) =>
      hook("pre-push", { cwd, tool_input: { command } }, { CLAUDE_PROJECT_DIR: main })
        .status;
    // the logged cases: ten pushes from a worktree, none checked
    for (const command of [
      "git push",
      "git add . && timeout 60 git push -q 2>&1 | tail -2",
      "git add .; (timeout -k 5 100 git push -q origin b)",
      // unseen till 31 Dec: 88fb1cd4, 8a619376, 8924f344, each red in CI (W-282)
      "flock ~/.cache/x.lock git -c credential.helper= push https://x b 2>&1 | tail -4",
      "~/Projects/fleet/fleet.py heavy --minutes 30 git push https://x HEAD:b",
      "bash scripts/heavy.sh timeout 60 git push",
      `(bash -c "git -c credential.helper='!gh auth git-credential' push https://x HEAD:b; echo \\$?" > log 2>&1 &)`,
      "setsid zsh -c 'git push'",
      "bash <<'E'\ngit push\nE",
      "git \\\n  push",
      "git -c credential.helper='!gh auth git-credential' push https://x HEAD:b",
      "GIT_TRACE=1 git --no-pager push",
      "if true; then git push; fi",
    ])
      expect(status(command, side), command).toBe(2);
    expect(status(`git -C ${side} push`, main)).toBe(2);
    expect(status(`cd ${side} && git push`, main)).toBe(2);
    expect(status("git push", main)).toBe(0);
    expect(status(`git -C ${side} status; git push`, main)).toBe(0);
    for (const command of [
      "git log --grep push",
      'git commit -m "then push"',
      "git stash push",
      "timeout 5 echo git push",
      'git commit -m "flock the lane, then git push"',
      "flock x.lock git status",
      "bash -c 'git log --grep push'",
      "cat > say.md <<'E'\ngit push\nE",
    ])
      expect(status(command, side), command).toBe(0);
  }, 60_000);

  it("blocks a push while check.py has errors, and only a push", () => {
    const root = tmp();
    fs.mkdirSync(path.join(root, "scripts"));
    fs.writeFileSync(path.join(root, "scripts/check.py"), "raise SystemExit(1)\n");
    const env = { CLAUDE_PROJECT_DIR: root };
    const push = hook(
      "pre-push",
      { tool_input: { command: "git add . && git push" } },
      env,
    );
    expect(push.status).toBe(2);
    expect(push.stderr).toContain("check.py has errors");
    const said = { command: 'git commit -m "say git push in a message"' };
    expect(hook("pre-push", { tool_input: said }, env).status).toBe(0);
  });

  it("reads a command of 3.000 options in under 3 s, a push after them still seen (W-243)", () => {
    const root = tmp();
    fs.mkdirSync(path.join(root, "scripts"));
    fs.writeFileSync(path.join(root, "scripts/check.py"), "raise SystemExit(1)\n");
    const run = (command) =>
      spawnSync("python3", [path.join(ROOT, "scripts/hooks/guard.py"), "pre-push"], {
        input: JSON.stringify({ tool_input: { command } }),
        encoding: "utf8",
        env: { ...process.env, CLAUDE_PROJECT_DIR: root },
        timeout: 3000,
      }).status;
    // each option that could be read two ways, repeated: 25 of the first hung the hook
    for (const [before, option] of [
      ["git", "--no-pager"],
      ["git", "--a=b"],
      ["git", "-c"],
      ["git", "-C --x"],
      ["timeout", "-k"],
      ["timeout", "-k -s"],
    ]) {
      const many = `${before} ${`${option} `.repeat(3000)}`;
      expect(run(`${many}status`), `${option}, no push`).toBe(0);
      const end = before === "git" ? "push" : "5 git push";
      expect(run(many + end), `${option}, a push`).toBe(2);
    }
  }, 60_000);

  // A checkout whose push needs its tests, with a stand-in for npx (green, or red by `NPX`) and for
  // fleet: a turn at once, or one that never comes. Never the computer's real line.
  const pushed = ({ fleet, npx = "exit 0" }) => {
    const root = tmp();
    const put = (file, text) => {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text, { mode: 0o755 });
    };
    const log = path.join(root, "home/log");
    put(".gitignore", "home/\n.claude/\n");
    put("scripts/check.py", "");
    put("home/bin/npx", `#!/bin/sh\necho "npx $FLEET_SLOT $*" >> ${log}\n${npx}\n`);
    if (fleet)
      put(
        "home/Projects/fleet/fleet.py",
        `#!/bin/sh\necho "turn asked: $1 $2" >> ${log}\n${fleet}\n`,
      );
    const git = (...a) =>
      execFileSync("git", [
        "-C",
        root,
        "-c",
        "user.name=t",
        "-c",
        "user.email=t@t",
        ...a,
      ]);
    git("init", "-q");
    git("add", ".");
    git("commit", "-qm", "x");
    put("packages/core/src/a.ts", "export const a = 1;\n");
    const env = {
      ...process.env,
      HOME: path.join(root, "home"),
      FLEET_HOME: path.join(root, "home/Projects/fleet"),
      PATH: `${path.join(root, "home/bin")}:${process.env.PATH}`,
      CLAUDE_PROJECT_DIR: root,
    };
    delete env.FLEET_SLOT;
    // the hook, its times cut short where a test waits for them
    const push = (
      more = {},
      endsBy = 560,
      needs = 90,
      event = "pre_push",
      command = "git push",
    ) => {
      fs.writeFileSync(log, "");
      const r = spawnSync(
        "python3",
        [
          "-c",
          "import importlib.util,sys;s=importlib.util.spec_from_file_location('g',sys.argv[1]);" +
            "g=importlib.util.module_from_spec(s);s.loader.exec_module(g);" +
            "g.ENDS_BY,g.NEEDS=map(int,sys.argv[2:4]);" +
            "sys.exit(getattr(g,sys.argv[4])({'tool_input':{'command':sys.argv[5]}}))",
          path.join(ROOT, "scripts/hooks/guard.py"),
          String(endsBy),
          String(needs),
          event,
          command,
        ],
        { encoding: "utf8", env: { ...env, ...more } },
      );
      const did = fs.readFileSync(log, "utf8").trim().split("\n").filter(Boolean);
      return { ...r, did };
    };
    return { root, put, push };
  };
  const GIVES = 'shift 3\nFLEET_SLOT=heavy exec "$@"';
  // a child that stays, seen by the folder in its words
  const STAYS = 'python3 -c "import time; time.sleep(60)" "$HOME" & wait';
  const left = (root) =>
    spawnSync("pgrep", ["-af", root], { encoding: "utf8" }).stdout.trim();

  it("a push runs its tests in a turn of fleet's, and asks none once they passed (W-282)", () => {
    const { put, push } = pushed({ fleet: GIVES });
    const first = push();
    expect(first.status, first.stderr).toBe(0);
    expect(first.did[0]).toBe("turn asked: heavy --minutes");
    expect(first.did[1]).toMatch(
      /^npx heavy --no-install vitest related .*maxWorkers=[123] /,
    );
    expect(first.did[2]).toBe("npx heavy --no-install tsc --noEmit");
    const again = push();
    expect([again.status, again.did]).toEqual([0, []]);
    // another text: the stamp is of the old one
    put("packages/core/src/a.ts", "export const a = 2;\n");
    expect(push().did).toHaveLength(3);
  }, 30_000);

  it("once the code passed, a note alone runs the tests that name it; code or a table runs all", () => {
    const { root, put, push } = pushed({ fleet: GIVES });
    const ran = () => push().did.filter((l) => l.startsWith("npx"));
    const related = (did) => did.filter((l) => l.includes("vitest related")).length;
    const note = "docs/spec/changes/2099-01-01-x/note-a.md";
    put(note, "one\n");
    expect(related(ran())).toBe(1);
    put(note, "two\n");
    expect(ran()).toEqual([]);
    put("packages/core/src/b.test.mjs", 'read("note-a.md");\n'); // a file of code: all of it
    execFileSync("git", ["-C", root, "add", "packages"]);
    expect(related(ran())).toBe(1);
    put(note, "three\n");
    const named = ran();
    expect([named.length, related(named)]).toEqual([1, 0]);
    expect(named[0]).toMatch(/vitest run .* packages\/core\/src\/b\.test\.mjs$/);
    put("docs/spec/orca/objects.md", "| a |\n"); // a test may make this name
    expect(related(ran())).toBe(1);
    // a red one is asked again, whole
    put("packages/core/src/a.ts", "export const a = 3;\n");
    put("home/bin/npx", "#!/bin/sh\nexit 1\n");
    expect(push().status).toBe(2);
    put(note, "four\n");
    expect(push().status).toBe(2);
  }, 30_000);

  it("a push whose turn does not come is refused, says the command, leaves nothing running (W-282)", () => {
    const { root, push } = pushed({ fleet: STAYS });
    const r = push({}, 5, 2);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("no turn for the checks");
    expect(r.stderr).toMatch(/fleet\.py heavy --minutes 30 \S*python\S* \S+\.py checks/);
    expect(r.did).toEqual(["turn asked: heavy --minutes"]);
    expect(left(root)).toBe("");
  }, 30_000);

  it("a push whose checks started and do not end in time is refused, and they are ended (W-282)", () => {
    const { root, push } = pushed({ fleet: GIVES, npx: STAYS });
    const r = push({}, 5, 2);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("the checks were stopped after");
    expect(r.did).toHaveLength(2);
    expect(left(root)).toBe("");
  }, 30_000);

  it("a red test inside the turn refuses the push with its text, and is not kept as passed", () => {
    const { push } = pushed({
      fleet: GIVES,
      npx: "echo 'FAIL a.test.ts > adds'; exit 1",
    });
    for (const r of [push(), push()]) {
      expect(r.status).toBe(2);
      expect(r.stderr).toContain("related tests or typecheck fail");
      expect(r.stderr).toContain("FAIL a.test.ts > adds");
      expect(r.did[0]).toBe("turn asked: heavy --minutes");
    }
  }, 30_000);

  it("inside a turn already it asks no second one; with no fleet the checks still run (W-282)", () => {
    const inside = pushed({ fleet: "exit 9" }).push({ FLEET_SLOT: "heavy" });
    expect(inside.status, inside.stderr).toBe(0);
    expect(inside.did.map((l) => l.split(" ")[3])).toEqual(["vitest", "tsc"]);
    const alone = pushed({}).push();
    expect(alone.status, alone.stderr).toBe(0);
    expect(alone.did).toHaveLength(2);
    expect(pushed({ npx: "exit 1" }).push().status).toBe(2);
  }, 30_000);

  it("a turn that ended with no checks done is no pass (fleet's 75, a kill for memory)", () => {
    for (const fleet of ["exit 75", "exit 137", "exit 0"]) {
      const r = pushed({ fleet }).push();
      expect(r.status, fleet).toBe(2);
      expect(r.stderr).toContain("did not run to their end");
      const stop = pushed({ fleet }).push({}, 560, 90, "stop"); // the stop says it and goes on
      expect([stop.status, stop.stdout]).toEqual([
        0,
        expect.stringContaining("Not checked at this stop"),
      ]);
    }
  }, 30_000);

  it("scripts/heavy.sh is fleet's turn, and the job alone where fleet is not", () => {
    const home = tmp();
    const heavy = () =>
      spawnSync("bash", [path.join(ROOT, "scripts/heavy.sh"), "echo", "a b"], {
        encoding: "utf8",
        env: { ...process.env, FLEET_HOME: home },
      }).stdout.trim();
    expect(heavy()).toBe("a b");
    fs.writeFileSync(path.join(home, "fleet.py"), '#!/bin/sh\necho "$# $*"\n', {
      mode: 0o755,
    });
    expect(heavy()).toBe("3 heavy echo a b");
  });

  it("blocks a sed -i substitution with no address and no count of one (P-039)", () => {
    const env = { CLAUDE_PROJECT_DIR: tmp() };
    const run = (command) => hook("pre-push", { tool_input: { command } }, env).status;
    // the logged case, 1 Dec: grep -c printed 2 and && went on
    expect(run("grep -c 'w(15' f.ts && sed -i 's/w(15/w(10/' f.ts")).toBe(2);
    expect(run("sed -i 's/a/b/' f.ts")).toBe(2);
    expect(run("sed -i '345s/a/b/' f.ts")).toBe(0);
    expect(run("sed -i '20{/x/d}' f.ts")).toBe(0);
    expect(run("[ $(grep -c a f.ts) = 1 ] && sed -i 's/a/b/' f.ts")).toBe(0);
    expect(run("sed -n 's/a/b/p' f.ts")).toBe(0);
    expect(run("cat > x.sh <<'E'\nsed -i 's/a/b/' f\nE\necho ok")).toBe(0);
  });

  it("blocks a PR opened without --draft (one draft PR a session, 1 Dec)", () => {
    const env = { CLAUDE_PROJECT_DIR: tmp() };
    const run = (command) => hook("pre-push", { tool_input: { command } }, env).status;
    // the logged case: 12 PRs on 1 Dec, each opened ready
    expect(run('gh pr create --base main --title "W-28" --body-file b.md')).toBe(2);
    expect(run("cd x && gh pr create --title t --body b")).toBe(2);
    expect(run("gh pr create --draft --base main --title t --body b")).toBe(0);
    expect(run("gh pr ready 439")).toBe(0);
    expect(run("cat > n.md <<'E'\ngh pr create\nE\necho ok")).toBe(0);
  });

  it("no longer blocks a reply on its words about CI or a merge (tune-rules 1 (a), 19 Dec)", () => {
    const env = { CLAUDE_PROJECT_DIR: tmp() };
    const said = (m) => hook("stop", { last_assistant_message: m }, env).stdout;
    expect(said("Pushed. I will write the docs once CI finishes.")).toBe("");
    expect(
      said("New chat: no, because #438 isn't merged yet and this chat is watching it."),
    ).toBe("");
  });

  it("runs the tests that name a changed file in their text, deleted ones too (RULES_LOG 14 Dec)", () => {
    const named = (paths) =>
      JSON.parse(
        execFileSync(
          "python3",
          [
            "-c",
            "import importlib.util,json,sys;s=importlib.util.spec_from_file_location('g',sys.argv[1]);" +
              "g=importlib.util.module_from_spec(s);s.loader.exec_module(g);" +
              "print(json.dumps(g.text_tests(json.loads(sys.argv[2]))))",
            path.join(ROOT, "scripts/hooks/guard.py"),
            JSON.stringify(paths),
          ],
          { encoding: "utf8" },
        ),
      );
    // the logged case: a workflow renamed; this file reads it by its name
    expect(named([".github/workflows/migrate.yml"])).toContain("scripts/guards.test.mjs");
    expect(named(["packages/kit/styles/kit.css"])).toContain(
      "packages/kit/src/controls.test.ts",
    );
    // a generic file name alone names nothing (the path built in parts: this file would name it)
    expect(named(["nowhere" + "/index.ts"])).toEqual([]);
  });

  it("refuses a push whose files the guard cannot read before it goes (W-282)", () => {
    const { root, push } = pushed({});
    const other = path.join(root, "../", path.basename(root) + "-other");
    execFileSync("git", ["-C", root, "worktree", "add", "-q", other], {
      stdio: "ignore",
    });
    const said = (command) => push({}, 560, 90, "pre_push", command).stderr;
    // ca6dfa2e, 3ba8b8a9, 59c786b6: the merge or the edit in the call that pushed it
    for (const first of [
      'git commit -qam "x" && ',
      "git merge origin/main; git status; ",
      "git -c user.name=t cherry-pick abc\n",
    ])
      expect(said(`${first}git push`), first).toContain("changes the commit");
    // 33f9a44a: a loop over checkouts, the main one read in their place
    for (const command of [
      `for b in a b; do cd ~/x/dl-$b; git push; done`,
      `cd ${root}/nowhere && git push`,
      `cd ${root} && git push; cd ${other} && git push`,
    ])
      expect(said(command), command).toContain("which checkout");
    // told: a name given in the call, a folder that stays, git's words that move nothing
    for (const command of [
      `W=${root}; cd $W && git push`,
      `cd "${root}"; git push`,
      `cd $NOWHERE; cd ${root}; git push`,
      `cd "$(git rev-parse --show-toplevel)" && git push`,
      "git fetch -q; git merge-base HEAD x; git push; git merge x",
    ])
      expect(said(command), command).toBe("");
    fs.rmSync(other, { recursive: true });
  }, 60_000);

  it("a worktree's push is judged by the worktree's own guard (d301596f, W-282)", () => {
    const { root, put } = pushed({});
    const side = path.join(root, "side");
    execFileSync("git", ["-C", root, "worktree", "add", "-q", side], { stdio: "ignore" });
    put(
      "side/scripts/hooks/guard.py",
      "import sys\nprint(sys.argv[1], sys.stdin.read())\nsys.exit(7)\n",
    );
    const at = (cwd, command = "git push") =>
      hook("pre-push", { cwd, tool_input: { command } }, { CLAUDE_PROJECT_DIR: root });
    expect(at(side)).toMatchObject({
      status: 7,
      stdout: expect.stringMatching(/^pre-push .*"git push"/),
    });
    expect(at(side, "git status").status).toBe(0);
    expect(at(root, "git status").status).toBe(0);
  }, 30_000);

  // the list the guard runs, read as it reads it
  const wholeRepo = (root) =>
    JSON.parse(
      execFileSync(
        "python3",
        [
          "-c",
          "import importlib.util,json,sys;s=importlib.util.spec_from_file_location('g',sys.argv[1]);" +
            "g=importlib.util.module_from_spec(s);s.loader.exec_module(g);" +
            "print(json.dumps([' '.join(c) for c in g.whole_repo()]))",
          path.join(ROOT, "scripts/hooks/guard.py"),
        ],
        { encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: root } },
      ),
    ).map((c) => c.replace("npx --no-install ", ""));

  it("runs every part of `npm run lint` before a push (RULES_LOG 15 Dec)", () => {
    const parts = wholeRepo(ROOT);
    const lint = JSON.parse(
      fs.readFileSync(path.join(ROOT, "package.json"), "utf8"),
    ).scripts.lint.split(" && ");
    expect(lint.filter((p) => !parts.includes(p))).toEqual([]);
    // the logged case: #578 red on `tsx scripts/rename/left.ts --check`, never run before the push
    expect(parts).toContain("tsx scripts/rename/left.ts --check");
    // 22 Dec: a new reader with no kind, red in CI's reads.test.mjs only
    expect(parts).toContain("node scripts/reads.mjs");
    // 26 Dec (#759, and two reds of 24 Dec): whole-repo tests no changed file's import leads to
    expect(parts).toContain("node scripts/old-forms.mjs");
    const tests = parts.find((c) => c.startsWith("vitest run "));
    expect(tests).toContain("shells/web/src/i18n/glossary.test.ts");
    expect(tests).toContain("scripts/client-weight.test.mjs");
    // CI's static job is these and the typecheck: a step added there is added to the guard
    const ci = fs.readFileSync(path.join(ROOT, ".github/workflows/ci.yml"), "utf8");
    const job = ci.slice(ci.indexOf("  static:"), ci.indexOf("  test:"));
    expect([...job.matchAll(/run: (.+)/g)].map((m) => m[1])).toEqual([
      "npm ci",
      "python3 scripts/check.py",
      "npm run typecheck",
      "npm run lint",
    ]);
  });

  it("`checks` fails on every whole-repo part the push refuses (W-282)", () => {
    const { root, put, push } = pushed({});
    const lint = ["one", "two"].map((p) => `node scripts/${p}.mjs`);
    put("package.json", JSON.stringify({ scripts: { lint: lint.join(" && ") } }));
    const parts = ["scripts/one.mjs", "scripts/two.mjs", "scripts/reads.mjs"];
    for (const p of parts) put(p, "");
    expect(wholeRepo(root)).toEqual([...lint, "node scripts/reads.mjs"]);
    const run = () => push({ GUARD_BEGUN: "" }, 560, 90, "checks");
    const green = run();
    expect(green.status, green.stdout + green.stderr).toBe(0);
    for (const p of [...parts, "scripts/check.py"]) {
      const red = p.endsWith(".py")
        ? 'print("[ERROR] no such ID"); raise SystemExit(1)'
        : 'console.log("no such ID"); process.exit(1)';
      put(p, red);
      const [mine, pushs] = [run(), push()];
      expect([mine.status, pushs.status], p).toEqual([1, 2]);
      expect(mine.stdout, p).toContain("no such ID");
      put(p, "");
    }
    // every fault in one go (1 Jan: nine pushes refused one fault at a time)
    put("scripts/check.py", 'print("[ERROR] no such ID"); raise SystemExit(1)');
    for (const p of parts) put(p, `console.log("red ${p}"); process.exit(1)`);
    put("packages/core/src/a.ts", "export const a = 9;\n");
    put("home/bin/npx", '#!/bin/sh\necho "red $2"; exit 1\n');
    for (const said of [run().stdout, push().stderr])
      for (const fault of ["no such ID", ...parts, "vitest", "tsc"])
        expect(said, fault).toContain(fault.startsWith("no") ? fault : `red ${fault}`);
    put("home/bin/npx", `#!/bin/sh\necho "npx $*" >> ${root}/home/log\n`);
    for (const p of [...parts, "scripts/check.py"]) put(p, "");
    // asked by the push, which has just run them: the big checks alone
    put("scripts/one.mjs", "process.exit(1)");
    put("packages/core/src/a.ts", "export const a = 3;\n");
    const asked = push({ GUARD_BEGUN: path.join(root, "home/begun") }, 560, 90, "checks");
    expect([asked.status, asked.did.length]).toEqual([0, 2]);
  }, 60_000);

  it("weighs the pages before a push that changed what the browser gets, and no other (26 Dec)", () => {
    const code = `
import importlib.util, sys, tempfile
from pathlib import Path
s = importlib.util.spec_from_file_location("g", sys.argv[1])
g = importlib.util.module_from_spec(s); s.loader.exec_module(g)
g.ROOT = Path(tempfile.mkdtemp()); g.STATE = g.ROOT / "state"
ran, red = [], ""
def run(cmd, cwd, timeout=300):
    line = " ".join(cmd); ran.append(line)
    return (1, "/x: 384.1 KB") if red and red in line else (0, "")
g.run = run
def put(p, text):
    (g.ROOT / p).parent.mkdir(parents=True, exist_ok=True); (g.ROOT / p).write_text(text)
put("scripts/push-weight.mjs", "")
def push(*paths):
    ran.clear(); g.changed_paths = lambda: list(paths)
    said = g.weight_check()
    return " + ".join(ran) + (" | " + " ".join(said).replace("\\n", " ") if said else "")
page = "shells/web/src/features/day/a.tsx"
put(page, "1")
print(push("docs/spec/changes/BACKLOG.md", "scripts/check.py"))
print(push("packages/core/src/energy/day.ts"))
print(push("shells/web/src/features/day/a.test.ts", "packages/kit/styles/kit.css"))
red = "push-weight"
print(push(page))
print(push(page))  # a red one is not kept as passed
red = "build"
print(push(page))
red = ""
print(push(page))
print(push(page, "docs/x.md"))  # passed: only its text changed since
put(page, "2")
print(push(page))`;
    const r = spawnSync(
      "python3",
      ["-c", code, path.join(ROOT, "scripts/hooks/guard.py")],
      { encoding: "utf8" },
    );
    const both = "npm run build + node scripts/push-weight.mjs";
    const out = r.stdout.replace(/\n$/, "").split("\n");
    expect(out.slice(0, 3), r.stderr).toEqual(["", "", ""]);
    expect(out[3]).toContain(`${both} | `);
    expect(out[3]).toContain("/x: 384.1 KB");
    expect(out[4]).toBe(out[3]);
    expect(out[5]).toMatch(/^npm run build \| /);
    expect(out.slice(6)).toEqual([both, "", both]);
  });

  it("reads a desktop's weight as CI will: 383.2 KB here were 384.1 there (9812f036)", () => {
    // the real case: CI refused the Library over 384, the desktop's own passed, 0.8 under it;
    // the limit has come down since, and CI's part is a share: each is put at the same share of today's
    const most = MOST.find(([is]) => is.test("/[area]/elenco"))[1];
    const was = (kb) => [{ page: "/[area]/elenco", packed: (kb / 384) * most }];
    const [red] = over(was(383.2));
    expect(((red.packed / most) * 384).toFixed(1)).toBe("384.1");
    expect(over(was(382.3))).toEqual([]); // main the same day, 383.2 in CI
  });

  it("holds a turn that drew for the user and did not say of what (W-207)", () => {
    const dir = tmp();
    const log = path.join(dir, "t.jsonl");
    fs.writeFileSync(
      log,
      '{"timestamp":"2026-12-26T08:00:00.000Z","text":"cp x ~/y from-lifeos/mine/index.html"}\n',
    );
    for (const d of ["mine", "another"]) {
      fs.mkdirSync(path.join(dir, d));
      fs.writeFileSync(path.join(dir, d, "index.html"), "<p>");
    }
    const out = execFileSync(
      "python3",
      [
        "-c",
        "import importlib.util,json,sys;s=importlib.util.spec_from_file_location('g',sys.argv[1]);" +
          "g=importlib.util.module_from_spec(s);s.loader.exec_module(g);" +
          "print(json.dumps(g.drawings({'transcript_path':sys.argv[2]})))",
        path.join(ROOT, "scripts/hooks/guard.py"),
        log,
      ],
      {
        encoding: "utf8",
        env: { ...process.env, CLAUDE_PROJECT_DIR: ROOT, LIFEOS_DRAWINGS: dir },
      },
    );
    const said = JSON.parse(out);
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("mine/reuse.md is not there");
  });

  it("is wired in .claude/settings.json for each event", () => {
    const s = JSON.parse(
      fs.readFileSync(path.join(ROOT, ".claude/settings.json"), "utf8"),
    );
    const commands = (e) =>
      s.hooks[e].flatMap((m) => m.hooks.map((h) => h.command)).join(" ");
    expect(commands("SessionStart")).toContain("scripts/map.mjs"); // the map is not in git
    expect(commands("PreToolUse")).toContain('guard.py" pre-edit');
    expect(commands("PreToolUse")).toContain('guard.py" pre-push');
    expect(commands("PostToolUse")).toContain('guard.py" post-edit');
    expect(commands("Stop")).toContain('guard.py" stop');
    expect(commands("UserPromptSubmit")).toContain('guard.py" prompt');
  });
});

describe("skills (PAT-92)", () => {
  it("change, verify and audit exist with their frontmatter; dossier and compress are gone", () => {
    for (const name of ["change", "verify", "audit", "adr", "retro"]) {
      const md = fs.readFileSync(
        path.join(ROOT, `.claude/skills/${name}/SKILL.md`),
        "utf8",
      );
      expect(md).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: .+\\n---`));
    }
    for (const gone of ["dossier", "compress"])
      expect(fs.existsSync(path.join(ROOT, `.claude/skills/${gone}`))).toBe(false);
  });
});

describe("the state is read, never a word near it (W-282)", () => {
  const put = (root, file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  /** The questions the start note says wait for the user, of a made-up backlog. */
  const due = (needs, done = "") => {
    const root = tmp();
    const hook = "scripts/hooks/spec_reminder.py";
    put(root, hook, fs.readFileSync(path.join(ROOT, hook), "utf8"));
    put(
      root,
      "docs/spec/changes/BACKLOG.md",
      `## Needs you\n${needs}\n## Done\n${done}\n`,
    );
    const out = execFileSync("python3", [path.join(root, hook)], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, HOME: root },
    });
    const text = JSON.parse(out).hookSpecificOutput.additionalContext;
    return /DUE: his answer on (.*?) —/.exec(text)?.[1] ?? "";
  };

  it("a question is settled by a head's or a mark's own id, not by a line that names it", () => {
    const asked = "- **Q-8** one\n- **Q-9** two";
    expect(
      due(asked, "- **Q-8** — 18 Dec: taken, and Q-9 (a) was refused before it"),
    ).toBe("Q-9");
    expect(due(asked, "- **Q-8** (to Done 18 Dec) x\n- **Q-9** — 18 Dec x")).toBe("");
  });
  it("each mark of a line settles its question, not the first alone", () => {
    const marks = "**Answered 4 Dec:** Q-8 (a) · **Answered 5 Dec:** Q-9 (b), not Q-7";
    expect(due(`- **Q-7** · **Q-8** · **Q-9**\n  ${marks}`)).toBe("Q-7");
  });

  /** What check.py says of the premises of a made-up change, and of its backlog. */
  const premises = (text, backlog = "") => {
    const root = tmp();
    const change = "docs/spec/changes/2026-12-30-x/proposal.md";
    put(root, "docs/spec/orca/README.md", "");
    put(root, "packages/core/src/day/read.ts", "");
    put(root, "shells/web/src/app/(app)/oggi/[[...day]]/actions.ts", "");
    put(root, "scripts/reads.mjs", "");
    put(root, change, `**Premises checked:** § below.\n\n## Premises checked\n${text}\n`);
    put(root, "docs/spec/changes/BACKLOG.md", `## Needs you\n${backlog}\n`);
    const run = `import sys; from pathlib import Path; sys.path.insert(0, "scripts"); import check
r = Path(sys.argv[1]); print(*(f[3] for f in check.check_orca(r, {}) if "remises checked»" in f[3] or "yc" in f[3]), sep="\\n")`;
    const out = execFileSync("python3", ["-c", run, root], {
      cwd: ROOT,
      encoding: "utf8",
    });
    return out.trim();
  };

  it("a premise's file is there: a name typed is not a file", () => {
    expect(premises("1. so: `nothing.ts`")).toContain("no code file that is there");
    expect(premises("1. so: `core/day/read.ts:4`, `core/day/gone.ts:9`")).toMatch(
      /^«Premises checked» cites `core\/day\/gone.ts`: no such file[^\n]*$/,
    );
    for (const there of [
      "`read.ts:11–12`",
      "`core/day/read.ts` `readDay()`",
      "`oggi/[[...day]]/actions.ts:3`",
      "`node scripts/reads.mjs --list` and `~/Projects/LIFEOS/review/x/count.py`",
    ])
      expect(premises(`1. so: ${there}`), there).toBe("");
  });
  it("a delta row cites its cell in every change folder, not in the last alone", () => {
    const root = tmp();
    put(root, "docs/spec/orca/README.md", "");
    put(root, "docs/spec/changes/BACKLOG.md", "");
    put(root, "docs/spec/changes/2026-12-29-a/delta.md", "- **PAT-1** no cell\n");
    put(root, "docs/spec/changes/2026-12-30-b/delta.md", "- **PAT-2** Z3\n");
    const run = `import sys; from pathlib import Path; sys.path.insert(0, "scripts"); import check
print(*(f[1] for f in check.check_orca(Path(sys.argv[1]), {}) if "a delta row" in f[3]))`;
    const out = execFileSync("python3", ["-c", run, root], {
      cwd: ROOT,
      encoding: "utf8",
    });
    expect(out.trim()).toBe("docs/spec/changes/2026-12-29-a/delta.md");
  });
  it("a pick held back from «yc» is judged by a reader, not by one sentence", () => {
    const line = "- **W-1** his data go with the model, so «yc» does not take it";
    expect(premises("`read.ts`", line)).toBe("");
  });
});

describe("«built» needs a test that cites the ID (PRD-42)", () => {
  const probe = (root) =>
    execFileSync(
      "python3",
      [
        "-c",
        `import importlib.util,json,sys
from pathlib import Path
s=importlib.util.spec_from_file_location("c", ${JSON.stringify(path.join(ROOT, "scripts/check.py"))}); c=importlib.util.module_from_spec(s); s.loader.exec_module(c)
print(json.dumps([m for (_,_,_,m) in c.check_built_needs_a_test(Path(sys.argv[1]), {})]))`,
        root,
      ],
      { encoding: "utf8" },
    );
  const fixture = (testCites, untested = "") => {
    const root = tmp();
    fs.mkdirSync(path.join(root, "docs/spec"), { recursive: true });
    fs.mkdirSync(path.join(root, "packages/core/src"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "docs/spec/product.md"),
      "- **PRD-90** A rule. — Today: built.\n- **PRD-91** Another. — Today: not built.\n",
    );
    fs.writeFileSync(path.join(root, "packages/core/src/x.test.ts"), `// ${testCites}\n`);
    fs.writeFileSync(path.join(root, "docs/spec/untested.txt"), untested);
    return JSON.parse(probe(root));
  };

  it("fails a built requirement no test cites; a citing test or the baseline lets it pass", () => {
    expect(fixture("nothing")).toEqual([
      expect.stringContaining("PRD-90 is «built» but no test"),
    ]);
    expect(fixture("PRD-90")).toEqual([]);
    expect(fixture("nothing", "PRD-90\n")).toEqual([]);
  });

  it("the baseline may only shrink: a tested or unbuilt ID must leave it", () => {
    expect(fixture("PRD-90", "PRD-90\n")).toEqual([
      expect.stringContaining("has a test now"),
    ]);
    expect(fixture("PRD-90", "PRD-91\n")).toEqual([
      expect.stringContaining("not a «built» requirement"),
    ]);
  });
});

describe("the copy-paste detector (PRD-53)", () => {
  const now = JSON.parse(
    fs.readFileSync(path.join(ROOT, "scripts/cpd-baseline.json"), "utf8"),
  );
  const run = (duplicatedLines) => {
    const file = path.join(tmp(), "baseline.json");
    fs.writeFileSync(file, JSON.stringify({ ...now, duplicatedLines }));
    return spawnSync("node", [path.join(ROOT, "scripts/cpd.mjs")], {
      encoding: "utf8",
      env: { ...process.env, CPD_BASELINE: file },
    });
  };

  it("fails when duplication rises above the baseline, and when a drop is not written down", () => {
    const rise = run(now.duplicatedLines - 1);
    expect(rise.status).toBe(1);
    expect(rise.stderr).toContain("A shape used a third time becomes a kit piece");
    const drop = run(now.duplicatedLines + 1);
    expect(drop.status).toBe(1);
    expect(drop.stderr).toContain("--save");
    expect(run(now.duplicatedLines).status).toBe(0);
  }, 60_000);
});

describe("one app at the root (DT-42)", () => {
  it("v1 is gone: no apps/ workspace, the app's code and migrations at the root", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    expect(pkg.workspaces).toEqual(["packages/*", "shells/*"]); // core, kit; the web shell (step 2)
    expect(fs.existsSync(path.join(ROOT, "apps"))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, "shells/web/src/app/(app)/layout.tsx"))).toBe(
      true,
    );
    // v1's own migrate.yml left on 6 Nov; the name is the app's job since 14 Dec (Q-529 (a))
    expect(fs.existsSync(path.join(ROOT, ".github/workflows/migrate-v2.yml"))).toBe(
      false,
    );
    expect(
      fs.readFileSync(path.join(ROOT, ".github/workflows/migrate.yml"), "utf8"),
    ).toContain("environment: prod");
    const sqls = fs
      .readdirSync(path.join(ROOT, "drizzle"))
      .filter((f) => f.endsWith(".sql"));
    expect(sqls.length).toBeGreaterThan(0);
  });

  it("backs up the app's database and nothing else (DT-34)", () => {
    const backup = fs.readFileSync(
      path.join(ROOT, ".github/workflows/backup.yml"),
      "utf8",
    );
    expect(backup).toContain("environment: prod"); // `v2` until 14 Dec (Q-529 (a))
    expect(backup).not.toContain("V2_DATABASE_URL_DIRECT");
    expect(backup).not.toContain("purge-trash");
  });
});

describe("the floor's ledger covers everything (floors.md, W-185, W-186)", () => {
  const findings = (rows, unmeasuredMax = 0) => {
    const root = tmp();
    fs.mkdirSync(path.join(root, "shells/web/src/app/(app)/oggi"), { recursive: true });
    fs.mkdirSync(path.join(root, "scripts"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "shells/web/src/app/(app)/oggi/page.tsx"),
      "export default 1;\n",
    );
    fs.writeFileSync(
      path.join(root, "shells/web/src/app/(app)/oggi/actions.ts"),
      '"use server";\nexport async function addWater() {}\nexport const setTime = action(1);\n',
    );
    fs.writeFileSync(
      path.join(root, "scripts/floors.json"),
      JSON.stringify({ unmeasured_max: unmeasuredMax, bounds: { b: "P1 … So …" }, rows }),
    );
    return JSON.parse(
      execFileSync(
        "python3",
        [
          "-c",
          `import json,sys
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "scripts"))})
import floors
print(json.dumps([m for (_,_,_,m) in floors.check(Path(sys.argv[1]))]))`,
          root,
        ],
        { encoding: "utf8" },
      ),
    );
  };
  const water = "action:shells/web/src/app/(app)/oggi/actions.ts#addWater";
  const time = "action:shells/web/src/app/(app)/oggi/actions.ts#setTime";
  const open = { state: "open", now: "9 ms", bound: "b", by: "x.py", next: "a cut" };

  it("passes when the page and both actions have a row", () => {
    expect(findings({ "page:/oggi": open, [water]: open, [time]: open })).toEqual([]);
  });

  it("fails an action with no row, and a row whose item is gone", () => {
    const out = findings({ "page:/oggi": open, [water]: open, "page:/gone": open });
    expect(out.some((m) => m.includes(`${time} has no floor row`))).toBe(true);
    expect(out.some((m) => m.includes("page:/gone is no longer in the code"))).toBe(true);
  });

  it("fails a gap closed by Claude's pick, a bound not written, a number missing", () => {
    const out = findings({
      "page:/oggi": { ...open, state: "his choice" },
      [water]: { ...open, bound: "nowhere" },
      [time]: { state: "none", bound: "b", by: "x.py" },
    });
    expect(out.some((m) => m.includes("«his choice» says no `q`"))).toBe(true);
    expect(out.some((m) => m.includes("bound 'nowhere' is not written"))).toBe(true);
    expect(out.some((m) => m.includes("«none» says no `now`"))).toBe(true);
  });

  /** A made-up repo with the script in it. */
  const repo = () => {
    const root = tmp();
    const put = (file, text) => {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    };
    const git = (...args) =>
      execFileSync(
        "git",
        ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", ...args],
        {
          encoding: "utf8",
        },
      ).trim();
    git("init", "-q");
    const commit = () => {
      git("add", "-A");
      git("commit", "-qm", "x", "--no-verify");
      return git("rev-parse", "--short", "HEAD");
    };
    put(
      "scripts/floors.py",
      fs.readFileSync(path.join(ROOT, "scripts/floors.py"), "utf8"),
    );
    const stale = () =>
      execFileSync("python3", [path.join(root, "scripts/floors.py"), "--stale"], {
        encoding: "utf8",
      });
    /** Which rows were measured on which commit. */
    const measured = (at) => {
      const shas = Object.keys(at);
      put(
        "scripts/floors.json",
        JSON.stringify({
          runs: Object.fromEntries(shas.map((sha) => [sha, `code ${sha}, a build`])),
          rows: Object.fromEntries(
            shas.flatMap((sha) =>
              at[sha].map((key) => [key, { ...open, by: `run \`${sha}\`` }]),
            ),
          ),
        }),
      );
    };
    return { put, commit, measured, stale };
  };

  it("marks a row stale when a file it runs through changed after its number (W-242)", () => {
    const { put, commit, measured, stale } = repo();
    put(
      "shells/web/src/app/(app)/oggi/page.tsx",
      'import {\n  a,\n} from "@lifeos/core/a";\nimport type { T } from "@lifeos/core/t";\n',
    );
    put("shells/web/src/app/(app)/piano/page.tsx", "export default 1;\n");
    put("packages/core/src/a.ts", 'export * from "./deep";\n');
    put("packages/core/src/deep.ts", "export const a = 1;\n");
    put("packages/core/src/t.ts", "export type T = 1;\n");
    const sha = commit();
    measured({ [sha]: ["page:/oggi", "page:/piano"] });
    put("packages/core/src/t.ts", "export type T = 2;\n"); // a type: nothing runs through it
    commit();
    expect(stale()).toContain("0 stale");
    put("packages/core/src/deep.ts", "export const a = 2;\n");
    const changed = commit();
    put("packages/core/src/deep.ts", "export const a = 3;\n");
    commit();
    expect(stale()).toContain(`page:/oggi: stale since ${changed} (1 of its files)`);
    expect(stale()).toContain("1 stale");
  });

  it("marks a row for its own change, and says once what many rows share (W-282 (11))", () => {
    const { put, commit, measured, stale } = repo();
    const acts = "shells/web/src/app/(app)/oggi/actions.ts";
    const action = (name, body = "") =>
      `export async function ${name}() {\n  return door.write(${body});\n}\n`;
    const names = Array.from({ length: 21 }, (_, i) => `act${i}`);
    const file = (own = "") =>
      `"use server";\nimport * as door from "@lifeos/core/door";\n` +
      names.map((n, i) => action(n, i === 0 ? own : "")).join("");
    const door = (n, other = 1) =>
      `export const write = () => ${n};\nexport const other = () => ${other};\n`;
    put(acts, file());
    put("packages/core/src/door.ts", door(1));
    const keys = names.map((n) => `action:${acts}#${n}`);
    const first = commit();
    measured({ [first]: keys });

    // a comment, a line's shape, a part of the same file no row runs: nothing to measure again
    put(acts, `${file()}// a word more\n`);
    put("packages/core/src/door.ts", door(1, 2).replace("() => 1", "() =>\n  1"));
    commit();
    expect(stale()).toContain("0 stale");
    expect(stale()).toContain("0 shared files");

    // the shared part alone: said once with its rows, none of them marked
    put("packages/core/src/door.ts", door(2, 2));
    const shared = commit();
    const said = `shared: packages/core/src/door.ts: changed since ${shared}, 21 rows`;
    expect(stale().split(said)).toHaveLength(2);
    expect(stale()).toContain("0 stale");

    // one action's own lines: that row, not the 20 others of its file; the shared part still said
    put(acts, file('"own"'));
    const own = commit();
    expect(stale()).toContain(`${keys[0]}: stale since ${own} (1 of its files)`);
    expect(stale()).toContain("1 stale");
    expect(stale()).toContain(said);

    // all but the last measured again: the shared part makes one row old, so it marks it
    measured({ [own]: keys.slice(0, 20), [first]: keys.slice(20) });
    expect(stale()).toContain(`${keys[20]}: stale since ${shared} (1 of its files)`);
    expect(stale()).toContain("1 stale");
    expect(stale()).toContain("0 shared files");
  });

  it("fails a new unmeasured row over the ledger's count", () => {
    const rows = { "page:/oggi": open, [water]: open, [time]: { state: "unmeasured" } };
    expect(findings(rows, 0).some((m) => m.includes("1 rows unmeasured"))).toBe(true);
    expect(findings(rows, 1)).toEqual([]);
  });
});

describe("the refactor's ledger: a held hand only shrinks (DT-65)", () => {
  const findings = (ledger, files) => {
    const root = tmp();
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    }
    fs.mkdirSync(path.join(root, "scripts"), { recursive: true });
    fs.writeFileSync(path.join(root, "scripts/condense.json"), JSON.stringify(ledger));
    return JSON.parse(
      execFileSync(
        "python3",
        [
          "-c",
          `import json,sys
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "scripts"))})
import condense
print(json.dumps([[l,m] for (l,_,_,m) in condense.check(Path(sys.argv[1]))]))`,
          root,
        ],
        { encoding: "utf8" },
      ),
    );
  };
  const compare = "compares with a kind's name";
  const writes = "writes in core outside the door";
  const tree = {
    "eslint/type-keys.json": JSON.stringify({ voce: ["meal", "water"] }),
    "shells/web/src/features/day/a.ts":
      '// 5 Dec: his §12\nexport const x = (k: string) => k === "meal";\n',
    "packages/core/src/entries/write.ts":
      "export async function setEntryNote(db) {\n  await db.update(t);\n}\n",
    "packages/core/src/verbs/index.ts": "export const act = (db) => db.insert(t);\n",
    "packages/core/src/entries/write.test.ts": 'it("x", () => k === "water");\n',
  };

  it("passes when the counts are the stored ones; tests and the door are not counted", () => {
    const ledger = { held: [compare], hands: { [compare]: 1, [writes]: 1 }, size: {} };
    expect(findings(ledger, tree)).toEqual([]);
  });

  it("fails a held count that rose, and any count that dropped unsaved", () => {
    const out = findings({ held: [compare], hands: { [compare]: 0, [writes]: 2 } }, tree);
    expect(out).toContainEqual([
      "ERROR",
      expect.stringContaining(`«${compare}» rose 0 → 1`),
    ]);
    expect(out).toContainEqual([
      "ERROR",
      expect.stringContaining(`«${writes}» dropped 2 → 1`),
    ]);
  });

  it("only says a rise of a count whose door is not built, or of a size", () => {
    const out = findings(
      { held: [], hands: { [writes]: 0 }, size: { "lines core": 1 }, target: 1 },
      tree,
    );
    expect(out.map(([level]) => level)).toEqual(["WARN", "WARN"]);
  });

  it("counts database writes, not a Map's delete or a hash's update; the loader apart (write-door task 8)", () => {
    const writing = {
      "packages/core/src/plans/a.ts": [
        "await tx.insert(t).values(r);",
        "await tx\n  .update(t)\n  .set({ a: 1 })\n  .where(w);",
        "await w.db.delete(t).where(w);",
        "await (await db).delete(t);",
        "await x.execute(sql`delete from t where id = ${id}`);",
        "await x.execute(sql`  INSERT into t values (1)`);",
      ].join("\n"),
      "packages/core/src/food/b.ts": [
        "seen.delete(id);",
        "if (all) whole.delete(u.itemId);",
        'createHash("md5").update(s, "utf8").digest("hex");',
        "await db.select().from(t).where(w);",
      ].join("\n"),
      "packages/core/src/account/load-file.ts": "await tx.insert(t).values(r);\n",
    };
    const ledger = { held: [], hands: { [writes]: 6 }, size: {} };
    expect(findings(ledger, writing)).toEqual([]);
  });
});

describe("two vitest runs at once (the 20 Dec freeze: 29 workers, load 159)", () => {
  it("caps the workers on a PC in both configs, CI keeps the default", () => {
    for (const f of ["vitest.config.ts", "packages/kit/vitest.config.ts"]) {
      const text = fs.readFileSync(path.join(ROOT, f), "utf8");
      expect(text, f).toMatch(
        /process\.env\.CI \? \{\} : \{ maxWorkers: localWorkers\(\) \}/,
      );
    }
    expect(fs.readFileSync(path.join(ROOT, "vitest.config.ts"), "utf8")).toContain(
      "export const LOCAL_MAX_WORKERS = 6;",
    );
  });

  it("a run started by hand takes its workers from the free memory too (22 Dec)", () => {
    expect([2, 6, 8, 11, 31].map((gb) => localWorkers(gb * 2 ** 30))).toEqual([
      1, 1, 2, 3, 6,
    ]);
  });

  it("each vitest of the hook takes its workers from the free memory (22 Dec, 8 GB at once)", () => {
    const text = fs.readFileSync(path.join(ROOT, "scripts/hooks/guard.py"), "utf8");
    const calls = text.match(/"--no-install", "vitest", [^\n]*/g) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls)
      expect(c).toMatch(
        /\*workers\(\)|\*ONE_WORKER|\*\(ONE_WORKER if alone else workers\(\)\)/,
      );
    const of = (gb, slot = "") =>
      spawnSync(
        "python3",
        [
          "-c",
          `import sys, os; sys.path.insert(0, 'scripts/hooks'); import guard; os.cpu_count = lambda: 8; guard.Path.read_text = lambda self: 'MemAvailable: ${gb * 1048576} kB'; print(guard.workers()[0])`,
        ],
        { cwd: ROOT, encoding: "utf8", env: { ...process.env, FLEET_SLOT: slot } },
      ).stdout.trim();
    expect(of(2)).toBe("--maxWorkers=1");
    expect(of(10)).toBe("--maxWorkers=3");
    expect(of(64)).toBe("--maxWorkers=7");
    expect(of(64, "heavy")).toBe("--maxWorkers=3"); // four pass the 10 GB of a turn (27 Dec)
  });

  it("tests stopped at their limit are said so, never red alone (31 Dec)", () => {
    const of = (slot) =>
      spawnSync(
        "python3",
        [
          "-c",
          "import sys; sys.path.insert(0, 'scripts/hooks'); import guard as g; print(g.limit(), g.tail(124, 'timed out after 540 s' + chr(10) + 'x' * 3000)[:21], g.tail(1, 'FAIL a'))",
        ],
        { cwd: ROOT, encoding: "utf8", env: { ...process.env, FLEET_SLOT: slot } },
      ).stdout.trim();
    expect(of("")).toBe("540 timed out after 540 s FAIL a");
    expect(of("heavy")).toBe("1500 timed out after 540 s FAIL a");
  });

  it("a push of text alone needs no turn; code and a database test do (26 Dec)", () => {
    const code = `
import sys, tempfile
from pathlib import Path
sys.path.insert(0, 'scripts/hooks'); import guard as g
g.STATE = Path(tempfile.mkdtemp())
ran = []
g.run = lambda cmd, cwd, timeout=300: (ran.append(cmd), (0, ''))[1]
free = g.light
def push(*paths):
    ran.clear()
    g.changed_paths = lambda: list(paths)
    g.changed_files = lambda: [p for p in paths if p.endswith('.ts')]
    due = g.tests_due()
    if due and not due.light: return 'a turn'
    g.related_checks()
    return ' '.join(ran[0][3:]) if ran else 'no test'
print(free(['packages/core/src/verbs/door.db.test.ts']), free(['scripts/fill-foods.test.mjs']))
g.light = lambda tests: not any('.db.' in t for t in tests)  # the memory of this computer aside
print(push('docs/spec/changes/BACKLOG.md'))
print(push('docs/spec/changes/BACKLOG.md', 'packages/core/src/energy/day.ts'))
print(push('docs/spec/changes/2099-01-01-x/' + 'tasks.md'))
g.text_tests = lambda paths: ['packages/core/src/verbs/door.db.test.ts']
print(push('docs/x.md'))`;
    const r = spawnSync("python3", ["-c", code], { cwd: ROOT, encoding: "utf8" });
    const [heavy, text, withCode, folder, database] = r.stdout.trim().split("\n");
    expect(text, r.stderr).toContain("--maxWorkers=1");
    expect(text).toContain("scripts/guards.test.mjs");
    expect([heavy, withCode, folder, database]).toEqual([
      "False False",
      "a turn",
      "no test",
      "a turn",
    ]);
  });

  it("a command past its timeout is killed with its children (the 26-minute orphan)", () => {
    const tag = `guard-orphan-${process.pid}`;
    const probe = spawnSync(
      "python3",
      [
        "-c",
        `import sys, pathlib; sys.path.insert(0, 'scripts/hooks'); import guard; print(guard.run(['bash', '-c', 'sleep 47 # ${tag}\\nwait'], pathlib.Path('.'), timeout=1)[0])`,
      ],
      { cwd: ROOT, encoding: "utf8" },
    );
    expect(probe.stdout.trim()).toBe("124");
    const left = spawnSync("pgrep", ["-f", tag], { encoding: "utf8" });
    expect(left.stdout.trim()).toBe("");
  });
});

describe("a run's folders in /tmp, which is memory (W-259: 2.600 left in two days)", () => {
  const runs = (base) =>
    fs.readdirSync(base).filter((f) => f.startsWith("lifeos-tests-"));
  const child = (base, then) => {
    const env = { ...process.env, TMPDIR: base };
    delete env.LIFEOS_TEST_TMP;
    const code = `import { ownTmp } from "./scripts/test-tmp.ts"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; ownTmp(); fs.mkdtempSync(path.join(os.tmpdir(), "left-")); ${then}`;
    return spawnSync("node", ["--input-type=module", "-e", code], {
      cwd: ROOT,
      env,
      encoding: "utf8",
    });
  };

  it("this run's tests, and vitest itself, work inside the run's own folder", () => {
    expect(path.basename(os.tmpdir())).toMatch(/^lifeos-tests-\d+-/);
    expect(
      fs.readFileSync(path.join(ROOT, "packages/kit/vitest.config.ts"), "utf8"),
    ).toContain('from "../../vitest.config"');
  });

  it("what a run leaves goes when it ends, also on a failure", () => {
    const base = tmp();
    expect(child(base, "").status).toBe(0);
    expect(child(base, "throw new Error('red')").status).toBe(1);
    expect(fs.readdirSync(base)).toEqual([]);
  });

  it("a killed run's folder goes with the next run; a living run's stays", () => {
    const base = tmp();
    child(base, "process.kill(process.pid, 'SIGKILL')");
    expect(runs(base)).toHaveLength(1);
    const living = path.join(base, `lifeos-tests-${process.pid}-x`);
    fs.mkdirSync(living);
    child(base, "");
    expect(fs.readdirSync(base)).toEqual([path.basename(living)]);
  });
});
