"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { buildSegmentPlan } = require("../cep-diagnostic/stepped-curve");

function sum(plan, field) {
  return plan.segments.reduce((total, segment) => total + segment[field], 0);
}

test("crea una desaceleracion escalonada que cubre todo el clip", () => {
  const plan = buildSegmentPlan({
    presetId: "100-50",
    holdFrames: 6,
    rampFrames: 12,
    clipFrames: 30,
  });

  assert.equal(sum(plan, "sourceFrames"), 30);
  assert.equal(plan.segments[0].speedPercent, 100);
  assert.equal(plan.segments.at(-1).speedPercent, 50);
  assert.deepEqual(
    plan.segments.filter((segment) => segment.role === "rampa")
      .map((segment) => Math.round(segment.speedPercent * 10) / 10),
    [80, 66.7, 57.1]
  );
  assert.ok(plan.totalTargetFrames > plan.clipFrames);
});

test("crea aceleracion y mantiene velocidades de rampa crecientes", () => {
  const plan = buildSegmentPlan({
    presetId: "50-100",
    holdFrames: 6,
    rampFrames: 12,
    clipFrames: 30,
  });
  const rampSpeeds = plan.segments
    .filter((segment) => segment.role === "rampa")
    .map((segment) => segment.speedPercent);

  assert.equal(sum(plan, "sourceFrames"), 30);
  assert.equal(plan.segments[0].speedPercent, 50);
  assert.equal(plan.segments.at(-1).speedPercent, 100);
  assert.ok(rampSpeeds[0] < rampSpeeds[1]);
  assert.ok(rampSpeeds[1] < rampSpeeds[2]);
});

test("crea ida y vuelta con dos rampas y tres mesetas", () => {
  const plan = buildSegmentPlan({
    presetId: "100-50-100",
    holdFrames: 4,
    rampFrames: 8,
    clipFrames: 40,
  });

  assert.equal(sum(plan, "sourceFrames"), 40);
  assert.equal(plan.segments.filter((segment) => segment.role === "rampa").length, 4);
  assert.equal(plan.segments[0].speedPercent, 100);
  assert.equal(plan.segments.at(-1).speedPercent, 100);
});

test("rechaza un clip mas corto que mesetas y rampas", () => {
  assert.throws(
    () => buildSegmentPlan({
      presetId: "50-100-50",
      holdFrames: 6,
      rampFrames: 12,
      clipFrames: 41,
    }),
    /necesita 42 fotogramas/
  );
});
