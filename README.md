# Licence Streets

By Jeffrey Dyer · [Open Licence Streets](https://coolcode.ca/licencestreets/)

Choose a Vancouver street and compare two licence years, one address at a time. Follow a storefront through the city’s annual records. The BC directory compares provincial liquor licences by address city and licence type.

<!-- coolcode:guide -->
Compare Main Street in 1998 and 2025, then open an address history. In BC liquor licences, compare wineries in Langley and Kelowna or look up a licence by its exact number.
<!-- /coolcode:guide -->

## Explore a Vancouver street

The four counts group matching licence rows by house number on the selected street after the business and status filters. Each address counts once even when several units share a building. The two single-year counts and the count in both years add up to all addresses for distinct years. Choose a count to filter the address list. A missing row cannot establish closure.

Use **Swap years** to switch the columns. The chart sets the second year by default. Choose **First year** above the chart to set the other column instead. Left and right arrow keys move between bars. Enter selects a year.

Follow a house number to see its complete history. **Back to address list** restores the earlier filters and selected row in this tab. An address link opens directly at that house number.

## Coverage and privacy

City of Vancouver business licence files cover three overlapping publication periods. The page links to original publishers and explains the limitations beside the results. Data entered in the controls is handled in the browser. Only non-sensitive, shareable selections use URL fragments. Following an external link contacts its publisher. The standard CoolCode aggregate counter receives the tool ID.

## Expand or customize

Set the initial street, years and non-overlapping source ranges in web/config.json. The weekly importer selects address and licence fields from City exports, checks coverage and packs sorted street rows into gzip groups. Only the group for the selected street downloads. Keep previously cited years when adding a new file. The display uses folderyear, house, unit, trade or business name, businesstype, licencenumber and status.

### BC liquor directory

The province lists a rolling all-establishments workbook on its [publication page](https://www2.gov.bc.ca/gov/content/employment-business/business/liquor-regulation-licensing/liquor-licence-permits/liquor-resources-information/bc-liquor-licensed-establishment-locations). The [catalogue](https://catalogue.data.gov.bc.ca/dataset/2b71813e-fb00-4a8a-a60e-a67a46c81d2d) describes a two-week update cycle and excludes pending applications. Each saved edition is reviewed manually. The weekly Vancouver job never changes this directory. As of December 18, 2026 we found one comparable full workbook, no list of earlier editions and no separate field dictionary. The publication page and worksheet headers define the fields. Separate family foodservice and store relocation lists have different scopes.

[Explore BC liquor licences](https://coolcode.ca/licencestreets/bc/) or [compare breweries in Langley and Kelowna](https://coolcode.ca/licencestreets/bc/#date=2026-12-16&city=LANGLEY&compare=KELOWNA&type=Brewery). The December 16, 2026 page date identifies the publication. Each of the 10,555 distinct numbers in the first sheet counts once. The export and map measure listed licences, which can include several for one business. Two source labels contain the word “test” or “tests” (312465 and 999999). Both are marked for review in the results and in the JSON field `testLikeNames`. We retain them in the source counts. This directory cannot establish whether a business is operating or a licence remains valid.

- The JSON keeps the original licence number as text, licence type, subcategory, establishment name, address city and LG / IN jurisdiction. We normalize spacing and Unicode and remove a trailing repeat of the same licence number in parentheses. Blank names (442) and cities (455) remain blank. We exclude separate holder, operator, street and postal address fields, hidden columns, metadata and other sheets. A business name can mention a location.
- Counts by city group case and spacing variants only. The 412 non-empty labels can span several jurisdictions. Compare the selected category with all licence numbers under each label. Winery (428), Brewery (253) and Distillery (132) are part of Manufacturer (829). Adding a parent category to its subcategories would count some numbers twice.
- The [BC Gazetteer](https://catalogue.data.gov.bc.ca/dataset/bc-gazetteer) edition from August 12, 2026 provides names, mapsheet codes, [feature types](https://apps.gov.bc.ca/pub/bcgnws/featureTypes?outputFormat=pdf) and WGS84 points. We match an exact normalized city label against populated-place classes in `scripts/bc.py`. For duplicate names, `web/bc-config.mjs` lists reviewed jurisdiction and municipal feature type pairs. We only plot a single resulting match. A point shows a place name, with no claim of a storefront location. Of 10,555 licences, 9,620 matched. All 935 others remain searchable. The additional [Natural Earth 1:50m provincial outline](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-1-states-provinces/) is [public domain](https://www.naturalearthdata.com/about/terms-of-use/).
- Contains information licensed under the [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/data-policies/open-data/open-government-licence-bc). The licence permits retaining and redistributing the licensed data with credit and excludes personal information. We keep only reviewed directory fields. No locations or search queries are sent to a geocoder. Search text stays in the browser. URL fragments can include city, type, jurisdiction, edition or a selected public licence number.
- With two saved editions, the latest one offers a province-wide comparison to an earlier one using exact licence numbers. A revised row differs in one or more of the five other retained fields. A number appearing or disappearing alone cannot establish an opening, closure or enforcement action. Gaps between captures can hide intervening changes.

Edit `initial`, `shortcuts`, `pageSize` or `boxes` in `web/bc-config.mjs` to change the first comparison, province-wide shortcuts, batch size or map bounds. New labels come from each edition automatically. Review any extra tie-breaking rules against the Gazetteer and source jurisdictions.

### Reviewing another BC edition

Keep the original workbook outside the checkout. Confirm the publisher, licensing, workbook scope, dates and six visible columns before importing. The local import needs openpyxl. Builds and verification use the standard library. This example reproduces the December edition if you already have the matching source file. The province replaces its file at the same URL.

```sh
python3 -m pip install openpyxl==3.1.5
python3 scripts/bc.py --workbook /path/to/file.xlsx --published 2026-12-16 --review 2026-12-18
```

Substitute the publication and retrieval dates. This prints proposed metadata without writing files. Independently check source counts, missing values, category changes, the raw file hash, and possible contact or personal text in the retained fields. Resolve any changes to the field or category allowlists in `scripts/bc.py` before accepting a new schema. Append the reviewed metadata to `scripts/bc-editions.json` in date order, keeping earlier entries intact. Then run the import using the matching publication date.

```sh
python3 scripts/bc.py --workbook /path/to/file.xlsx --published 2026-12-16
python3 scripts/bc.py
```

The import writes a dated JSON file and index under `web/data/bc/`. Existing editions cannot be overwritten with different contents. To reproduce the map, fetch the exact `GAZETTEER` and `GEOJSON` inputs in `scripts/bc.py` and run `python3 scripts/bc.py --map /path/to/gazetteer.csv /path/to/ne.geojson`. Test the map with the pinned historical edition after any change. The build rechecks the index, metadata, counts and digests offline. Run the checks below and commit the reviewed registry, dated JSON and index together. Keep raw workbooks out of Git.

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

The Pages workflow refreshes Vancouver on main pushes, manual runs and UTC cron `37 10 * * 6`. Run `python3 scripts/collect.py` before building to refresh locally. The separate schedule guard and CoolCode watchdog cover pages.yml. Update their registrations and the hub documentation if the schedule or paths change. Inspect data/status.json for the actual check time.
Scheduled runs publish the fresh build directly to Pages. To update the offline edition, commit a checked local refresh.

The fixed chartStreets list starts with the 60 names with the most retained rows across the launch files. Edit that list to expand the small annual.json export for Data Drawer. Absent street-years in a covered year have zero matching rows.

Select an address or type # followed by a house number for an exact match and its complete history. The Data Drawer link compares unfiltered street totals for supported names.
