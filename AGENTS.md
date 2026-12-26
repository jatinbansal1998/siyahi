# Siyahi: agent instructions

Siyahi is the shared component library and design language for The Book, Dash and other apps.

- **Design:** follow [DESIGN.md](DESIGN.md) for every component, example and catalogue page. It ships in the
  package as `@siyahi/ui/DESIGN.md`, and the `siyahi` skill sends consuming apps' agents to it, so a design rule
  belongs there, not in each app.
- **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md) has the code rules (never edit shadcn core, registry
  headers, `pnpm generate`); [.agents/skills/release](.agents/skills/release/SKILL.md) has the release.
- **Checks:** follow [Verify](#verify) before you call a change done.

## Verify

Needs Node 24, `pnpm install`, and Playwright's Chromium and WebKit, Safari's engine
(`pnpm --filter @siyahi/tools exec playwright install --with-deps chromium webkit`).

1. **Checks.** Run `pnpm check:static` and the tests your change touches, such as
   `pnpm test packages/ui/test/delta.test.tsx`. Never run the full suite (`pnpm check` or a bare `pnpm test`) on the
   Dell: the pull request's CI runs it.
2. **The real page.** Build the catalogue, serve it, and shoot the page that shows your change. Open the images: light,
   dark, and a phone.

   ```sh
   pnpm build
   pnpm --filter @siyahi/catalogue preview --port 4173 --strictPort   # leave it running
   pnpm shots --out shots --widths 1366,390 "http://localhost:4173/#/data/delta"   # in another shell
   ```

3. **Safari.** Shoot the same page in WebKit and open the images: Safari lacks some of the CSS Chrome has, and draws some
   of the rest differently. If your change answers a tap, a key or a hover, drive it there too, with `--script`.

   ```sh
   pnpm shots --browser webkit --out shots --widths 1366,390 "http://localhost:4173/#/data/delta"
   ```

   WebKit on Linux stands in for Safari; a real iPhone or Mac stays unproven until someone opens the page on one.

4. **The real apps.** For a change to a default, the theme or a component the apps use, run `pnpm check:apps` on the
   Dell, which has the apps' checkouts and market-view's API. It must report 0 new layout faults. Its report shows
   private apps, so never attach it to a pull request here.
5. **A failing case.** Run a new test against the old code and see it fail. A test that passes on both proves nothing.
   For a layout fix, `pnpm shots` on the old build should name the fault and exit 1, if it is one the tool looks for.
6. **CI.** Wait for it with `gh pr checks <number> --watch`, and open the Screenshots run's images, the `-webkit` ones
   included.

A hover, a drag or a page opened from another needs a script: `pnpm shots --script` (see
[packages/tools/README.md](packages/tools/README.md)). What the published package does in each app stays unproven until
the release.
