# NEXUS
Work in progress. A local, single-file browser app that statically checks uploaded HTML and JavaScript,
maps what it connects to, and records decisions about proposed actions. Python only builds it.

    pip install -r requirements-dev.txt      # tests only
    playwright install chromium
    python build.py                          # writes dist/NEXUS.html
    python -m unittest discover tests

- `src/app/`: application script, concatenated in filename order into one shared scope
- `src/css/`: stylesheets; `src/vendor/`: bundled third-party parser (do not edit)

## Known limits
- Files are ordered slices, not isolated modules.
- Overlapping CSS overrides remain.
- Escaping is checked by one hostile-file test, not a full security audit.
- Tests cover load, escaping, one scanner rule and hostile-file rendering. Review decisions are untested.
- Static analysis findings are not proof of a vulnerability or of safety.

## Licence
Free and open source under the MIT License (see LICENSE). Bundled third-party code: THIRD_PARTY_NOTICES.md.
