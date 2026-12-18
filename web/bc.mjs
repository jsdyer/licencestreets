import {initial, shortcuts, pageSize} from "./bc-config.mjs"
import {number, cityKey, label, normal, makeRows, categories, matchesType,
  summarize, search, changes, pointCounts, projection} from "./bc-model.mjs"

const get = id => document.getElementById(id)
const el = (tag,text,cls) => {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  if (cls) node.className = cls
  return node
}
const svg = (tag, attrs) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg",tag)
  for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v)
  return node
}
const add = (id,label,value) => get(id).add(new Option(label,value))
const empty = "All licence types"
const loads = new Map()
let editions,geo,current,rows,summary,matches,scoped,displayed,city,type,other
let navigation=0, compareRequest=0
const fetchJSON = async filename => {
  const response = await fetch("../data/bc/"+filename+".json")
  if (!response.ok) throw new Error("BC edition unavailable")
  return response.json()
}
function load(key) {
  if (!editions.some(e=>e.published===key)) throw new Error("Unknown edition")
  if (!loads.has(key)) loads.set(key, fetchJSON(key).then(data=>{
    if (data.published!==key || data.rows.length!==editions.find(e=>e.published===key).count) {
      throw new Error("BC edition mismatch")
    }
    return {data,list:makeRows(data)}
  }).catch(err=>{loads.delete(key);throw err}))
  return loads.get(key)
}
function sync() {
  const hash = new URLSearchParams({date:current.published,city,compare:other,type})
  if (get("jurisdiction").value) hash.set("lg",get("jurisdiction").value)
  history.replaceState(null,"","#"+hash)
}
function setCity(chosen) {
  if (chosen===other) get("other").value = city
  get("city").value=chosen
  refresh()
}
function compare() {
  const output = get("comparison")
  output.replaceChildren()
  for (const key of [city,other]) {
    const {n,all}=summary.cities.get(key)
    const btn=el("button")
    const pair=el("span",null,"pair")
    const percent=n/all*100
    pair.append(el("span",label(key)),el("strong",number(n),"big"))
    const track=el("span",null,"track")
    const fill=el("span",null,"fill")
    fill.style.width=percent+"%"
    track.append(fill)
    btn.append(pair,el("small",(type||empty)+" · "+percent.toFixed(1)+"% of "+number(all)+" licences"),track)
    btn.title="See these licences"
    btn.onclick=()=>{
      if (city!==key) setCity(key)
      get("query").value=""
      get("jurisdiction").value=""
      updateResults()
      sync()
      get("directory").scrollIntoView()
      get("query").focus({preventScroll:true})
    }
    output.append(btn)
  }
}
function ranking() {
  const list=get("ranking")
  const q=normal(get("city-query").value)
  const ranked=summary.ranked.filter(c=>normal(label(c.city)).includes(q))
  const content=document.createDocumentFragment()
  for (const entry of ranked) {
    const btn=el("button",null,"pick")
    btn.setAttribute("aria-pressed",entry.city===city)
    btn.append(el("span",label(entry.city)),el("strong",number(entry.n)))
    btn.onclick=()=>{
      const position=list.scrollTop
      setCity(entry.city)
      list.scrollTop=position
      list.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true})
    }
    content.append(btn)
  }
  list.replaceChildren(content)
  if (!ranked.length) list.append(el("p","No label matched. Clear the city search or select another category."))
}
function map() {
  const {project,inside}=projection(get("extent").value)
  const frame=svg("svg",{viewBox:"0 0 600 410"})
  const path=geo.rings.map(ring=>"M"+ring.map(([x,y])=>project(x,y).map(Math.round).join(",")).join("L")+"Z").join("")
  frame.append(svg("path",{d:path,"fill-rule":"evenodd"}))
  const {mapped,points}=pointCounts(rows.filter(r=>matchesType(r,type)),geo.places)
  const visible=points.filter(p=>inside(p.x,p.y))
  const labels=[],selected=[]
  const covered=visible.reduce((n,p)=>n+p.n,0)
  const describe=p=>p.name+" · "+p.type+" · "+number(p.n)+" "+(type||"licence")+" "+(p.n===1?"entry":"entries")+" · Sheet "+p.sheet
  const note=get("point")
  note.textContent=visible.length ? number(covered)+" licences in this view. Select a point or a city in the ranking." : "No matched points here. Choose another view or category."
  for (const p of visible) {
    const [x,y]=project(p.x,p.y)
    const active=p.city===city, comparison=p.city===other
    const r=3+13*Math.sqrt(p.n/visible[0].n)
    const circle=svg("circle",{cx:x,cy:y,r,class:active?"current":comparison?"compared":""})
    const tooltip=svg("title",{})
    tooltip.textContent=describe(p)
    circle.append(tooltip)
    circle.onpointerenter=()=>{ note.textContent=describe(p) }
    circle.onclick=()=>{
      setCity(p.city)
      note.textContent=describe(p)+" · Selected "+label(p.city)+" for comparison."
    }
    if (active || comparison) selected.push(circle)
    else frame.append(circle)
  }
  frame.append(...selected)
  const anchors=[...visible].sort((a,b)=>Number(b.city===city)-Number(a.city===city) ||
    Number(b.city===other)-Number(a.city===other) || b.n-a.n)
  for (const p of anchors) {
    if (labels.length>=7) break
    const [x,y]=project(p.x,p.y)
    const width=Math.min(300,p.name.length*9+38)
    const tx=Math.max(4,Math.min(590-width,x+8)), ty=y<26?y+22:y-10
    if (labels.some(b=>Math.abs(b.y-ty)<23 && b.x+b.w+6>tx && tx+width+6>b.x)) continue
    labels.push({x:tx,y:ty,w:width})
    const marker=svg("text",{x:tx,y:ty})
    marker.textContent=p.name+" "+number(p.n)
    frame.append(marker)
  }
  get("plot").replaceChildren(frame)
  get("coverage").textContent=number(mapped)+" of "+number(summary.total)+" licences matched a place across BC. "+
    number(summary.total-mapped)+" lacked a unique or confirmed match. A city with multiple jurisdictions can have several points."
  get("map-title").textContent=(type||"All licences")+" by address city"
}
function card(r) {
  const node=el("article")
  const first=el("div"),second=el("div"),third=el("div")
  const link=el("a","Licence "+r.id)
  link.href="#"+new URLSearchParams({date:current.published,id:r.id})
  first.append(el("h3",r.name || "Establishment name not listed"),link)
  if (current.testLikeNames.includes(r.id)) {
    first.append(el("strong","Test-like source name. Check with the publisher.","caution"))
  }
  second.append(el("b",r.type),el("small",r.sub || "Subcategory not listed"))
  third.append(el("b",label(r.city)),el("small",r.jurisdiction || "Jurisdiction not listed"))
  node.append(first,second,third)
  return node
}
function nextPage() {
  const batch=matches.slice(displayed,displayed+pageSize)
  get("results").append(...batch.map(card))
  displayed+=batch.length
  get("more").hidden=displayed>=matches.length
  get("count").textContent=matches.length ?
    "Showing "+number(displayed)+" of "+number(matches.length)+" matching licence numbers · "+current.published :
    "No licence matched these filters. Check the spelling or search all BC licences."
}
function updateResults() {
  matches=search(scoped,get("query").value,get("jurisdiction").value)
  displayed=0
  get("results").replaceChildren()
  get("export").disabled=!matches.length
  nextPage()
}
function download() {
  const data={...current,rows:matches.map(r=>r.fields)}
  data.testLikeNames=matches.filter(r=>current.testLikeNames.includes(r.id)).map(r=>r.id)
  const href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}))
  const a=el("a")
  a.href=href
  a.download="bc-licences-"+current.published+"-selection.json"
  a.click()
  setTimeout(()=>URL.revokeObjectURL(href),30000)
}
function refresh(lg="",write=true) {
  type=get("type").value
  city=get("city").value
  other=get("other").value
  summary=summarize(rows,type)
  get("examples").replaceChildren()
  for (const key of shortcuts) {
    const count=key ? summary.counts.get(key) : rows.length
    if (!count) continue
    const b=el("button",(key||"All BC types")+" · "+number(count))
    b.setAttribute("aria-pressed",key===type)
    b.onclick=()=>{
      get("type").value=key
      refresh()
      get("examples").querySelector('[aria-pressed="true"]').focus({preventScroll:true})
    }
    get("examples").append(b)
  }
  compare()
  ranking()
  map()
  scoped=rows.filter(r=>(!city||r.city===city)&&matchesType(r,type))
  get("scope").textContent=label(city)+" · "+(type||empty)
  get("jurisdiction").replaceChildren()
  add("jurisdiction","All jurisdictions","")
  for (const place of [...new Set(scoped.map(r=>r.jurisdiction||"?"))].sort()) add("jurisdiction",place==="?"?"Jurisdiction not listed":place,place)
  if ([...get("jurisdiction").options].some(o=>o.value===lg)) get("jurisdiction").value=lg
  else get("error").textContent="This jurisdiction is unavailable. Showing all matching jurisdictions."
  updateResults()
  if (write) sync()
}

