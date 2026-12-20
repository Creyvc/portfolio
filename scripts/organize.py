#!/usr/bin/env python3
"""Keep the portfolio folder in its agreed shape.

    python3 scripts/organize.py check        report problems, change nothing
    python3 scripts/organize.py fix          move/rename/delete what has an obvious home,
                                             rewriting every page that points at it
    python3 scripts/organize.py move A B     move one file and rewrite every reference to it

The layout (LAYOUT below) is the single source of truth. The site itself, everything a
visitor's browser loads, lives in frontend/ (SITE_DIR), which .github/workflows/deploy.yml
publishes to GitHub Pages as the site's top level. The pre-commit hook in .githooks/
runs `fix --hook` before every commit, and .github/workflows/structure.yml runs `check` on
every push, so nothing misplaced or broken reaches the live site.

Standard library only: no installs, works with any Python 3.8+.
"""

import os
import re
import subprocess
import sys
from pathlib import PurePosixPath

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SITE = "vuthycheam.com"
SITE_DIR = "frontend"   # published as the site's top level: frontend/index.html is vuthycheam.com/

IMG = {"png", "jpg", "jpeg", "webp", "avif", "gif", "svg"}
VID = {"mp4", "webm", "mov"}
ICON = {"svg", "png", "ico"}

# Files allowed at the repo's top level; the site's own files are all in frontend/.
ROOT_FILES = {"README.md", "package.json", ".gitignore"}

# path pattern -> what lives there. {page} = a lowercase folder name, {slug} = a project.
LAYOUT = [
    (r"frontend/[a-z0-9-]+\.html",                           "a page (pages stay at frontend/'s top level)"),
    (r"frontend/(CNAME|robots\.txt|sitemap\.xml|favicon\.ico)", "file the site serves from its top level"),
    (r"frontend/css/[a-z0-9-]+\.css",                        "stylesheet"),
    (r"frontend/js/[a-z0-9-]+\.js",                          "script"),
    (r"frontend/assets/icons/[a-z0-9-]+\.(%s)" % "|".join(ICON), "favicon / logo"),
    (r"frontend/assets/images/[a-z0-9-]+/[a-z0-9.-]+\.(%s)" % "|".join(IMG), "image used by one page"),
    (r"frontend/assets/projects/[a-z0-9-]+/logo\.(svg|png)", "project logo"),
    (r"frontend/assets/projects/[a-z0-9-]+/images/[a-z0-9.-]+\.(%s)" % "|".join(IMG), "project image"),
    (r"frontend/assets/projects/[a-z0-9-]+/videos/[a-z0-9.-]+\.(%s)" % "|".join(VID), "project video"),
    (r"docs/[a-z0-9-]+\.md",                                 "note"),
    (r"docs/screenshots/[a-z0-9-]+\.(png|jpg|jpeg|webp)",    "README screenshot"),
    (r"scripts/[a-z0-9_-]+(\.py|\.sh)?",                     "dev script"),
    (r"\.githooks/[a-z0-9-]+",                               "git hook"),
    (r"\.github/.+",                                         "GitHub config"),
    (r"\.claude/.+",                                         "Claude Code config and skills"),
]
LAYOUT = [(re.compile(p + r"\Z"), why) for p, why in LAYOUT]

JUNK = {".DS_Store", "Thumbs.db", "desktop.ini"}
TEXT_EXT = {"html", "css", "js", "md", "json", "xml", "txt", "yml", "yaml"}
# Files whose references must resolve, because the live site depends on them.
REF_RE = re.compile(r"""\b(?:src|href|poster|data-src)\s*=\s*["']([^"']+)["']"""
                    r"""|\bsrcset\s*=\s*["']([^"']+)["']"""
                    r"""|\bcontent\s*=\s*["'](https?://""" + re.escape(SITE) + r"""/[^"']*)["']"""
                    r"""|url\(\s*["']?([^"')]+)["']?\s*\)""", re.I)
MD_REF_RE = re.compile(r"!?\[[^\]]*\]\(([^)\s]+)\)")


# ---------------------------------------------------------------- helpers

def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def files():
    """Every file git sees: tracked + new, minus ignored and deleted ones."""
    out = git("ls-files", "--cached", "--others", "--exclude-standard", "-z").stdout
    return sorted({f for f in out.split("\0") if f and os.path.isfile(os.path.join(ROOT, f))})


def tracked(path):
    return git("ls-files", "--error-unmatch", path).returncode == 0


def ext(path):
    return PurePosixPath(path).suffix.lower().lstrip(".")


def allowed(path):
    if "/" not in path:
        return path in ROOT_FILES
    return any(rx.match(path) for rx, _ in LAYOUT)


def projects():
    base = os.path.join(ROOT, SITE_DIR, "assets", "projects")
    return sorted(d for d in os.listdir(base) if os.path.isdir(os.path.join(base, d))) \
        if os.path.isdir(base) else []


