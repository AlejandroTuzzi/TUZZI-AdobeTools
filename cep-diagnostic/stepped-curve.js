(function (root, factory) {
  "use strict";

  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TuzziSteppedCurve = api;
  }
})(this, function () {
  "use strict";

  var PRESETS = {
    "100-50": { id: "100-50", label: "100% -> 50%", speeds: [100, 50] },
    "50-100": { id: "50-100", label: "50% -> 100%", speeds: [50, 100] },
    "50-100-50": { id: "50-100-50", label: "50% -> 100% -> 50%", speeds: [50, 100, 50] },
    "100-50-100": { id: "100-50-100", label: "100% -> 50% -> 100%", speeds: [100, 50, 100] }
  };

  function positiveInteger(value, label) {
    var parsed = Number(value);
    if (!isFinite(parsed) || Math.floor(parsed) !== parsed || parsed < 1) {
      throw new Error(label + " debe ser un entero mayor que cero.");
    }
    return parsed;
  }

  function splitFrames(totalFrames, partCount) {
    var base = Math.floor(totalFrames / partCount);
    var remainder = totalFrames % partCount;
    var result = [];
    for (var index = 0; index < partCount; index++) {
      result.push(base + (index < remainder ? 1 : 0));
    }
    return result;
  }

  function targetFramesForSpeed(sourceFrames, speedPercent) {
    return Math.max(1, Math.round(sourceFrames / (speedPercent / 100)));
  }

  function pushSegment(segments, sourceFrames, targetFrames, role) {
    if (sourceFrames < 1 || targetFrames < 1) {
      return;
    }

    var speedPercent = (sourceFrames / targetFrames) * 100;
    var previous = segments.length ? segments[segments.length - 1] : null;
    if (
      previous &&
      previous.role === role &&
      Math.abs(previous.speedPercent - speedPercent) < 0.0001
    ) {
      previous.sourceFrames += sourceFrames;
      previous.targetFrames += targetFrames;
      previous.speedPercent = (previous.sourceFrames / previous.targetFrames) * 100;
      return;
    }

    segments.push({
      sourceFrames: sourceFrames,
      targetFrames: targetFrames,
      speedPercent: speedPercent,
      role: role
    });
  }

  function buildRampSegments(fromSpeed, toSpeed, rampFrames) {
    var stepCount = Math.max(1, Math.min(6, Math.floor(rampFrames / 4)));
    var sourceParts = splitFrames(rampFrames, stepCount);
    var fromMultiplier = 100 / fromSpeed;
    var toMultiplier = 100 / toSpeed;
    var segments = [];

    for (var index = 0; index < sourceParts.length; index++) {
      var progress = (index + 1) / (sourceParts.length + 1);
      var multiplier = fromMultiplier + ((toMultiplier - fromMultiplier) * progress);
      var sourceFrames = sourceParts[index];
      var targetFrames = Math.max(1, Math.round(sourceFrames * multiplier));
      pushSegment(segments, sourceFrames, targetFrames, "rampa");
    }
    return segments;
  }

  function buildSegmentPlan(options) {
    var preset = PRESETS[options.presetId];
    if (!preset) {
      throw new Error("Patron desconocido: " + options.presetId);
    }

    var holdFrames = positiveInteger(options.holdFrames, "Estacionado");
    var rampFrames = positiveInteger(options.rampFrames, "Rampa");
    var clipFrames = positiveInteger(options.clipFrames, "Duracion del clip");
    var transitionCount = preset.speeds.length - 1;
    var minimumFrames = (preset.speeds.length * holdFrames) +
      (transitionCount * rampFrames);

    if (clipFrames < minimumFrames) {
      throw new Error(
        "El patron necesita " + minimumFrames +
        " fotogramas y el clip tiene " + clipFrames + "."
      );
    }

    var segments = [];
    var usedFrames = 0;
    for (var speedIndex = 0; speedIndex < preset.speeds.length; speedIndex++) {
      var plateauSpeed = preset.speeds[speedIndex];
      var plateauFrames = holdFrames;
      if (speedIndex === preset.speeds.length - 1) {
        plateauFrames += clipFrames - minimumFrames;
      }
      pushSegment(
        segments,
        plateauFrames,
        targetFramesForSpeed(plateauFrames, plateauSpeed),
        "estacionado"
      );
      usedFrames += plateauFrames;

      if (speedIndex < preset.speeds.length - 1) {
        var rampSegments = buildRampSegments(
          preset.speeds[speedIndex],
          preset.speeds[speedIndex + 1],
          rampFrames
        );
        for (var rampIndex = 0; rampIndex < rampSegments.length; rampIndex++) {
          segments.push(rampSegments[rampIndex]);
          usedFrames += rampSegments[rampIndex].sourceFrames;
        }
      }
    }

    var totalTargetFrames = 0;
    for (var segmentIndex = 0; segmentIndex < segments.length; segmentIndex++) {
      segments[segmentIndex].index = segmentIndex;
      totalTargetFrames += segments[segmentIndex].targetFrames;
    }

    if (usedFrames !== clipFrames) {
      throw new Error("El plan interno no cubre exactamente el clip.");
    }

    return {
      version: 1,
      presetId: preset.id,
      label: preset.label,
      holdFrames: holdFrames,
      rampFrames: rampFrames,
      clipFrames: clipFrames,
      minimumFrames: minimumFrames,
      totalTargetFrames: totalTargetFrames,
      expansionFrames: totalTargetFrames - clipFrames,
      segments: segments
    };
  }

  return {
    PRESETS: PRESETS,
    buildSegmentPlan: buildSegmentPlan,
    buildRampSegments: buildRampSegments,
    splitFrames: splitFrames
  };
});
