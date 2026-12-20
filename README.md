# NEXUS
Work in progress. A local, single-file browser app that statically checks uploaded HTML, JavaScript and Python,
maps what it connects to, and records decisions about proposed actions. Python only builds it.

    pip install -r requirements-dev.txt      # tests only
    playwright install chromium
    python build.py                          # writes dist/NEXUS.html
    python -m unittest discover tests

- `src/app/`: application script, concatenated in filename order into one shared scope
- `src/css/`: stylesheets; `src/vendor/`: bundled third-party parser (do not edit)

## Claude red and blue team (optional)
Open the Red team or Blue team tab, paste your own Anthropic API key and press Run. You pay for your own runs.
No key ships with this repo. Yours stays in tab memory and is never saved. Pressing Run sends the uploaded file to
Anthropic, with obvious secrets hidden first. Everything else stays on your device.

## Known limits
- Python files are read with pattern checks, never run.
- The Claude agents review one uploaded file. They do not attack live sites, and they can be wrong.
- Files are ordered slices, not isolated modules.
- Overlapping CSS overrides remain.
- Escaping is checked by one hostile-file test, not a full security audit.
- Tests cover load, escaping, one scanner rule and hostile-file rendering. Review decisions are untested.
- Static analysis findings are not proof of a vulnerability or of safety.

## Licence
Free and open source under the MIT License (see LICENSE). Bundled third-party code: THIRD_PARTY_NOTICES.md.
