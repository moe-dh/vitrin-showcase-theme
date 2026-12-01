"""Package the theme as a ZIP for "Upload theme" in the Zid dashboard (same excludes as `vitrin build`,
plus dev/test/docs files). Run `npm run build` first. Usage: python3 dev/package.py OUT.zip"""
import os, sys, zipfile, hashlib
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
out = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'theme.zip'))
skip_top_dirs = {'node_modules', 'dev', 'tests', 'docs', 'test-results', 'playwright-report', 'dist', 'marketplace'}
skip_files = {'README.upstream.md', 'AGENTS.md', 'CLAUDE.md', 'CONTRIBUTING.md', 'SECURITY.md', 'Makefile', 'playwright.config.js'}
h = hashlib.sha1()
for a in ('assets/styles.css', 'assets/dist/theme.js'):
    h.update(open(os.path.join(root, a), 'rb').read())
axv = h.hexdigest()[:10]
n = 0
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for dp, dns, fns in os.walk(root):
        rel = os.path.relpath(dp, root)
        dns[:] = [d for d in dns if not d.startswith('.') and d != 'node_modules' and not (rel == '.' and d in skip_top_dirs)]
        for f in fns:
            if f.startswith('.') or f in skip_files or f.endswith(('.zip', '.log', '.tmp', '.map')):
                continue
            p = os.path.join(dp, f)
            r = os.path.relpath(p, root)
            if r == 'layout.jinja':
                z.writestr(r, open(p, encoding='utf-8').read().replace("{% set axv = 'dev' %}", "{% set axv = '" + axv + "' %}", 1))
            else:
                z.write(p, r)
            n += 1
names = set(zipfile.ZipFile(out).namelist())
missing = [r for r in ('layout.jinja', 'header.jinja', 'footer.jinja', 'templates/home.jinja', 'assets/styles.css', 'assets/dist/theme.js') if r not in names]
print(f'axv={axv} {n} files, {os.path.getsize(out)//1024} KB -> {out}', 'MISSING: ' + ', '.join(missing) if missing else 'required files OK')