def clean_name(name):
    """'My Shot 2.PNG' -> 'my-shot-2.png'; 'Screenshot 2026-12-18 at 10.31.22.png' -> kebab."""
    stem, dot, suffix = name.rpartition(".")
    if not dot:
        stem, suffix = name, ""
    stem = re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-") or "file"
    return stem + ("." + suffix.lower() if suffix else "")


def home_for(path):
    """Where a misplaced file obviously belongs, or None if a person has to decide."""
    p = PurePosixPath(path)
    name, e, parts = clean_name(p.name), ext(path), p.parts
    slugs = projects()

    if path.startswith((".claude/", ".github/", ".githooks/")):
        return None
    # Inside a project folder but in the wrong sub-folder, or badly named.
    if len(parts) >= 4 and parts[:3] == (SITE_DIR, "assets", "projects") and parts[3] in slugs:
        if parts[4:5] == ("source",):
            return None
        slug = parts[3]
        if p.stem.lower() == "logo" and e in ("svg", "png"):
            return "frontend/assets/projects/%s/logo.%s" % (slug, e)
        if e in IMG:
            return "frontend/assets/projects/%s/images/%s" % (slug, name)
        if e in VID:
            return "frontend/assets/projects/%s/videos/%s" % (slug, name)
        return None
    # Named after a project anywhere else: gair-hotel.png -> assets/projects/gair/images/hotel.png
    for slug in slugs:
        m = re.match(r"%s[-_ ]+(.+)" % re.escape(slug), p.name, re.I)
        if m and (e in IMG or e in VID):
            rest = clean_name(m.group(1))
            if PurePosixPath(rest).stem == "logo":
                return "frontend/assets/projects/%s/logo.%s" % (slug, e)
            return "frontend/assets/projects/%s/%s/%s" % (slug, "videos" if e in VID else "images", rest)
    # By kind, where there is only one place it can go.
    if e == "css":
        return "frontend/css/" + name
    if e == "js":
        return "frontend/js/" + name
    if e == "md" and p.name != "README.md":
        return "docs/" + name
    if e == "html" and len(parts) == 1:
        return "frontend/" + name   # a page at the repo's top level isn't published at all
    if e == "html":
        return None  # a page somewhere odd: moving it changes its URL, so ask
    # Right folder, wrong spelling.
    fixed = str(p.with_name(name))
    if fixed != path and allowed(fixed):
        return fixed
    return None


def text_files():
    return [f for f in files() if ext(f) in TEXT_EXT and not f.startswith(".claude/skills/")
            or f == ".claude/skills/portfolio-frontend/SKILL.md"]


def rewrite_refs(old, new):
    """Replace every reference to `old` (a repo-relative path) with `new`. The site's own files
    write paths from frontend/, without it, so those are rewritten too."""
    pairs = [(old, new)]
    pre = SITE_DIR + "/"
    if old.startswith(pre) and new.startswith(pre):
        pairs.append((old[len(pre):], new[len(pre):]))
    pats = [(re.compile(r"(?<![A-Za-z0-9_.-])" + re.escape(o) + r"(?![A-Za-z0-9_/-]|\.[A-Za-z0-9])"), n)
            for o, n in pairs]
    changed = []
    for f in text_files():
        fp = os.path.join(ROOT, f)
        with open(fp, encoding="utf-8") as fh:
            src = fh.read()
        out = src
        for pat, n in pats:
            out = pat.sub(n, out)
        if out != src:
            with open(fp, "w", encoding="utf-8") as fh:
                fh.write(out)
            changed.append(f)
    return changed


def free(old, new):
    """True if `new` can be taken (on a case-insensitive disk Explore.png -> explore.png is fine)."""
    a, b = os.path.join(ROOT, old), os.path.join(ROOT, new)
    return not os.path.exists(b) or os.path.samefile(a, b)


def move(old, new):
    if not free(old, new):
        raise SystemExit("organize: %s already exists, not overwriting it with %s" % (new, old))
    os.makedirs(os.path.dirname(os.path.join(ROOT, new)) or ROOT, exist_ok=True)
    if tracked(old):
        r = git("mv", old, new)
        if r.returncode:
            raise SystemExit(r.stderr)
    else:
        os.rename(os.path.join(ROOT, old), os.path.join(ROOT, new))
    # Remove folders the move left empty.
    d = os.path.dirname(os.path.join(ROOT, old))
    while d != ROOT and os.path.isdir(d) and not [x for x in os.listdir(d) if x not in JUNK]:
        for x in os.listdir(d):
            os.remove(os.path.join(d, x))
        os.rmdir(d)
        d = os.path.dirname(d)
    return rewrite_refs(old, new)


# ---------------------------------------------------------------- reference checks