async function compareEditions() {
  const previous=get("previous").value
  const request=++compareRequest
  get("change-controls").hidden=!previous
  get("difference").replaceChildren()
  get("change").replaceChildren()
  get("change-note").textContent=previous ? "Comparing saved licences…" :
    "This is the earliest saved edition. There is no earlier directory here to compare."
  if (!previous) return
  try {
    const before=await load(previous)
    if (request!==compareRequest) return
    const result=changes(before.list,rows)
    get("change-note").textContent="Province-wide comparison of "+previous+" with "+current.published+" by exact licence number. Filters above do not apply. A revision is a difference in the five other saved fields."
    for (const [key,name] of [["added","Later only"],["absent","Earlier only"],["revised","Revised"]]) {
      add("change",name+" · "+number(result[key].length),key)
    }
    get("change").onchange=()=>{
      const list=get("difference")
      list.replaceChildren()
      const key=get("change").value
      if (!result[key].length) list.append(el("p","No licence numbers in this group."))
      const describe=r=>r.fields.filter(Boolean).join(" · ")
      for (const entry of result[key]) {
        list.append(el("p",key==="revised"?entry.map(describe).join(" → "):describe(entry)))
      }
    }
    get("change").onchange()
  } catch {
    if (request===compareRequest) get("change-note").textContent="The earlier edition could not load. Please try again."
  }
}
async function openEdition(params,write=false) {
  const request=++navigation
  const chosen=params.get("date") || editions.at(-1).published
  const exact=params.get("id")
  ++compareRequest
  get("saved").hidden=true
  get("app").hidden=true
  get("error").textContent=""
  get("edition").textContent="Loading saved directory…"
  try {
    const {data,list}=await load(chosen)
    if (request!==navigation) return
    current=data
    rows=list
    get("date").value=chosen
    get("editions").hidden=editions.length<2
    get("edition").textContent="Published "+chosen+" · "+number(rows.length)+" licence numbers · Saved "+current.retrieved
    get("flagged").hidden=!current.testLikeNames.length
    get("flagged").textContent="Counts include test-like names ("+
      current.testLikeNames.map(id=>"#"+id).join(", ")+"). A listing alone cannot confirm an operating business."
    get("saved").href="../data/bc/"+chosen+".json"
    get("saved").hidden=false
    document.querySelector(".book").href=current.source
    get("summary").textContent="The first worksheet (“"+current.sheet+"”) has "+number(rows.length)+" distinct licence numbers, including "+number(rows.filter(r=>r.city==="?").length)+" with no city and "+number(rows.filter(r=>!r.name).length)+" with no establishment name. The service area, endorsement and hours sheets add no licences to these counts."
    get("type").replaceChildren()
    add("type",empty,"")
    const subtypes=new Set(rows.map(r=>r.sub).filter(Boolean))
    for (const k of categories(rows)) add("type",(subtypes.has(k)?"↳ ":"")+k,k)
    const cities=[...new Set(rows.map(r=>r.city))].sort()
    for (const id of ["city","other"]) {
      get(id).replaceChildren()
      add(id,"All BC","")
      for (const name of cities) add(id,label(name),name)
    }
    for (const [id,value] of [
      ["type",params.get("type")??initial.type],["city",cityKey(params.get("city")??initial.city)],
      ["other",cityKey(params.get("compare")??initial.other)]]) {
      const target=get(id)
      target.value=exact?"":value
      if (target.selectedIndex===-1) {
        target.value=""
        get("error").textContent="A saved city or category is unavailable in this edition. Check the selected filters."
      }
    }
    if (exact && cities.includes(initial.city)) get("other").value=initial.city
    get("query").value=exact?"#"+exact:""
    get("city-query").value=""
    get("previous").replaceChildren()
    for (const e of [...editions].reverse()) if (e.published<chosen) add("previous",e.published,e.published)
    refresh(exact?"":params.get("lg")||"",write)
    compareEditions()
    get("app").hidden=false
    if (exact) get("directory").scrollIntoView()
    else if (["#directory","#method","#compare-title"].includes(location.hash)) get(location.hash.slice(1)).scrollIntoView()
  } catch {
    if (request!==navigation) return
    get("edition").textContent="The selected BC edition could not load."
    get("error").replaceChildren(el("span","Check your connection or "),el("a","open the latest saved edition"))
    get("error").lastChild.href="./"
  }
}
function reset() {
  get("type").value=""
  get("city").value=""
  get("other").value=summary.cities.has(initial.city)?initial.city:""
  get("query").value=""
  get("city-query").value=""
  get("error").textContent=""
  refresh()
}
function follow() {
  if (location.hash && !location.hash.includes("=")) return
  openEdition(new URLSearchParams(location.hash.slice(1)))
}
get("show-all").onclick=()=>{reset();get("query").focus()}
get("clear").onclick=reset
get("type").onchange=()=>refresh()
get("city").onchange=()=>setCity(get("city").value)
get("other").onchange=()=>{
  if (get("other").value===city) get("city").value=other
  refresh()
}
get("city-query").oninput=ranking
get("extent").onchange=map
get("query").oninput=()=>{
  updateResults()
  if (new URLSearchParams(location.hash.slice(1)).has("id")) sync()
}
get("jurisdiction").onchange=()=>{updateResults();sync()}
get("date").onchange=()=>openEdition(new URLSearchParams({date:get("date").value,city,compare:other,type}),true)
get("previous").onchange=compareEditions
get("more").onclick=nextPage
get("export").onclick=download

try {
  [editions,geo]=await Promise.all([fetchJSON("index"),fetchJSON("places")])
  for (const e of [...editions].reverse()) add("date",e.published,e.published)
  window.addEventListener("hashchange",follow)
  // Keep the edition and comparison when jumping within the page. Never serialize search text.
  for (const a of document.querySelectorAll('a[href^="#"]')) {
    const target=get(a.hash.slice(1))
    if (!target) continue
    a.onclick=e=>{
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      target.tabIndex=-1
      target.focus({preventScroll:true})
      target.scrollIntoView()
    }
  }
  await openEdition(new URLSearchParams(location.hash.slice(1)))
} catch {
  get("edition").textContent="BC directory unavailable"
  get("error").textContent="The saved directory could not load. Please retry or follow the provincial links below."
}
