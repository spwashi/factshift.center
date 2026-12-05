# factshift.center

Lay out an idea as nodes to move, link, and rewrite. factshift.center is a canvas for Spw. It opens a line from `?spw=` or a whole script from `#spw64=`, and lays it out as a graph you can walk, edit, and keep.

## Run it

```sh
git clone --recurse-submodules https://github.com/spwashi/factshift.center.git
cd factshift.center
yarn install --frozen-lockfile
npm start            # dev server on port 3000
npm test             # node:test suites; no install needed
npm run typecheck
npm run build        # into dist/
npm run serve        # preview dist/ on port 5050
```

The tests run on Node 22 or later. The Spw runtime comes from the workbench submodule at `.spw/_workbench` ([spw-workbench](https://github.com/spwashi/spw-workbench)). The parser is a reader build vendored in `src/js/vendor/spw-reader`, and its `release.json` names the revision.

## Layout

| Path | What it holds |
|---|---|
| `src/index.html`, `src/_spwashi@/index.html` | The two pages the build writes |
| `src/js/` | The canvas: `init`, `modes`, `simulation`, `ui`, `util`, the `spwashi` integration, and `vendor` |
| `src/ts/` | Typed domain modules |
| `src/stylesheets/` | SCSS, from `main.scss` |
| `public/` | The manifest and each version's icons and service worker |
| `test/` | `node:test` suites that import `src/` directly |
| `.spw/` | The workspace in Spw: features, state, surfaces, substrates |

## License

MIT, as `package.json` declares.
