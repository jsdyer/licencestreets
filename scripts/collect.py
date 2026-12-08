"""Pack public street-addressed records into independently downloadable groups."""

from source import *
import csv, io, gzip, hashlib, collections, shutil


def clean(x):
    return " ".join(x.split())


def year(x):
    n = int(x)
    return n if n > 100 else (1900 if n >= 90 else 2000) + n


def group(s):
    return hashlib.sha256(s.encode()).hexdigest()[:2]


def run():
    cfg = read(ROOT / "web/config.json")
    street = collections.defaultdict(list)
    totals = collections.Counter()
    urls = []
    for i, (file, lo, hi) in enumerate(cfg["files"], 1):
        url = (
            "https://opendata.vancouver.ca/api/explore/v2.1/catalog/datasets/"
            + file
            + "/exports/csv?select=folderyear,house,street,businessname,businesstradename,businesstype,licencenumber,status,unit,city&where=city%3D%27Vancouver%27&limit=-1"
        )
        urls.append(url)
        print(file, flush=True)
        buf = (
            Path(os.environ["SEED"], "v" + str(i)).read_bytes()
            if "SEED" in os.environ
            else get(url)
        )
        seen = 0
        for r in csv.DictReader(
            io.TextIOWrapper(io.BytesIO(buf), encoding="utf-8-sig", newline=""),
            delimiter=";",
        ):
            y = year(r["folderyear"])
            s = clean(r["street"]).upper()
            h = clean(r["house"])
            b = clean(r["businesstradename"] or r["businessname"])
            if (
                not lo <= y <= hi
                or not s
                or not h
                or not b
                or not any(c.isdigit() for c in h)
            ):
                continue
            street[s].append(
                [
                    y,
                    h,
                    clean(r["unit"]),
                    b,
                    r["businesstype"],
                    r["licencenumber"],
                    r["status"],
                    i - 1,
                ]
            )
            totals[y] += 1
            seen += 1
        if seen < 10000:
            raise ValueError("Incomplete city export " + file)
    previous = (
        read(OUT / "index.json")["totals"] if (OUT / "index.json").exists() else {}
    )
    if any(totals[int(y)] < n * 0.8 for y, n in previous.items()):
        raise ValueError("Large coverage loss, inspect city export")
    buckets = collections.defaultdict(dict)
    idx = []
    for s in sorted(street):
        b = group(s)
        buckets[b][s] = sorted(street[s])
        idx.append([s, b, len(street[s])])
    for b, items in buckets.items():
        body = json.dumps(items, ensure_ascii=False, separators=(",", ":")).encode()
        (OUT / (b + ".bin")).write_bytes(gzip.compress(body, compresslevel=5, mtime=0))
    write(
        OUT / "index.json",
        dict(streets=idx, totals=dict(sorted(totals.items())), urls=urls),
    )
    summary = {
        name: dict(sorted(collections.Counter(r[0] for r in street[name]).items()))
        for name in cfg["chartStreets"]
        if name in street
    }
    write(OUT / "annual.json", dict(years=sorted(totals), streets=summary))
    status(sum(totals.values()), streets=len(idx))


if __name__ == "__main__":
    run()
