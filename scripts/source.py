from pathlib import Path
import json, datetime as dt, os, urllib.request as net, time

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/data"


def read(p):
    return json.loads(Path(p).read_text())


def write(p, v):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(
        json.dumps(v, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n"
    )


def now():
    return (
        dt.datetime.now(dt.timezone.utc)
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z")
    )


def get(url):
    for i in range(3):
        try:
            with net.urlopen(
                net.Request(
                    url,
                    headers={
                        "User-Agent": "CoolCode public data (+https://coolcode.ca/)"
                    },
                ),
                timeout=240,
            ) as r:
                return r.read()
        except OSError:
            if i == 2:
                raise
            time.sleep(3 * (i + 1))


def status(n, **kw):
    v = dict(checked_at=now(), records=n, **kw)
    write(OUT / "status.json", v)
    print(v)
