# Agent Guidelines for Concerto

Guidelines for AI coding agents, the people using them, and reviewers, human or agent,
working on Concerto. Read [CONTRIBUTING.md](CONTRIBUTING.md),
[DEVELOPERS.md](DEVELOPERS.md) and [MIGRATION.md](MIGRATION.md) as well.

This is the one file of instructions for agents in this repo.
`.github/copilot-instructions.md` only points here: add new guidance to this file.

## What this repo is

Concerto is a schema language and runtime for business concepts: models in `.cto`
files, parsed, validated and serialised to and from JSON. It is an npm workspace
monorepo, mostly TypeScript compiled to CommonJS.

| Package | What it does |
| --- | --- |
| `packages/concerto-util` | Utilities with no Concerto dependency (built first) |
| `packages/concerto-cto` | The `.cto` parser and printer |
| `packages/concerto-core` | Model management, introspection, validation, serialisation |
| `packages/concerto-vocabulary`, `packages/concerto-analysis`, `packages/concerto-linter`, `packages/concertino` | Vocabularies, model comparison, linting, the compact form |
| `packages/concerto-types` | The metamodel's TypeScript types |

## Development

- **Build before you test.** Packages use each other's compiled output, so run
  `npm run build` at the root first; it builds them in dependency order.
- **Test runners differ by package:** Mocha with nyc (util, cto, core, vocabulary),
  Jest (analysis, linter) and Vitest (concertino). Each package's coverage thresholds
  are in its `package.json`; don't lower them.
- **Scripts and tests run on Windows, macOS and Linux** in CI. Set environment
  variables with `cross-env`, build paths with `path`, and don't depend on the local
  time zone.
- **Dependencies are pinned to exact versions** (`syncpack`), and the lockfile is
  checked (`lockfile-lint`). Change them with `npm install`; don't hand-edit
  `package-lock.json`.
- **Public APIs need JSDoc.** Don't add untyped `any` without a comment saying why.
- **Avoid circular imports between modules.** Where two modules need each other, load
  one lazily inside the function that uses it.
- **No formatting-only changes** to code you aren't otherwise changing.

## Before you open a pull request

1. **Run `npm run build`, then `npm test`** at the root. The packages depend on each
   other's builds, so test only after building. `npm test` also runs the licence-header
   check.
2. **Add a test that fails without your change,** including the edge cases (empty,
   null, unusual input), not only the case in the issue. Coverage must not drop.
3. **Search open and merged PRs and issues first.** Many issues here attract several
   PRs with the same fix. If one already exists, say how yours differs, or help there
   instead.
4. **Say what you ran** in the PR description: the commands and the number of passing
   tests.

## Behaviour and compatibility

- **The Concerto specification is the authority.** If the code does what the
  specification says, a different behaviour is a specification change, not a bug fix.
  Propose it in an issue first.
- **Rejecting input that used to load is a breaking change** for someone's models,
  even when the input was always wrong (for example a new check on identifying fields
  or on numeric values). Say so in the PR, with what users will see, so it reaches the
  release notes.
- **Public API and the metamodel** changes need a `!` in the commit type and a section
  in [MIGRATION.md](MIGRATION.md).
- **Keep each PR to one change.** Don't include unrelated formatting, refactoring or
  another PR's commits.

## Commits and pull requests

- Commit messages and PR titles use `type(scope): description`, where the scope is the
  package (`fix(concerto-core): ...`). Types: `feat`, `fix`, `docs`, `style`,
  `refactor`, `perf`, `test`, `chore`.
- Every commit needs a DCO sign-off (`git commit --signoff`) whose name and email
  match the commit author.
- New source files start with the Apache 2.0 header in [HEADER](HEADER).
- Say in the PR if an AI tool helped, per the Accord Project AI usage policy in
  [techdocs](https://github.com/accordproject/techdocs), and check the output yourself.
- If this is your first contribution, CI workflows wait for a maintainer to approve
  them. That is expected.

## Reviewing

For reviewers, human or agent:

1. **Check for other PRs on the same issue** before reviewing the code, and name them.
2. **Ask whether it is the right change before whether the code is right.** Check the
   behaviour against the specification and the issue's discussion.
3. **Trace the reported case through the new code by hand,** and check that a test
   fails without the change. A fix can pass its own tests and still give the wrong
   answer (#1684).
4. **Check that state is restored.** Validation and visitors carry state through
   nested calls (parent identifiers, root resources, the current path). When a PR
   changes what a nested call sets, check that every value is put back afterwards
   (#1653).
5. **Flag behaviour changes for the release notes:** new rejections, changed error
   types or messages, and changed serialised output.
6. Check the usual items: the build order, coverage, JSDoc on public APIs, licence
   headers, DCO sign-off, and that the PR is one change.
