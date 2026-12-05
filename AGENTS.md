# AGENTS.md: factshift.center

A canvas for Spw, built with Vite and TypeScript. All of it runs in the browser; there is no server code here.

## Checks

| Check | Command | Needs |
|---|---|---|
| Tests | `npm test` | Node 22 or later; no install |
| Types | `npm run typecheck` | `yarn install --frozen-lockfile` and the submodule |
| Build | `npm run build` | the same |

Before a commit, run all three and `git diff --check`. CI (`.github/workflows/test.yml`) runs `npm test` on every push to `main` and every pull request.

## Where things go

- Canvas code lives in `src/js/` (`ui`, `modes`, `simulation`, `init`, `util`, `spwashi`), typed domain modules in `src/ts/`, and styles in `src/stylesheets/` from `main.scss`.
- Tests are `test/<topic>.test.mjs`, importing `src/` directly (`.ts` through Node's type stripping). Give new pure logic a test there.
- The workspace's own Spw notes are in `.spw/` (features, state, surfaces, substrates).

## Leave alone

- `src/js/vendor/` is vendored from spw-workbench. Replace it with a new release and update `release.json`; do not edit it in place.
- `.spw/_workbench` is a submodule. Commit only a pointer bump to a revision already in spw-workbench.

## Commits

The subject is `symbol[scope] Sentence`, for example `~[ui] …` or `+[spw] …`. Then prose on what changed and why, closing with:

```
#[episode]{
  ~[scene]{ why }
  ![change]{ what changed, by file }
  *[verify]{ commands run and their results }
}
```

Add no co-author or session trailers.

## Public repository

Keep secrets, host names, and deploy mechanics out of files and commit messages. Pushing is the maintainer's call.
