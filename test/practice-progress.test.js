import test from "node:test";
import assert from "node:assert/strict";
import { PROGRESS_KEY, dueSounds, readProgress, recordTake, troubleSounds } from "../public/js/practice/progress.js";

const take = (phones) => ({ words: [{ text: "think", prob: 0.4, phones: phones.map(([ipa, prob]) => ({ ipa, prob })) }] });
const weakθ = { ipa: "θ", slot: "onset", stress: 1 };

test("recordTake: the weakest sound counts a miss, a listed sound that passes counts a hit", () => {
  let p = recordTake({}, "en-us", take([["θ", 0.2], ["ɪ", 0.9]]), weakθ, 1);
  assert.deepEqual(p["en-us"].θ, { ipa: "θ", slot: "onset", stress: 1, miss: 1, hit: 0, last: 1, box: 0, due: 0 });
  assert.equal(p["en-us"].ɪ, undefined, "a sound never weakest is not listed");
  p = recordTake(p, "en-us", take([["θ", 0.8]]), null, 2);
  assert.equal(p["en-us"].θ.hit, 1);
  p = recordTake(p, "en-us", take([["θ", 0.3]]), null, 3);
  assert.equal(p["en-us"].θ.hit, 1, "below the bar: no hit");
});

test("troubleSounds: only more misses than hits, most first, per language", () => {
  const p = { "en-us": {
    θ: { ipa: "θ", miss: 3, hit: 0, last: 1 },
    ʃ: { ipa: "ʃ", miss: 2, hit: 2, last: 2 },
    æ: { ipa: "æ", miss: 2, hit: 0, last: 3 },
  } };
  assert.deepEqual(troubleSounds(p, "en-us").map((s) => s.ipa), ["θ", "æ"]);
  assert.deepEqual(troubleSounds(p, "en-gb"), []);
});

test("readProgress: bad or missing data reads as empty", () => {
  for (const raw of [null, "not json", "null"]) assert.deepEqual(readProgress({ get: (key) => (key === PROGRESS_KEY ? raw : null) }), {});
});

test("due sounds: a pass rests a sound longer each time, a pass before it is due does not, a miss brings it back", () => {
  const day = 86400000;
  const good = take([["θ", 0.9]]);
  let p = recordTake({}, "en-us", take([["θ", 0.2]]), weakθ, 0);
  p = recordTake(p, "en-us", good, null, 1);
  p = recordTake(p, "en-us", good, null, 2); // the same day
  assert.equal(p["en-us"].θ.due, 1 + day);
  assert.deepEqual(dueSounds(p, "en-us", day), []);
  p = recordTake(p, "en-us", good, null, 1 + day);
  assert.equal(p["en-us"].θ.due, 1 + 3 * day);
  p = recordTake(p, "en-us", take([["θ", 0.2]]), weakθ, 2 + day);
  assert.deepEqual(dueSounds(p, "en-us", 2 + day).map((s) => s.ipa), ["θ"]);
  assert.equal(dueSounds({ fr: { y: { ipa: "y", miss: 1, hit: 0, last: 1 } } }, "fr", 5).length, 1, "an old record is due");
});
