import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {makeRows, categories, changes, locate, matchesType, pointCounts,
  projection, search, summarize} from "../web/bc-model.mjs"

const read = file => JSON.parse(readFileSync(new URL("../web/data/bc/"+file+".json", import.meta.url)))
const rows = makeRows(read("2026-12-16"))
const {places} = read("places")

test("province totals, subcategories, missing cities and denominators",()=>{
  assert.equal(rows.length,10555)
  const {total,cities,counts,ranked} = summarize(rows,"Winery")
  assert.equal(cities.size,414) // all BC + missing city + 412 nonempty labels
  assert.equal(cities.get("?").all,455)
  assert.equal(total,428)
  assert.deepEqual(cities.get("LANGLEY"),{city:"LANGLEY",n:16,all:224})
  assert.deepEqual(cities.get("KELOWNA"),{city:"KELOWNA",n:24,all:406})
  assert.equal(ranked.reduce((n,c)=>n+c.n,0),428)
  assert.equal(ranked[0].city,"OLIVER")
  assert.equal(counts.get("Manufacturer"),829)
  assert.equal(counts.get("Wine Store"),50)
  assert.equal(categories(rows).length,18)
})

test("name, exact numbers and jurisdiction preserve zeroes and scope",()=>{
  assert.equal(search(rows,"#006903","").length,1)
  assert.equal(search(rows,"#6903","").length,0)
  assert.equal(search(rows,"#308552","Langley - City").length,0)
  assert.equal(search(rows,"bÉer CaMp","Langley - Township")[0].id,"308552")
  assert.equal(search(rows,"#308552","")[0].sub,"Brewery")
})

test("map covers only resolved references, with explicit exclusions",()=>{
  for (const [key,expected] of [["",9620],["Winery",393],["Brewery",245],["Distillery",123]]) {
    const {mapped,points}=pointCounts(rows.filter(r=>matchesType(r,key)),places)
    assert.equal(mapped,expected)
    assert.equal(points.reduce((n,p)=>n+p.n,0),expected)
    assert.ok(points.every(p=>projection("bc").inside(p.x,p.y)))
  }
  assert.equal(locate({city:"LANGLEY",jurisdiction:"Unknown"},places),null)
  assert.equal(locate({city:"LANGLEY",jurisdiction:"Langley - City"},places)[1],"City")
  assert.equal(locate({city:"LANGLEY",jurisdiction:"Langley - Township"},places)[1],"District Municipality (1)")
  assert.equal(locate({city:"?"},places),null)
  assert.equal(locate({city:"constructor"},places),null)
})

test("compare exact numbers even across renamed, missing and new city labels",()=>{
  const old = rows.slice(0,28)
  const revised = [...old[2].fields]
  revised[3] = "Renamed"
  const newRow = ["876345","Manufacturer","Winery","New example","New place",""]
  const newer = makeRows({rows:[newRow,revised, ...old.slice(3).map(r=>r.fields)].reverse()})
  const result = changes(old,newer)
  assert.deepEqual(result.absent,old.slice(0,2))
  assert.deepEqual(result.added.map(r=>r.id),["876345"])
  assert.deepEqual(result.revised.map(pair=>pair.map(r=>r.name)),[[old[2].name,"Renamed"]])
  assert.equal(summarize(newer,"Winery").cities.get("NEW PLACE").n,1)
  assert.throws(()=>makeRows({rows:[newRow,newRow]}))
})
