"""Review a dated LCRB workbook locally. Only six public fields reach the site."""
import argparse
from collections import Counter, defaultdict
import csv
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import re
import unicodedata
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'web/data/bc'
REVIEW = ROOT / 'scripts/bc-editions.json'
BOOK = 'https://www2.gov.bc.ca/assets/gov/employment-business-and-economic-development/business-management/liquor-regulation-licensing/reports/all_liquor_licensed_establishments_in_bc.xlsx'
PAGE = 'https://www2.gov.bc.ca/gov/content/employment-business/business/liquor-regulation-licensing/liquor-licence-permits/liquor-resources-information/bc-liquor-licensed-establishment-locations'
CATALOGUE = 'https://catalogue.data.gov.bc.ca/dataset/2b71813e-fb00-4a8a-a60e-a67a46c81d2d'
LICENCE = 'https://www2.gov.bc.ca/gov/content/data/policy-standards/data-policies/open-data/open-government-licence-bc'
CREDIT = 'Contains information licensed under the Open Government Licence – British Columbia.'
SHEET = 'Liquor Web Stats Active Lic...'
FIELDS = {4:'Licence Number', 5:'Licence Type', 6:'Licence Sub Category Id', 7:'Establishment',
          9:'Establishment Address City', 10:'LG / IN'}
TYPES = {'Food Primary', 'Liquor Primary', 'Manufacturer', 'Licensee Retail Store', 'Agent',
         'Liquor Primary Club', 'Rural Licensee Retail Store', 'UBrew and UVin', 'Wine Store', 'Catering'}
SUBTYPES = {'Manufacturer':{'Winery','Brewery','Distillery','Co-Packer',''},
            'Wine Store':{'BC VQA Store','Off-Site Wine Store','Special Wine Store','Sacramental Wine Store'}}
NO_CONTACT = re.compile(r'\S+@\S+\.\S+|\d{3}[). -]*\d{3}[. -]*\d{4}|https?://', re.I)
GAZETTEER = 'https://catalogue.data.gov.bc.ca/dataset/d92224ee-03ef-4904-be53-b677d8e01ac4/resource/69738aa8-2cc0-4975-aec6-4dc2e30990bf/download/bc-gazetteer-2026-08-12.csv'
GEOJSON = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_1_states_provinces.geojson'
GAZ_HASH = '52f848c205d6449cc4d5d07eb3c544c11ed30f39d14de42cd548ccbbc32e8ffd'
NE_HASH = '69a0e06e640b2d505858ae1cb63034e4677f3000b35a98e16312932b98c426b9'
# City, town, village, resort, district municipality and populated community classes.
PLACE_CODES = {'1','2','3','16','35','39','104','108','121','186','187','200'}


def check(condition, message='BC release differs from review'):
    if not condition:
        raise ValueError(message)


def pack(data):
    return (json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False)+'\n').encode()


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def clean(value):
    if value is None:
        return ''
    check(isinstance(value, str), 'Unexpected data type')
    return unicodedata.normalize('NFC', ' '.join(value.split()))


def selected(rows):
    """Normalize the six visible columns, preserving licence numbers as strings."""
    output = []
    seen = set()
    for row in rows:
        check(len(row) == len(FIELDS))
        code, kind, sub, name, city, lg = map(clean, row)
        check(re.fullmatch('[0-9]{3,6}', code) and code not in seen, 'Invalid or repeated licence number')
        seen.add(code)
        check(kind in TYPES and sub in SUBTYPES.get(kind, {''}), 'Review new licence categories')
        name = name.removesuffix(f'({code})').strip()
        check(not any(len(v)>160 or NO_CONTACT.search(v) or '<' in v or '>' in v
                      for v in (name, city, lg)), 'Review possible non-directory text')
        output.append([code,kind,sub,name,city,lg])
    return sorted(output)


def visible_rows(path, edition):
    from openpyxl import load_workbook  # optional import tool, never a build dependency
    check(not path.resolve().is_relative_to(ROOT), 'Keep the workbook outside this repository')
    check(digest(path) == edition['sha256'], 'Check publication date and workbook digest')
    with ZipFile(path) as archive:
        check(sum(x.file_size for x in archive.infolist()) < 150_000_000)
        root = ET.fromstring(archive.read('xl/workbook.xml'))
        first = root.find('{*}sheets')[0]
        check(first.get('name') == SHEET and first.get('state', 'visible')=='visible')
        rid = first.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
        rel = ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))
        part = next(x.get('Target') for x in rel if x.get('Id') == rid)
        check(part in ('worksheets/sheet1.xml','/xl/worksheets/sheet1.xml'))
        tab = ET.fromstring(archive.read('xl/worksheets/sheet1.xml'))
        for col in tab.findall('.//{*}col'):
            if col.get('hidden') in ('true','1'):
                check(not any(int(col.get('min')) <= n <= int(col.get('max')) for n in FIELDS))
        check(not any(r.get('hidden') in ('true','1') for r in tab.findall('.//{*}row')))
        check(tab.find('.//{*}f') is None)
    book = load_workbook(path, read_only=True, data_only=False, keep_links=False)
    try:
        sheet = book[SHEET]
        check(sheet.max_row > 1 and sheet.max_column == 14)
        if 'count' in edition:
            check(sheet.max_row == edition['count']+1)
        rows = sheet.iter_rows(min_col=4, max_col=10, values_only=True)
        select = lambda row: [row[i-4] for i in FIELDS]
        check(select(next(rows)) == list(FIELDS.values()), 'Check workbook columns')
        for row in rows:
            yield select(row)
    finally:
        book.close()


