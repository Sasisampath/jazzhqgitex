import assert from "node:assert/strict";
import { test } from "node:test";
import { exhibitors } from "@/data/event";
import { answer, SimulatedGuide } from "@/lib/adapters/guide";

test("there are 19 exhibitors and each has an introduction naming it and its booth", () => {
  assert.equal(exhibitors.length, 19);
  for (const e of exhibitors) {
    const intro = SimulatedGuide.intro(e);
    assert.ok(intro.includes(e.name) && intro.includes(e.booth.replace("H35-", "")), e.id);
  }
});

test("every suggested question gets a sourced answer with a citation", () => {
  for (const e of exhibitors) {
    const qs = SimulatedGuide.suggestions(e);
    assert.ok(qs.length >= 2 && new Set(qs).size === qs.length, e.id);
    for (const q of qs) {
      const a = answer(e, q);
      assert.ok(!a.abstained, `${e.id}: "${q}" was not answered`);
      assert.ok(a.citations.length > 0 && a.citations[0].url === e.sourceUrl, `${e.id}: "${q}" has no source`);
    }
  }
});

test("questions outside the directory entry are declined, with the source still cited", () => {
  for (const e of exhibitors) {
    for (const q of ["How much does it cost?", "Who are their customers?", "What is the meaning of life?"]) {
      const a = answer(e, q);
      assert.equal(a.abstained, true, `${e.id}: "${q}"`);
      assert.match(a.text, /don't know/);
      assert.ok(a.citations.length > 0);
    }
  }
});

test("a contact route is offered only where the directory gives a website", () => {
  for (const e of exhibitors) {
    const c = SimulatedGuide.contact(e);
    const a = answer(e, "How can I contact them?");
    if (e.website) { assert.equal(c?.url, e.website); assert.ok(!a.abstained && a.citations.some((x) => x.url === e.website)); }
    else { assert.equal(c, null); assert.equal(a.abstained, true); }
  }
});

test("answers use only the exhibitor being discussed", () => {
  const [a, b] = exhibitors;
  assert.ok(answer(a, `What does ${a.shortName} do?`).text.includes(a.description));
  assert.ok(!answer(a, `What does ${a.shortName} do?`).text.includes(b.description));
});
