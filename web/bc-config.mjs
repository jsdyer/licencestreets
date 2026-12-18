// Page presets only. All city, type and jurisdiction options come from the active edition.
export const initial = {city:"LANGLEY", other:"KELOWNA", type:"Winery"}
export const shortcuts = ["Winery","Brewery","Distillery","Manufacturer",""]
export const pageSize = 20

// A city name can identify more than one gazetteer entry. Never break ties by
// row order. These reviewed LG / IN labels distinguish municipal feature types.
export const reviewed = new Map([
  ["LANGLEY|Langley - City","City"],
  ["LANGLEY|Langley - Township","District Municipality (1)"],
  ["NORTH VANCOUVER|North Vancouver - City","City"],
  ["NORTH VANCOUVER|North Vancouver - Dist","District Municipality (1)"],
  ["ABBOTSFORD|Abbotsford (City of)","City"],
  ["CHILLIWACK|Chilliwack","City"],
  ["SALMON ARM|Salmon Arm","City"],
  ["PITT MEADOWS|Pitt Meadows","City"],
  ["MASSET|Masset","Village (1)"],
  ["WELLS|Wells","District Municipality (1)"],
  ["TUMBLER RIDGE|Tumbler Ridge","District Municipality (1)"]
])

export const boxes = {
  bc:[-139.3,47.9,-113.7,60.3],
  south:[-128.5,48.1,-114.2,51.5],
  lower:[-123.4,48.93,-121.65,49.49],
  island:[-126.45,48.23,-123.15,50.03],
  interior:[-120.15,48.95,-118.8,50.9],
  north:[-134.0,52,-116.5,60.2]
}
