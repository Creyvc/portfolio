# Portfolio folder rules

The folder layout is enforced by `scripts/organize.py` (rules in its `LAYOUT`), run by the
pre-commit hook (`.githooks/`, turned on with `npm run setup`) and by CI on every push.

- The whole website lives in `frontend/`, which `.github/workflows/deploy.yml` publishes as the
  site's top level (Pages source: GitHub Actions). Pages, `favicon.ico`, `CNAME`, `robots.txt`,
  `sitemap.xml` stay at `frontend/`'s top level. The repo's top level is only README,
  package.json, docs/, scripts/ and config.
- Project files: `frontend/assets/projects/<project>/logo.svg`, `images/`, `videos/`; full-size
  exports in `source/` (git-ignored). One-page images: `frontend/assets/images/<page>/`.
  CSS/JS: `frontend/css`, `frontend/js`. Paths inside the site are written from `frontend/`
  (`assets/...`, `css/style.css`), so a page's links don't mention it.
- File names are lowercase-with-hyphens.
- Move or rename a file with `python3 scripts/organize.py move OLD NEW` (it rewrites every
  reference), never a bare `mv`, and run `npm run check` before calling a change done.
- Files not meant for the site (renders, personal media, scratch work) don't belong in this
  folder; use the session scratchpad.
- Frontend conventions: the `portfolio-frontend` skill.