def local_target(ref, base_dir):
    """Turn a reference into a repo-relative path, or None if it isn't a local file. The site's
    own address and a leading / both mean frontend/, the published top level."""
    ref = ref.strip()
    for pre in ("https://" + SITE + "/", "http://" + SITE + "/", "//" + SITE + "/"):
        if ref.startswith(pre):
            ref, base_dir = SITE_DIR + "/" + ref[len(pre):], ""
            break
    if not ref or re.match(r"^([a-z][a-z0-9+.-]*:|//|#|\{|\$)", ref, re.I):
        return None
    ref = re.split(r"[?#]", ref)[0]
    if not ref:
        return None
    if ref.startswith("/"):
        path = SITE_DIR + "/" + ref.lstrip("/")
    else:
        path = os.path.normpath(os.path.join(base_dir, ref)).replace(os.sep, "/")
    if path.endswith("/") or path in ("", ".", SITE_DIR):
        path = (path.rstrip("/") + "/index.html").lstrip("/")
    return path


def references():
    """(file, line, target) for every local reference in pages, CSS and Markdown."""
    out = []
    for f in files():
        e = ext(f)
        if f.startswith(".claude/") or e not in ("html", "css", "md"):
            continue
        with open(os.path.join(ROOT, f), encoding="utf-8") as fh:
            src = fh.read()
        base = os.path.dirname(f)
        rx = MD_REF_RE if e == "md" else REF_RE
        for m in rx.finditer(src):
            line = src.count("\n", 0, m.start()) + 1
            vals = [g for g in m.groups() if g]
            for v in vals:
                cands = [c.strip().split(" ")[0] for c in v.split(",")] if "srcset" in m.group(0).lower() else [v]
                for c in cands:
                    t = local_target(c, base)
                    if t:
                        out.append((f, line, t))
    return out


# ---------------------------------------------------------------- commands

def survey():
    all_files = files()
    misplaced = [f for f in all_files if not allowed(f)]
    broken = [(f, l, t) for f, l, t in references() if not os.path.isfile(os.path.join(ROOT, t))]
    # Unused: assets nothing mentions (by path or, for CSS-relative refs, by the tail of the path).
    corpus = ""
    for f in all_files:
        if ext(f) in ("html", "css", "js") and f.startswith(SITE_DIR + "/"):
            with open(os.path.join(ROOT, f), encoding="utf-8") as fh:
                corpus += fh.read()
    # paths in the site are written from frontend/, so look for them without it
    unused = [f for f in all_files if f.startswith(("frontend/assets/", "frontend/css/", "frontend/js/"))
              and f not in misplaced and f[len(SITE_DIR) + 1:] not in corpus]
    return misplaced, broken, unused


def junk_paths():
    found = []
    for d, dirs, names in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in (".git", "node_modules")]
        found += [os.path.join(d, n) for n in names if n in JUNK]
    return found


def report(misplaced, broken, unused):
    bad = False
    for f in misplaced:
        home = home_for(f)
        print("  misplaced  %s%s" % (f, "  ->  " + home if home else
              "  (can't tell where this goes)"))
        bad = True
    if any(not home_for(f) for f in misplaced):
        print("\n  Where things go:\n"
              "    project image/video  frontend/assets/projects/<project>/images/ or videos/\n"
              "                         (or name it <project>-<name>, e.g. gair-boarding-pass.png,\n"
              "                          and it is filed for you; projects: %s)\n"
              "    image for one page   frontend/assets/images/<page>/\n"
              "    README screenshot    docs/screenshots/\n"
              "    not for the site     keep it outside this folder\n" % ", ".join(projects()))
    for f, l, t in broken:
        print("  broken     %s:%d points at %s, which doesn't exist" % (f, l, t))
        bad = True
    for f in unused:
        print("  unused     %s  (nothing links to it; fine if you're about to use it)" % f)
    return bad


def cmd_check():
    misplaced, broken, unused = survey()
    bad = report(misplaced, broken, unused)
    print("organize: " + ("problems found." if bad else "folder is in shape."))
    return 1 if bad else 0


def cmd_fix(hook=False):
    actions = []
    for j in junk_paths():
        os.remove(j)
    misplaced, _, _ = survey()
    for f in misplaced:
        home = home_for(f)
        if home and free(f, home):
            touched = move(f, home)
            actions.append("  moved      %s  ->  %s%s" % (
                f, home, ("  (updated " + ", ".join(touched) + ")") if touched else ""))
    for a in actions:
        print(a)
    misplaced, broken, unused = survey()
    bad = report(misplaced, broken, unused)
    if hook and actions:
        print("\norganize: files were moved into place (above). Look them over, stage them, "
              "and commit again.")
        return 1
    if bad:
        print("\norganize: some things need a decision (above). Fix them and commit again"
              + (", or skip this check once with: git commit --no-verify" if hook else "."))
        return 1
    if not hook:
        print("organize: folder is in shape." if not actions else "organize: done.")
    return 0


def main(argv):
    if not argv or argv[0] not in ("check", "fix", "move"):
        print(__doc__)
        return 2
    if argv[0] == "check":
        return cmd_check()
    if argv[0] == "fix":
        return cmd_fix(hook="--hook" in argv)
    if len(argv) != 3:
        print("usage: organize.py move OLD NEW")
        return 2
    touched = move(argv[1], argv[2])
    print("moved %s -> %s%s" % (argv[1], argv[2], ("; updated " + ", ".join(touched)) if touched else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
