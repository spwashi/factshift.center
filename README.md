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

MIT ([LICENSE](LICENSE)).

### Inspect a quantity or a reading

Open an expression such as:

```spw
visit[scenario]{available[estimate]{40USD},required[estimate]{30USD},fit[estimate]{80%}}
attention[scenario]{available[estimate]{8points},required[target]{5points},fit[estimate]{75%},basis{self_rated_attention},period{one_session},effect{sustain}}
faith[question]{purpose[claim]{mission},choice[interpretation]{willingness}}
```

Expand the expression panel and choose **inspect**, or open the node tool's
Inspect card. Select one node to read its source span and enclosing context.
The nearest authored status such as `[observed]`, `[estimate]`, `[target]`,
`[calculated]`, `[claim]` or `[interpretation]` is reported as written.

A `[scenario]` containing one `available` and one `required` quantity in
the same written unit supports a local what-if comparison. An optional
`fit{80%}` estimates the share usable in that particular context. The
preview is reversible and does not rewrite the expression. Units can be
physical, financial or user-defined scores; `basis{}`, `period{}` and
`effect{}` describe the conditions of that comparison. The app does not
assume that two separately authored scores measure the same quality. This models
conditional resource coverage; currency conversion, implicit operator
overloading and forecasts are outside this experiment.
