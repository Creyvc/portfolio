# Portfolio folder rules

The folder layout is enforced by `scripts/organize.py` (rules in its `LAYOUT`), run by the
pre-commit hook (`.githooks/`, turned on with `npm run setup`) and by CI on every push.

- Pages, `favicon.ico`, `CNAME`, `robots.txt`, `sitemap.xml` stay at the root (GitHub Pages).
- Project files: `assets/projects/<project>/logo.svg`, `images/`, `videos/`; full-size exports
  in `source/` (git-ignored). One-page images: `assets/images/<page>/`. CSS/JS: `src/css`, `src/js`.
- File names are lowercase-with-hyphens.
- Move or rename a file with `python3 scripts/organize.py move OLD NEW` (it rewrites every
  reference), never a bare `mv`, and run `npm run check` before calling a change done.
- Files not meant for the site (renders, personal media, scratch work) don't belong in this
  folder; use the session scratchpad.
- Frontend conventions: the `portfolio-frontend` skill.