def totals(rows):
    return {
        'count': len(rows),
        'types': dict(Counter(row[1] for row in rows).most_common()),
        'subtypes': dict(Counter(row[2] for row in rows).most_common()),
        'missingCity': sum(not r[4] for r in rows),
        'missingName': sum(not r[3] for r in rows),
        'leadingZero': sum(r[0].startswith('0') for r in rows),
        'testLikeNames': [r[0] for r in rows if re.search(r'\btests?\b', r[3], re.I)],
        'rowDigest': sha256(pack(rows)).hexdigest()
    }


def record(edition, rows):
    for name, value in totals(rows).items():
        check(value == edition[name], 'Review normalized ' + name)
    return {'published':edition['published'], 'retrieved':edition['retrieved'],
            'publisher':'BC Liquor and Cannabis Regulation Branch', 'catalogue':CATALOGUE,
            'page':PAGE,'source':edition['source'],'sourceSha256':edition['sha256'],
            'testLikeNames':edition['testLikeNames'],
            'licence':LICENCE,'credit':CREDIT,'sheet':SHEET,'columns':list(FIELDS.values()),'rows':rows}


def places(gaz, shape):
    check(digest(gaz) == GAZ_HASH and digest(shape) == NE_HASH, 'Review geographic input edition')
    options = defaultdict(list)
    with gaz.open(encoding='utf-8-sig', newline='') as f:
        for r in csv.DictReader(f):
            if r['Feature Type Code'] not in PLACE_CODES:
                continue
            x,y = (round(float(r[k]),6) for k in ('LongDD','LatDD'))
            check(r['Datum']=='WGS84' and -140<x<-113 and 48<y<=60.01)
            name = clean(r['Official Name'])
            options[name.upper()].append([name,r['Feature Type'],r['Mapsheet'],x,y])
    bc = [f['geometry'] for f in json.loads(shape.read_bytes())['features']
          if f['properties']['iso_3166_2']=='CA-BC']
    check(len(bc)==1 and bc[0]['type']=='MultiPolygon')
    return {'gazetteer':GAZETTEER,'published':'2026-08-12','credit':CREDIT,'licence':LICENCE,
            'outline':GEOJSON,'source':'Natural Earth 1:50m Admin 1 (v5.1.2 distribution)',
            'rings':[[[round(x,4),round(y,4)] for x,y in ring]
                     for polygon in bc[0]['coordinates'] for ring in polygon],
            'places':dict(sorted(options.items()))}


def editions():
    review = json.loads(REVIEW.read_bytes())
    dates = [v['published'] for v in review['editions']]
    check(dates and dates == sorted(set(dates)), 'Edition dates must be unique and chronological')
    for item in review['editions']:
        check(date.fromisoformat(item['published']) <= date.fromisoformat(item['retrieved']))
        check(item['source'] == BOOK and re.fullmatch('[a-f0-9]{64}',item['sha256']))
    return review


def index(review):
    return [{'published':e['published'],'retrieved':e['retrieved'],'count':e['count']}
            for e in review['editions']]


def verify(folder):
    review = editions()
    check(set(p.name for p in folder.iterdir()) ==
          {'index.json','places.json',*(e['published']+'.json' for e in review['editions'])})
    check((folder/'index.json').read_bytes() == pack(index(review)))
    check(digest(folder/'places.json') == review['mapDigest'])
    for item in review['editions']:
        path = folder/(item['published']+'.json')
        blob = path.read_bytes()
        rows = json.loads(blob)['rows']
        check(blob == pack(record(item,rows)), 'Check BC edition and metadata')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--workbook', type=Path)
    p.add_argument('--published')
    p.add_argument('--review', metavar='RETRIEVAL_DATE',
                   help='Print proposed edition metadata for manual review without writing any files')
    p.add_argument('--map', type=Path, nargs=2, metavar=('GAZETTEER','NATURAL_EARTH'))
    args = p.parse_args()
    if args.review:
        if not args.workbook or not args.published or args.map:
            p.error('--review needs --published and --workbook only')
        check(date.fromisoformat(args.published) <= date.fromisoformat(args.review))
        proposed = {'published': args.published, 'retrieved': args.review,
                    'source': BOOK, 'sha256': digest(args.workbook)}
        rows = selected(visible_rows(args.workbook, proposed))
        print(json.dumps({**proposed, **totals(rows)}, indent=2))
        return
    review = editions()
    files = {}
    if args.workbook:
        item = next((v for v in review['editions'] if v['published']==args.published), None)
        check(item, 'Add a dated review before importing')
        rows = selected(visible_rows(args.workbook,item))
        files[item['published']+'.json'] = pack(record(item,rows))
        files['index.json'] = pack(index(review))
    if args.map:
        geo = pack(places(*args.map))
        check(sha256(geo).hexdigest()==review['mapDigest'])
        files['places.json'] = geo
    for filename, body in files.items():
        target = PUBLIC/filename
        check(not target.exists() or filename=='index.json' or target.read_bytes()==body,
              'Preserve previous editions. Review the conflict before replacing a file.')
    for filename, body in files.items():
        target = PUBLIC/filename
        staged = target.with_suffix('.tmp')
        staged.write_bytes(body)
        staged.replace(target)
    verify(PUBLIC)
    print('Verified BC editions',index(review))


if __name__=='__main__':
    main()
