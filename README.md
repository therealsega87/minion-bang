# Minion! documentation

This branch holds the documentation site of [Minion!](https://github.com/therealsega87/minion-bang). It has no module code.

The pages are in `guide/`. The `docs/` folder is the guide up to 1.8: it is not published any more, and the redirects in `mkdocs.yml` bring its addresses to the new pages.

The site is published at https://therealsega87.github.io/minion-bang/ by the workflow in `.github/workflows/docs.yml`, on every push to this branch.

To build it locally:

```
pip install -r requirements-docs.txt
curl -fsSL https://raw.githubusercontent.com/therealsega87/minion-bang/main/CHANGELOG.md -o guide/more/changelog.md
mkdocs serve
```

The changelog page is copied from the `main` branch on every build and is not stored here.
