import {boxes, reviewed} from "./bc-config.mjs"

export const number = n => n.toLocaleString("en-CA")
export const cityKey = v => v.trim().replace(/\s+/g, " ").normalize("NFC").toUpperCase()
export const missing = "City not listed"
export const label = v => v === "" ? "All BC" : v === "?" ? missing : v
export const normal = s => s.trim().toUpperCase().normalize("NFD").replace(/\p{M}/gu, "")
export function makeRows(data) {
  if (!Array.isArray(data.rows) || !data.rows.length) throw new Error("Missing licence rows")
  const ids = new Set()
  return data.rows.map(fields => {
    if (fields.length !== 6 || fields.some(v => typeof v !== "string") || ids.has(fields[0])) {
      throw new Error("Review licence identifiers")
    }
    const [id, type, sub, name, city, jurisdiction] = fields
    ids.add(id)
    return {id, type, sub, name, city: cityKey(city) || "?", jurisdiction, fields,
      search: normal(id + " " + name)}
  })
}
export function categories(rows) {
  const all = new Map()
  for (const {type,sub} of rows) {
    if (!all.has(type)) all.set(type,new Set())
    if (sub) all.get(type).add(sub)
  }
  return [...all.keys()].sort().flatMap(k => [k,...[...all.get(k)].sort()])
}
export const matchesType = (r,k) => !k || r.type===k || r.sub===k
export function summarize(rows, type) {
  const cities = new Map()
  const counts = new Map()
  let total = 0
  for (const r of rows) {
    if (!cities.has(r.city)) cities.set(r.city, {city:r.city,all:0,n:0})
    const city = cities.get(r.city)
    city.all++
    for (const k of [r.type,r.sub]) if (k) counts.set(k,1+(counts.get(k)||0))
    if (matchesType(r,type)) {
      city.n++
      total++
    }
  }
  const ranked = [...cities.values()].filter(c=>c.n).sort((a,b) => b.n-a.n || a.city.localeCompare(b.city))
  cities.set("",{city:"",all:rows.length,n:total})
  return {counts,ranked,cities,total}
}
export function search(rows,query,lg) {
  const s = normal(query)
  const terms = s.split(/\s+/)
  return rows.filter(r => (!lg || (r.jurisdiction || "?")===lg) &&
    (s.startsWith("#") ? r.id === s.slice(1).trim() : terms.every(t => r.search.includes(t))))
}
export function changes(older,newer) {
  const before = new Map(older.map(r => [r.id,r]))
  const after = new Map(newer.map(r => [r.id,r]))
  const added=[], absent=[], revised=[]
  for (const row of newer) {
    const previous = before.get(row.id)
    if (!previous) added.push(row)
    else if (row.fields.some((v,i)=>v!==previous.fields[i])) revised.push([previous,row])
  }
  for (const row of older) if (!after.has(row.id)) absent.push(row)
  return {added,absent,revised}
}

export function locate({city,jurisdiction},places) {
  if (!Object.hasOwn(places,city)) return null
  const options = places[city]
  if (options.length===1) return options[0]
  const key = reviewed.get(city+"|"+jurisdiction)
  const matches = options.filter(x=>x[1]===key)
  return matches.length===1 ? matches[0] : null
}
export function pointCounts(rows,places) {
  const keys = new Map()
  let mapped = 0
  for (const r of rows) {
    const point=locate(r,places)
    if (!point) continue
    mapped++
    if (!keys.has(point)) {
      const [name,type,sheet,x,y]=point
      keys.set(point,{name,type,sheet,x,y,city:r.city,n:0})
    }
    keys.get(point).n++
  }
  return {mapped,points:[...keys.values()].sort((a,b)=>b.n-a.n)}
}
// Local equirectangular display, adjusted for the midpoint latitude.
export function projection(view) {
  const [w,s,e,n]=boxes[view] || boxes.bc
  const k=Math.cos((s+n)*Math.PI/360)
  const scale=Math.min(580/((e-w)*k),390/(n-s))
  return {
    inside:(x,y) => x>=w && x<=e && y>=s && y<=n,
    project:(x,y) => [300+(x-(w+e)/2)*scale*k,205-(y-(s+n)/2)*scale]
  }
}
