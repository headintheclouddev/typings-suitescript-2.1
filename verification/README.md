# Verification

Oracle's help pages, its samples and these typings sometimes disagree with each other and with NetSuite itself. This folder keeps the runtime evidence behind typing decisions, so a pull request can link to it instead of citing only the documentation.

- **Probe** (`probes/<module>-<member>.js`): a small script that runs in a NetSuite sandbox and returns what NetSuite actually does.
- **Results page** (`results/<name>.md`): the record of one verification: the exact test, the raw output, the NetSuite version, what it means and what was decided.
- **Runner**: the scripts, roles and scratch area the tooling deploys to a sandbox to run probes.

## Contributing

Contributing to this repository does not require a verification in this folder. If you have runtime evidence for a change, please put as much of it as you can in your pull request description: the script you ran, its output, the script type and the NetSuite version.

If you want to contribute a verification without the tooling, add a results page to `results/` (and the probe or script you ran, if you have one) with GitHub's web editor or any editor. Follow the structure of an existing page: the NetSuite version, account type, date and method at the top, then Test, Results, Explanation and Decision.

Conventions:

- One question per probe, named `probes/<module>-<member>.js`. Its header names the issue or pull request it supports (for example `Supports issue #238.`).
- A probe may write to the sandbox. It declares `@writes` or a `@permission` level above `VIEW`, and writes to the tooling's scratch area unless the question is about a standard record. A probe that writes to a standard record puts the run's prefix (`context.scratch.prefix`) in a name, memo or external id field of what it creates and deletes it in its own `try/finally`, so it declares that record's permission at `FULL`, the level NetSuite needs for a delete. A probe whose write leaves something no cleanup can remove, such as the Message record and the mail from `email.send`, says in its header what it leaves behind. A probe that saves a record to test a user event says which execution context it saves from, since a save skips a user event whose deployment leaves that context out.
- A test the tooling cannot run is run by hand, and its code goes in its results page (see `results/async-entry-points.md`, which needs user event and client scripts).
- No account numbers, URLs, users, tokens or real record ids in a probe or a results page. A probe that needs a real record takes its id as a parameter.

## Running probes yourself (optional)

The probes run with [suitescript-verify](https://github.com/nemchik/suitescript-verify), a separate open-source tool. Nothing from it is committed to this repository: `.gitignore` in this folder keeps out everything it installs or generates here (`package.json`, `package-lock.json`, `node_modules/`, your credentials in `.env.local`, and the generated `sdf/`). Only `.env` (settings, no credentials), the probes, the results pages and this README are committed.

You need a NetSuite sandbox you can administer, Node.js 24 or later, and Java 17 or 21.

### Install

From this folder (`verification/`):

1. `npm init -y`
2. `npm install --save-dev suitescript-verify@3 @oracle/suitecloud-cli`
3. `npm install-scripts approve @oracle/suitecloud-cli`, then `npm rebuild @oracle/suitecloud-cli`. The SuiteCloud CLI's install script asks you to accept Oracle's license and downloads its SDK, and npm 12 skips it until you approve it. On an npm without the `install-scripts` command, skip this step.
4. `npx suitescript-verify setup --dir .` walks you through the sandbox credentials, saves them in `.env.local` and offers the first deploy
5. `npx suitescript-verify doctor --dir .` checks the setup and the deployed runner. If you skipped the first deploy, it fails with "Deploy first" until you deploy (see Use).

If your sandbox already has another project's suitescript-verify runner, give this one its own id in `.env.local` first (see `.env`).

Upgrading from suitescript-verify 2.x: follow "Upgrading from 2.x" in `npx suitescript-verify guide setup`.

### Use

- `npx suitescript-verify deploy --dir .` previews the deploy.
- `npx suitescript-verify deploy --dir . --approved` deploys, which writes to the sandbox. The preview lists the writing probes and names the word you type to confirm: `FULL`, `EDIT` or `CREATE` for the highest level they declare, `WRITES` when they only declare `@writes`, or `VIEW` when none writes.
- `npx suitescript-verify run <probe> --dir .` runs a probe.
- `npx suitescript-verify run <probe> --dir . --draft` runs a probe and writes the first version of its results page.

The full guide for the installed version (permissions, probe parameters, troubleshooting) is printed by `npx suitescript-verify guide`, and one part by its name, such as `npx suitescript-verify guide probes` (writing probes and the scratch area).
