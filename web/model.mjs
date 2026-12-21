export function group(rows, a, b, filter) {
  const m = new Map();
  for (const r of rows) {
    if (r[0] !== a && r[0] !== b) continue;
    let pair = m.get(r[1]) || [[], []];
    if (r[0] === a) pair[0].push(r);
    if (r[0] === b) pair[1].push(r);
    m.set(r[1], pair);
  }
  let names = (rows) =>
    JSON.stringify([...new Set(rows.map((r) => r[3].toUpperCase()))].sort());
  return [...m]
    .filter(([, [x, y]]) =>
      filter === "change"
        ? names(x) !== names(y)
        : filter === "first"
          ? !y.length
          : filter === "second"
            ? !x.length
            : filter === "both"
              ? x.length && y.length
              : true,
    )
    .sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true }));
}
export function find(streets, text) {
  let norm = (s) =>
    s
      .toUpperCase()
      .replace(/STREET\b/g, "ST")
      .replace(/AVENUE\b/g, "AV")
      .replace(/WEST\b/g, "W")
      .replace(/EAST\b/g, "E")
      .replace(/[^A-Z0-9]/g, "");
  let q = norm(text);
  return streets
    .filter(([s]) => norm(s).includes(q))
    .sort(
      (a, b) =>
        Number(norm(b[0]) === q) - Number(norm(a[0]) === q) || b[2] - a[2],
    );
}

// Count distinct house numbers, keeping all units at one address together.
export function addressCounts(groups) {
  const counts = { all: groups.length, first: 0, both: 0, second: 0 };
  for (const [, [first, second]] of groups)
    counts[first.length ? (second.length ? "both" : "first") : "second"]++;
  return counts;
}
