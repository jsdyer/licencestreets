import test from "node:test";
import assert from "node:assert/strict";
import * as M from "../web/model.mjs";
test("street aliases and a new year with a renamed shop", () => {
  assert.equal(M.find([["W 4TH AV", "b", 9]], "West 4th Avenue").length, 1);
  let rows = [
    [2020, "1", "", "A"],
    [2030, "1", "", "B"],
  ];
  assert.equal(M.group(rows, 2020, 2030, "change").length, 1);
  assert.equal(M.group(rows, 2020, 2030, "second").length, 0);
  assert.equal(M.group(rows, 2020, 2020, "change").length, 0);
});

test("an address counts once across units and repeated licences", () => {
  const rows = [
    [1998, "22", "a", "Bird"],
    [1998, "22", "b", "Book"],
    [1998, "34", "", "Fish"],
    [2025, "34", "", "Coffee"],
    [2025, "55", "", "Market"],
    [2025, "55", "", "Market"],
  ];
  assert.deepEqual(M.addressCounts(M.group(rows, 1998, 2025, "")),
    {all: 3, first: 1, both: 1, second: 1});
  assert.deepEqual(M.addressCounts(M.group(rows, 1998, 1998, "")),
    {all: 2, first: 0, both: 2, second: 0});
});
