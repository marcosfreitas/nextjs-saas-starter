# SDLC: development workflow

The same text in every project: its source is `nextjs-saas-starter`, so change it there and sync it. Commands, folders and exceptions live in `project-workflow.md`, which wins where the two differ.

## Sequence for every non-trivial change

1. **Plan**: `/orc` first, where the project has it, when the change opens or closes a phase or may touch a product non-negotiable. Then scope files and layers in plan mode
2. **Implement**: small, testable steps
3. **Check**: every command of the project's gate must pass. Say what failed or was skipped
4. **Commit**: one logical unit, conventional prefix, `Co-Authored-By` trailer when an agent wrote it
5. **Review**: correctness, contracts, layers, type safety, security. Before a PR, or before a direct push to the main branch, that touches code, migrations or user-facing copy, run the `rules-reviewer` and `security-auditor` agents and fix or answer each finding
6. **Push**: push the working branch after every commit. A push or merge that publishes (usually to `main`) waits for the owner's yes; a yes already given for the task or the routine counts

## Conventional commit prefixes
- `feat:` new feature
- `fix:` bug fix
- `refactor:` no behavior change
- `perf:` performance only
- `docs:` documentation and rule files only
- `test:` tests only
- `chore:` tooling, deps, config

## Database changes
- Run new migrations on a local database first. Type checks and unit tests do not catch a SQL error, a missing grant or a broken function
- Check grants and functions as the app's role, never as the owner
- An applied migration is never edited: every change is a new migration
- The migration reaches production before the code that needs it. A destructive change is split: add, deploy, then remove
- Any write to the production database needs the owner's yes
- Know whether the local data is kept for tests before running anything that erases it

## Dependencies
On every dependency or security pass: audit, update inside the declared ranges (no major jump), then re-pin to the exact resolved versions. Name the runtime packages that moved in the commit message.
