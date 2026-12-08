import {
  $,
  num,
  norm,
  params,
  state,
  el,
  cls,
  link,
  btn,
  opt,
  bar,
  data,
  fail,
  save,
  table,
  today,
} from "./ui.mjs";
import * as M from "./model.mjs";

Promise.all([data(), data("config.json"), data("data/status.json")])
  .then(async ([doc, c, s]) => {
    let p = params(),
      sel = $("street"),
      a = $("a"),
      b = $("b"),
      q = $("q"),
      f = $("filter"),
      st = $("status"),
      years = Object.keys(doc.totals),
      street = "",
      rows = [],
      ticket = 0,
      limit = 20;
    for (let y of years) {
      opt(a, y);
      opt(b, y);
    }
    a.value = years.includes(p.get("a")) ? p.get("a") : c.from;
    b.value = years.includes(p.get("b")) ? p.get("b") : c.to;
    q.value = p.get("q") || "";
    f.value = p.get("filter") || "";
    const source = (i) =>
      "https://opendata.vancouver.ca/explore/dataset/" +
      c.files[i][0] +
      "/table/";
    c.files.forEach(([file, lo, hi], i) =>
      $("files").append(
        el(
          "p",
          link(file, source(i)),
          " · " + lo + "–" + Math.min(hi, +years.at(-1)) + " · ",
          link("Download source CSV", doc.urls[i]),
        ),
      ),
    );
    function options(text) {
      sel.replaceChildren();
      for (let [s, , n] of M.find(doc.streets, text))
        opt(sel, s, s + " · " + num(n));
      if (!sel.options.length) opt(sel, "", "No matching street");
    }
    async function load() {
      let id = ++ticket,
        key = sel.value;
      $("error").textContent = "";
      $("stamp").textContent = key
        ? "Loading " + key + "…"
        : "Try another street name.";
      $("blocks").replaceChildren();
      $("years").replaceChildren();
      $("count").textContent = "";
      $("title").textContent = "Licence rows by year";
      street = "";
      rows = [];
      if (!key) return;
      let [, bucket] = doc.streets.find((x) => x[0] === key),
        res = await fetch("./data/" + bucket + ".bin");
      if (!res.ok) throw Error("Street file unavailable");
      let body = await new Response(
        res.body.pipeThrough(new DecompressionStream("gzip")),
      ).json();
      if (ticket !== id) return;
      rows = body[key];
      street = key;
      st.replaceChildren();
      opt(st, "", "All statuses");
      for (let v of [...new Set(rows.map((x) => x[6]))].sort()) opt(st, v);
      if ([...st.options].some((o) => o.value === p.get("status")))
        st.value = p.get("status");
      p = new URLSearchParams();
      $("stamp").textContent =
        num(rows.length) +
        " rows on this street · " +
        num(s.records) +
        " across " +
        num(s.streets) +
        " street names · City files checked " +
        s.checked_at.slice(0, 10);
      draw();
      document.body.id = "ready";
    }
    function record(r) {
      return cls(
        "div",
        "record",
        el("strong", r[3]),
        el("div", (r[2] ? "Unit " + r[2] + " · " : "") + r[4]),
        el("small", r[6] + " · ", link(r[5], source(r[7]))),
      );
    }
    function draw(reset = true) {
      if (!street) return;
      if (reset) limit = 20;
      state({
        street,
        a: a.value,
        b: b.value,
        q: q.value,
        status: st.value,
        filter: f.value,
      });
      let needle = norm(q.value),
        hits = rows.filter(
          (r) =>
            (!st.value || st.value === r[6]) &&
            (!needle ||
              (needle.startsWith("#")
                ? norm(r[1]) === needle.slice(1)
                : norm(r.slice(1, 6).join(" ")).includes(needle))),
        ),
        totals = {};
      for (let r of hits) totals[r[0]] = (totals[r[0]] || 0) + 1;
      let max = Math.max(1, ...Object.values(totals));
      $("title").textContent = street + " · licence rows by year";
      $("years").replaceChildren(
        ...years.map((y) => {
          let n = totals[y] || 0,
            z = btn(
              "",
              () => {
                b.value = y;
                draw();
              },
              a.value === y || b.value === y,
            ),
            col = el("i");
          col.style.height = (100 * n) / max + "px";
          z.append(el("small", num(n)), col, el("strong", y));
          z.setAttribute("aria-label", y + " · " + n + " matching rows");
          return z;
        }),
      );
      const history = $("history");
      const params = new URLSearchParams({ drawer: "streets" });
      if (c.chartStreets.includes(street)) {
        params.set("id", street);
        params.set("from", Math.min(+a.value, +b.value) + "-01");
        params.set("to", Math.max(+a.value, +b.value) + "-01");
        history.textContent =
          "Compare all " +
          street +
          " licence rows with another street in Data Drawer";
      } else history.textContent = "Compare 60 selected streets in Data Drawer";
      history.href = "https://coolcode.ca/datadrawer/?" + params + "#explore";
      let groups = M.group(hits, +a.value, +b.value, f.value);
      if (needle.startsWith("#") && !groups.length && !f.value && hits.length)
        groups = [[hits[0][1], [[], []]]];
      $("count").textContent =
        num(groups.length) + " addresses · " + a.value + " and " + b.value;
      $("more").hidden = groups.length <= limit;
      $("blocks").replaceChildren(
        ...groups.slice(0, limit).map(([h, pair]) => {
          let d = el(
            "details",
            el("summary", "Full address history · all units and statuses"),
          );
          d.ontoggle = () => {
            if (d.open && d.children.length === 1)
              for (let r of rows.filter((x) => x[1] === h))
                d.append(
                  el("div", cls("span", "tag", String(r[0])), record(r)),
                );
          };
          if (needle.startsWith("#")) d.open = true;
          let url =
            "#" +
            new URLSearchParams({ street, a: a.value, b: b.value, q: "#" + h });
          let address = link(h + " " + street, url);
          address.onclick = (ev) => {
            if (ev.ctrlKey || ev.metaKey) return;
            ev.preventDefault();
            q.value = "#" + h;
            st.value = f.value = "";
            draw();
            $("count").scrollIntoView();
          };
          return el(
            "article",
            el("h3", address),
            cls(
              "div",
              "pair",
              ...pair.map((list, i) =>
                el(
                  "div",
                  cls("span", "tag", i ? b.value : a.value),
                  ...(list.length
                    ? list.map(record)
                    : [el("p", "No matching row")]),
                ),
              ),
            ),
            d,
          );
        }),
      );
      if (!groups.length)
        $("blocks").textContent =
          "No matching addresses in this pair. Try another year or clear the filters.";
    }
    $("search").oninput = () => {
      options($("search").value);
      load().catch(fail);
    };
    sel.onchange = () => load().catch(fail);
    a.onchange =
      b.onchange =
      st.onchange =
      f.onchange =
      q.oninput =
        () => draw();
    $("more").onclick = () => {
      limit += 20;
      draw(false);
    };
    $("reset").onclick = () => {
      q.value = f.value = st.value = "";
      draw();
    };
    for (let name of ["MAIN ST", "W BROADWAY", "GRANVILLE ST", "COMMERCIAL DR"])
      if (doc.streets.some((x) => x[0] === name))
        $("examples").append(
          btn(name, () => {
            $("search").value = q.value = "";
            options("");
            sel.value = name;
            load().catch(fail);
          }),
        );
    options("");
    sel.value = doc.streets.some((x) => x[0] === p.get("street"))
      ? p.get("street")
      : c.street;
    await load();
  })
  .catch(fail);
