# Licence Streets

By Jeffrey Dyer · [Open Licence Streets](https://coolcode.ca/licencestreets/)

Choose a Vancouver street and compare two licence years, one address at a time. Follow a storefront through the city’s annual records.

<!-- coolcode:guide -->
Try Main Street in 1998 and 2025. Open an address history to see the intervening licence rows. A missing name can reflect a move or a revised licence.
<!-- /coolcode:guide -->

## Coverage and privacy

City of Vancouver business licence files cover three overlapping publication periods. The page links to original publishers and explains the limitations beside the results. Data entered in the controls is handled in the browser. Only non-sensitive, shareable selections use URL fragments. Following an external link contacts its publisher. The standard CoolCode aggregate counter receives the tool ID.

## Expand or customize

Set the initial street, years and non-overlapping source ranges in web/config.json. The weekly importer selects address and licence fields from City exports, checks coverage and packs sorted street rows into gzip groups. Only the group for the selected street downloads. Keep previously cited years when adding a new file. The display uses folderyear, house, unit, trade or business name, businesstype, licencenumber and status.

## Check and publish

Use Python 3.12 and Node 24. From the repository root, run the following commands.

```sh
python3 -m pip install -r scripts/requirements.txt
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

Preview at http://localhost:8000/. The build uses the checked-in edition offline. Push tested changes to main using the CoolCode noreply identity. GitHub Pages uses Actions. Pull requests test without publishing. Run the Pages workflow manually to republish. A failed check leaves the previous deployment available.

The Pages workflow refreshes on main pushes, manual runs and UTC cron `37 10 * * 6`. Run `python3 scripts/collect.py` before building to refresh locally. The separate schedule guard and CoolCode watchdog cover pages.yml. Update their registrations and the hub documentation if the schedule or paths change. Inspect data/status.json for the actual check time.
Scheduled runs publish the fresh build directly to Pages. To update the offline edition, commit a checked local refresh.

The fixed chartStreets list starts with the 60 names with the most retained rows across the launch files. Edit that list to expand the small annual.json export for Data Drawer. Absent street-years in a covered year have zero matching rows.

Select an address or type # followed by a house number for an exact match and its complete history. The Data Drawer link compares unfiltered street totals for supported names.
