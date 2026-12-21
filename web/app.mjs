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
      limit = 20,
      back = null;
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
      back = null;
      $("address-stats").hidden = $("return").hidden = $("more").hidden = true;
      $("jump").disabled = true;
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
    function showResults() {
      $("count").focus({ preventScroll: true });
      $("count").scrollIntoView({ block: "start" });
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
                $($("target").value).value = y;
                draw();
                $("years").querySelector('[data-year="' + y + '"]').focus({preventScroll: true});
              },
              a.value === y || b.value === y,
            ),
            col = el("i");
          col.style.height = (100 * n) / max + "px";
          z.dataset.year = y;
          z.classList.toggle("first-year", y === a.value);
          z.classList.toggle("second-year", y === b.value);
          z.append(el("small", num(n)), col, el("strong", y));
          z.setAttribute("aria-label", y + " · " + n + " matching rows");
          return z;
        }),
      );
      const chosen = $("years").querySelector('[data-year="' + $($("target").value).value + '"]');
      if (chosen && reset)
        $("years").scrollLeft = chosen.offsetLeft - ($("years").clientWidth - chosen.offsetWidth) / 2;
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
      const all = M.group(hits, +a.value, +b.value, "");
      const counts = M.addressCounts(all);
      const labels = {
        all: "All addresses",
        first: a.value + " only",
        both: a.value === b.value ? "In " + a.value : "In both years",
        second: b.value + " only",
      };
      $("address-stats").hidden = false;
      for (const button of $("address-stats").children) {
        const key = button.id;
        button.replaceChildren(el("strong", num(counts[key])), el("span", labels[key]));
        button.setAttribute("aria-pressed", String(f.value === button.dataset.view));
        button.hidden = a.value === b.value && ["first", "second"].includes(key);
      }
      $("jump").disabled = false;
      $("return").hidden = !back || !needle.startsWith("#");
      let groups = f.value ? M.group(hits, +a.value, +b.value, f.value) : all;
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
            if (!q.value.trim().startsWith("#"))
              back = {q:q.value, status:st.value, filter:f.value, limit, address:h};
            q.value = "#" + h;
            st.value = f.value = "";
            draw();
            showResults();
          };
          address.dataset.house = h;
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
    $("swap").onclick = () => {
      [a.value,b.value] = [b.value,a.value];
      draw();
    };
    $("jump").onclick = showResults;
    $("return").onclick = () => {
      if (!back) return;
      const {q:term,status,filter,limit:amount,address} = back;
      back = null;
      q.value = term;
      st.value = status;
      f.value = filter;
      limit = amount;
      draw(false);
      const item = [...$("blocks").querySelectorAll("[data-house]")].find(x=>x.dataset.house===address);
      if (item) item.focus();
      else showResults();
    };
    $("years").onkeydown = (event) => {
      const list = [...$("years").children];
      const i = list.indexOf(event.target);
      if (i < 0) return;
      const dest = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:list.length-1}[event.key];
      if (typeof dest !== "number") return;
      event.preventDefault();
      list[dest]?.focus();
    };
    $("target").onchange = () => draw(false);
    for (const button of $("address-stats").children)
      button.onclick = () => {
        f.value = button.dataset.view;
        draw();
        showResults();
      };
    $("more").onclick = () => {
      limit += 20;
      draw(false);
    };
    $("reset").onclick = () => {
      back = null;
      q.value = f.value = st.value = "";
      draw();
    };
    for (let name of ["MAIN ST", "W BROADWAY", "GRANVILLE ST", "COMMERCIAL DR"])
      if (doc.streets.some((x) => x[0] === name))
        $("examples").append(
          btn(name, () => {
            $("search").value = q.value = f.value = "";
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
