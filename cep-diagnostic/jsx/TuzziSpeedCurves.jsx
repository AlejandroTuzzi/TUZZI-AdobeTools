/* eslint-disable */

$._TuzziSpeedCurves = {
  safeValue: function (fn) {
    try {
      var value = fn();
      if (value === undefined) {
        return "undefined";
      }
      if (value === null) {
        return "null";
      }
      if (value instanceof Array) {
        return "[" + value.join(", ") + "]";
      }
      return String(value);
    } catch (error) {
      return "ERROR: " + String(error);
    }
  },

  escapeJsonString: function (value) {
    return String(value)
      .replace(/\\/g, "\\\\")
      .replace(/\"/g, "\\\"")
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n")
      .replace(/\t/g, "\\t");
  },

  simpleJsonStringify: function (value) {
    if (value === null) {
      return "null";
    }
    var valueType = typeof value;
    if (valueType === "string") {
      return "\"" + this.escapeJsonString(value) + "\"";
    }
    if (valueType === "number") {
      return isFinite(value) ? String(value) : "null";
    }
    if (valueType === "boolean") {
      return value ? "true" : "false";
    }
    if (value instanceof Array) {
      var arrayParts = [];
      for (var arrayIndex = 0; arrayIndex < value.length; arrayIndex++) {
        arrayParts.push(this.simpleJsonStringify(value[arrayIndex]));
      }
      return "[" + arrayParts.join(",") + "]";
    }
    if (valueType === "object") {
      var objectParts = [];
      for (var key in value) {
        if (!value.hasOwnProperty || value.hasOwnProperty(key)) {
          objectParts.push(
            "\"" + this.escapeJsonString(key) + "\":" +
            this.simpleJsonStringify(value[key])
          );
        }
      }
      return "{" + objectParts.join(",") + "}";
    }
    return "null";
  },

  stringifyData: function (value) {
    try {
      if (typeof JSON !== "undefined" && JSON && JSON.stringify) {
        return JSON.stringify(value);
      }
    } catch (error) {
    }
    return this.simpleJsonStringify(value);
  },

  parseData: function (text) {
    try {
      if (typeof JSON !== "undefined" && JSON && JSON.parse) {
        return JSON.parse(text);
      }
    } catch (error) {
    }
    return eval("(" + text + ")");
  },

  findSelectedVideoClip: function (sequence) {
    for (var trackIndex = 0; trackIndex < sequence.videoTracks.numTracks; trackIndex++) {
      var track = sequence.videoTracks[trackIndex];
      for (var clipIndex = 0; clipIndex < track.clips.numItems; clipIndex++) {
        var clip = track.clips[clipIndex];
        if (clip && clip.isSelected()) {
          return {
            clip: clip,
            trackIndex: trackIndex,
            clipIndex: clipIndex
          };
        }
      }
    }
    return null;
  },

  countSelectedVideoClips: function (sequence) {
    var count = 0;
    for (var trackIndex = 0; trackIndex < sequence.videoTracks.numTracks; trackIndex++) {
      var track = sequence.videoTracks[trackIndex];
      for (var clipIndex = 0; clipIndex < track.clips.numItems; clipIndex++) {
        var clip = track.clips[clipIndex];
        if (clip && clip.isSelected()) {
          count++;
        }
      }
    }
    return count;
  },

  getSelectedVideoClips: function (sequence) {
    var selected = [];
    for (var trackIndex = 0; trackIndex < sequence.videoTracks.numTracks; trackIndex++) {
      var track = sequence.videoTracks[trackIndex];
      for (var clipIndex = 0; clipIndex < track.clips.numItems; clipIndex++) {
        var clip = track.clips[clipIndex];
        if (clip && clip.isSelected()) {
          selected.push({
            clip: clip,
            trackIndex: trackIndex,
            clipIndex: clipIndex
          });
        }
      }
    }
    selected.sort(function (left, right) {
      return Number(left.clip.start.ticks) - Number(right.clip.start.ticks);
    });
    return selected;
  },

  findMatchingQEVideoClip: function (sequence, selected) {
    app.enableQE();
    var qeSequence = qe.project.getActiveSequence();
    var qeTrack = qeSequence && qeSequence.getVideoTrackAt(selected.trackIndex);
    if (!qeTrack) {
      return { error: "QE no devolvio la pista de video seleccionada." };
    }

    var selectedStartTicks = String(selected.clip.start.ticks);
    var sameName = [];
    for (var itemIndex = 0; itemIndex < qeTrack.numItems; itemIndex++) {
      var qeItem = qeTrack.getItemAt(itemIndex);
      if (!qeItem || String(qeItem.type) !== "Clip") {
        continue;
      }
      if (String(qeItem.name) === String(selected.clip.name)) {
        sameName.push({ item: qeItem, itemIndex: itemIndex });
        try {
          if (String(qeItem.start.ticks) === selectedStartTicks) {
            return {
              item: qeItem,
              itemIndex: itemIndex,
              qeTrack: qeTrack,
              qeSequence: qeSequence,
              matchedBy: "nombre + inicio en ticks"
            };
          }
        } catch (timeError) {
        }
      }
    }

    if (sameName.length === 1) {
      return {
        item: sameName[0].item,
        itemIndex: sameName[0].itemIndex,
        qeTrack: qeTrack,
        qeSequence: qeSequence,
        matchedBy: "nombre unico"
      };
    }

    return {
      error: sameName.length > 1
        ? "Hay varios clips QE con el mismo nombre y no coincidio el inicio exacto."
        : "No se encontro el clip seleccionado dentro de la pista QE."
    };
  },

  formatTicksAsTimecode: function (ticks, sequence) {
    var time = new Time();
    time.ticks = String(Math.round(ticks));
    var settings = sequence.getSettings();
    return time.getFormatted(settings.videoFrameRate, sequence.videoDisplayFormat);
  },

  getCurveContext: function () {
    try {
      if (!app.project || !app.project.activeSequence) {
        return this.stringifyData({ ok: false, error: "No hay una secuencia activa." });
      }

      var sequence = app.project.activeSequence;
      var selected = this.findSelectedVideoClip(sequence);
      if (!selected || this.countSelectedVideoClips(sequence) !== 1) {
        return this.stringifyData({
          ok: false,
          error: "Selecciona exactamente un clip de video."
        });
      }

      var frameTicks = Number(sequence.timebase);
      var durationTicks = Number(selected.clip.duration.ticks);
      var match = this.findMatchingQEVideoClip(sequence, selected);
      if (match.error) {
        return this.stringifyData({ ok: false, error: match.error });
      }

      return this.stringifyData({
        ok: true,
        sequenceName: String(sequence.name),
        sequenceId: String(sequence.sequenceID),
        clipName: String(selected.clip.name),
        trackIndex: selected.trackIndex,
        startTicks: String(selected.clip.start.ticks),
        endTicks: String(selected.clip.end.ticks),
        durationTicks: String(selected.clip.duration.ticks),
        durationFrames: Math.round(durationTicks / frameTicks),
        speed: Number(selected.clip.getSpeed()),
        fps: Math.round(254016000000 / frameTicks * 1000) / 1000,
        qeMatchedBy: match.matchedBy
      });
    } catch (error) {
      return this.stringifyData({
        ok: false,
        error: String(error) + (error.line ? " (linea " + error.line + ")" : "")
      });
    }
  },

  findDomClipAtStart: function (track, clipName, startTicks, toleranceTicks) {
    for (var clipIndex = 0; clipIndex < track.clips.numItems; clipIndex++) {
      var clip = track.clips[clipIndex];
      if (
        String(clip.name) === clipName &&
        Math.abs(Number(clip.start.ticks) - startTicks) <= toleranceTicks
      ) {
        return clip;
      }
    }
    return null;
  },

  applySteppedCurve: function (planJson, confirmationToken) {
    try {
      if (confirmationToken !== "CURVA_FINAL_CONFIRMADA") {
        return "CANCELADO: falta la confirmacion de curva completa.";
      }
      if (!app.project || !app.project.activeSequence) {
        return "ERROR: No hay una secuencia activa.";
      }

      var sequence = app.project.activeSequence;

      var plan = this.parseData(planJson);
      if (!plan || plan.version !== 1 || !plan.context || !plan.segments) {
        return "BLOQUEADO: el plan de curva no es valido.";
      }
      if (plan.segments.length < 2 || plan.segments.length > 32) {
        return "BLOQUEADO: cantidad de tramos fuera del rango seguro.";
      }

      var selected = this.findSelectedVideoClip(sequence);
      if (!selected || this.countSelectedVideoClips(sequence) !== 1) {
        return "BLOQUEADO: selecciona exactamente el mismo clip analizado.";
      }

      var frameTicks = Number(sequence.timebase);
      var originalName = String(selected.clip.name);
      var originalStartTicks = Number(selected.clip.start.ticks);
      var originalEndTicks = Number(selected.clip.end.ticks);
      var originalDurationTicks = Number(selected.clip.duration.ticks);
      var originalFrames = Math.round(originalDurationTicks / frameTicks);
      if (
        String(sequence.sequenceID) !== String(plan.context.sequenceId) ||
        selected.trackIndex !== Number(plan.context.trackIndex) ||
        originalName !== String(plan.context.clipName) ||
        String(selected.clip.start.ticks) !== String(plan.context.startTicks) ||
        originalFrames !== Number(plan.clipFrames)
      ) {
        return "BLOQUEADO: la secuencia, seleccion o duracion cambiaron desde el analisis.";
      }
      if (Math.abs(Number(selected.clip.getSpeed()) - 1) > 0.001) {
        return "BLOQUEADO: la curva solo se aplica a un fragmento fresco al 100%.";
      }

      var sourceFrameTotal = 0;
      var targetFrameTotal = 0;
      for (var validationIndex = 0; validationIndex < plan.segments.length; validationIndex++) {
        var validationSegment = plan.segments[validationIndex];
        var sourceFrames = Number(validationSegment.sourceFrames);
        var targetFrames = Number(validationSegment.targetFrames);
        if (
          Math.floor(sourceFrames) !== sourceFrames || sourceFrames < 1 ||
          Math.floor(targetFrames) !== targetFrames || targetFrames < 1 ||
          targetFrames < sourceFrames
        ) {
          return "BLOQUEADO: el tramo " + (validationIndex + 1) + " contiene valores invalidos.";
        }
        sourceFrameTotal += sourceFrames;
        targetFrameTotal += targetFrames;
      }
      if (sourceFrameTotal !== originalFrames || targetFrameTotal !== Number(plan.totalTargetFrames)) {
        return "BLOQUEADO: el plan no coincide con la duracion del clip.";
      }

      var initialMatch = this.findMatchingQEVideoClip(sequence, selected);
      if (initialMatch.error) {
        return "BLOQUEADO: " + initialMatch.error;
      }

      var boundaries = [];
      var cumulativeFrames = 0;
      for (var boundaryIndex = 0; boundaryIndex < plan.segments.length - 1; boundaryIndex++) {
        cumulativeFrames += Number(plan.segments[boundaryIndex].sourceFrames);
        boundaries.push(originalStartTicks + (cumulativeFrames * frameTicks));
      }

      var domTrack = sequence.videoTracks[selected.trackIndex];
      var countBefore = domTrack.clips.numItems;
      var cutResults = [];
      for (var cutIndex = boundaries.length - 1; cutIndex >= 0; cutIndex--) {
        var cutTimecode = this.formatTicksAsTimecode(boundaries[cutIndex], sequence);
        cutResults.push(initialMatch.qeTrack.razor(cutTimecode, true, true));
      }

      var countAfterCuts = domTrack.clips.numItems;
      if (countAfterCuts !== countBefore + boundaries.length) {
        return "ERROR PARCIAL: Premiere no confirmo todos los cortes (" +
          countBefore + " -> " + countAfterCuts + "). Usa Deshacer en Premiere.";
      }

      var segmentClips = [];
      var sourceCursorTicks = originalStartTicks;
      for (var segmentLookupIndex = 0; segmentLookupIndex < plan.segments.length; segmentLookupIndex++) {
        var segmentClip = this.findDomClipAtStart(
          domTrack,
          originalName,
          sourceCursorTicks,
          frameTicks / 2
        );
        if (!segmentClip) {
          return "ERROR PARCIAL: no se encontro el tramo " +
            (segmentLookupIndex + 1) + " despues de cortar. Usa Deshacer en Premiere.";
        }
        segmentClips.push(segmentClip);
        sourceCursorTicks += Number(plan.segments[segmentLookupIndex].sourceFrames) * frameTicks;
      }

      var operationLines = [];
      for (var speedIndex = plan.segments.length - 1; speedIndex >= 0; speedIndex--) {
        var planSegment = plan.segments[speedIndex];
        var domSegment = segmentClips[speedIndex];
        var segmentSourceFrames = Number(planSegment.sourceFrames);
        var segmentTargetFrames = Number(planSegment.targetFrames);
        var speedMultiplier = segmentSourceFrames / segmentTargetFrames;

        if (Math.abs(speedMultiplier - 1) > 0.0001) {
          var segmentMatch = this.findMatchingQEVideoClip(sequence, {
            clip: domSegment,
            trackIndex: selected.trackIndex,
            clipIndex: speedIndex
          });
          if (segmentMatch.error) {
            return "ERROR PARCIAL en tramo " + (speedIndex + 1) + ": " +
              segmentMatch.error + ". Usa Deshacer en Premiere.";
          }
          var targetTimecode = this.formatTicksAsTimecode(
            segmentTargetFrames * frameTicks,
            sequence
          );
          var setResult = segmentMatch.item.setSpeed(
            speedMultiplier,
            targetTimecode,
            false,
            false,
            true
          );
          if (!setResult) {
            return "ERROR PARCIAL: setSpeed fallo en el tramo " +
              (speedIndex + 1) + ". Usa Deshacer en Premiere.";
          }
        }

        var actualFrames = Math.round(Number(domSegment.duration.ticks) / frameTicks);
        var actualSpeed = Number(domSegment.getSpeed());
        if (
          Math.abs(actualFrames - segmentTargetFrames) > 1 ||
          Math.abs(actualSpeed - speedMultiplier) > 0.002
        ) {
          return "ERROR PARCIAL: Premiere no verifico velocidad/duracion del tramo " +
            (speedIndex + 1) + ". Usa Deshacer en Premiere.";
        }
        operationLines.unshift(
          "[" + (speedIndex + 1) + "] " + segmentSourceFrames + "f -> " +
          segmentTargetFrames + "f | " +
          (Math.round(actualSpeed * 1000) / 10) + "% | " + String(planSegment.role)
        );
      }

      var outputCursorTicks = originalStartTicks;
      var positionsVerified = true;
      for (var positionIndex = 0; positionIndex < segmentClips.length; positionIndex++) {
        var positionedClip = segmentClips[positionIndex];
        if (Math.abs(Number(positionedClip.start.ticks) - outputCursorTicks) > frameTicks) {
          positionsVerified = false;
        }
        outputCursorTicks += Number(plan.segments[positionIndex].targetFrames) * frameTicks;
      }
      var finalEndExpected = originalStartTicks + (targetFrameTotal * frameTicks);
      var actualFinalEnd = Number(segmentClips[segmentClips.length - 1].end.ticks);
      var finalEndVerified = Math.abs(actualFinalEnd - finalEndExpected) <= frameTicks;

      for (var selectionIndex = 0; selectionIndex < segmentClips.length; selectionIndex++) {
        try {
          segmentClips[selectionIndex].setSelected(true, true);
        } catch (selectionError) {
        }
      }

      var lines = [];
      lines.push("CURVA ESCALONADA APLICADA");
      lines.push("Secuencia: " + sequence.name);
      lines.push("Clip original: " + originalName);
      lines.push("Patron: " + String(plan.label));
      lines.push("Pista: V" + (selected.trackIndex + 1));
      lines.push("Origen: " + originalFrames + "f");
      lines.push("Resultado: " + targetFrameTotal + "f");
      lines.push("Expansion: +" + (targetFrameTotal - originalFrames) + "f");
      lines.push("Tramos: " + plan.segments.length);
      lines.push("");
      for (var lineIndex = 0; lineIndex < operationLines.length; lineIndex++) {
        lines.push(operationLines[lineIndex]);
      }
      lines.push("");
      lines.push("Continuidad de tramos: " + (positionsVerified ? "OK" : "NO CONFIRMADA"));
      lines.push("Fin calculado: " + (finalEndVerified ? "OK" : "NO CONFIRMADO"));
      lines.push("Audio: ignorado.");
      lines.push("");
      lines.push(
        positionsVerified && finalEndVerified
          ? "RESULTADO: curva completa aplicada y verificada."
          : "RESULTADO: la curva se aplico, pero la continuidad no quedo confirmada. Usa Deshacer en Premiere."
      );
      return lines.join("\n");
    } catch (error) {
      return "ERROR EN CURVA COMPLETA: " + String(error) +
        (error.line ? " (linea " + error.line + ")" : "") +
        "\nUsa Deshacer en Premiere si hubo cambios parciales.";
    }
  },

  nestSelectedCurveSegments: function (confirmationToken) {
    var sequence = null;
    var originalInPoint = null;
    var originalOutPoint = null;
    var videoTargets = [];
    var audioTargets = [];
    var targetsChanged = false;

    try {
      if (confirmationToken !== "ANIDADO_FINAL_CONFIRMADO") {
        return "CANCELADO: falta la confirmacion de anidado.";
      }
      if (!app.project || !app.project.activeSequence) {
        return "ERROR: No hay una secuencia activa.";
      }

      sequence = app.project.activeSequence;

      var selectedSegments = this.getSelectedVideoClips(sequence);
      if (selectedSegments.length < 2) {
        return "BLOQUEADO: selecciona todos los tramos de video de la curva (al menos dos).";
      }

      var trackIndex = selectedSegments[0].trackIndex;
      var frameTicks = Number(sequence.timebase);
      var clipName = String(selectedSegments[0].clip.name);
      for (var segmentIndex = 0; segmentIndex < selectedSegments.length; segmentIndex++) {
        if (selectedSegments[segmentIndex].trackIndex !== trackIndex) {
          return "BLOQUEADO: todos los tramos deben pertenecer a la misma pista de video.";
        }
        if (segmentIndex > 0) {
          var previousEnd = Number(selectedSegments[segmentIndex - 1].clip.end.ticks);
          var currentStart = Number(selectedSegments[segmentIndex].clip.start.ticks);
          if (Math.abs(previousEnd - currentStart) > frameTicks) {
            return "BLOQUEADO: los tramos seleccionados no son contiguos.";
          }
        }
      }

      var rangeStart = selectedSegments[0].clip.start;
      var rangeEnd = selectedSegments[selectedSegments.length - 1].clip.end;
      var rangeStartSeconds = rangeStart.seconds;
      var rangeEndSeconds = rangeEnd.seconds;
      var rangeStartTicks = Number(rangeStart.ticks);
      var rangeEndTicks = Number(rangeEnd.ticks);
      var rangeFrames = Math.round((rangeEndTicks - rangeStartTicks) / frameTicks);
      var track = sequence.videoTracks[trackIndex];
      var countBefore = track.clips.numItems;

      originalInPoint = sequence.getInPointAsTime();
      originalOutPoint = sequence.getOutPointAsTime();
      for (var videoIndex = 0; videoIndex < sequence.videoTracks.numTracks; videoIndex++) {
        videoTargets.push(sequence.videoTracks[videoIndex].isTargeted());
        sequence.videoTracks[videoIndex].setTargeted(videoIndex === trackIndex, true);
      }
      for (var audioIndex = 0; audioIndex < sequence.audioTracks.numTracks; audioIndex++) {
        audioTargets.push(sequence.audioTracks[audioIndex].isTargeted());
        sequence.audioTracks[audioIndex].setTargeted(false, true);
      }
      targetsChanged = true;

      sequence.setInPoint(rangeStartSeconds);
      sequence.setOutPoint(rangeEndSeconds);
      var nestedSequence = sequence.createSubsequence(false);
      if (!nestedSequence || !nestedSequence.projectItem) {
        return "ERROR: Premiere no pudo crear la subsecuencia de video.";
      }

      var baseName = clipName.replace(/\.[^\.]+$/, "");
      nestedSequence.name = "SC " + baseName + " Speed";
      track.overwriteClip(nestedSequence.projectItem, rangeStartSeconds);

      var nestedClip = null;
      var nestedNodeId = this.safeValue(function () { return nestedSequence.projectItem.nodeId; });
      for (var clipIndex = 0; clipIndex < track.clips.numItems; clipIndex++) {
        var candidate = track.clips[clipIndex];
        var candidateNodeId = this.safeValue((function (item) {
          return function () { return item.projectItem.nodeId; };
        })(candidate));
        if (
          Math.abs(Number(candidate.start.ticks) - rangeStartTicks) <= frameTicks &&
          candidateNodeId === nestedNodeId
        ) {
          nestedClip = candidate;
          break;
        }
      }

      var countAfter = track.clips.numItems;
      var countVerified = countAfter === countBefore - selectedSegments.length + 1;
      var durationVerified = nestedClip &&
        Math.abs(Number(nestedClip.start.ticks) - rangeStartTicks) <= frameTicks &&
        Math.abs(Number(nestedClip.end.ticks) - rangeEndTicks) <= frameTicks;

      if (nestedClip) {
        nestedClip.setSelected(true, true);
      }

      var lines = [];
      lines.push("ANIDADO DE CURVA");
      lines.push("Secuencia: " + sequence.name);
      lines.push("Tramos reunidos: " + selectedSegments.length);
      lines.push("Pista: V" + (trackIndex + 1));
      lines.push("Duracion: " + rangeFrames + "f");
      lines.push("Subsecuencia: " + nestedSequence.name);
      lines.push("Audio incluido: NO");
      lines.push("");
      lines.push("Cantidad de clips: " + countBefore + " -> " + countAfter +
        " | " + (countVerified ? "OK" : "NO CONFIRMADA"));
      lines.push("Posicion y duracion: " + (durationVerified ? "OK" : "NO CONFIRMADAS"));
      lines.push("");
      lines.push(
        countVerified && durationVerified
          ? "RESULTADO: la curva ahora se ve como un unico clip anidado."
          : "RESULTADO: el anidado no quedo completamente verificado. Usa Deshacer en Premiere."
      );
      return lines.join("\n");
    } catch (error) {
      return "ERROR EN ANIDADO: " + String(error) +
        (error.line ? " (linea " + error.line + ")" : "") +
        "\nUsa Deshacer en Premiere si hubo cambios parciales.";
    } finally {
      if (sequence) {
        try {
          if (originalInPoint) {
            sequence.setInPoint(originalInPoint.seconds);
          }
          if (originalOutPoint) {
            sequence.setOutPoint(originalOutPoint.seconds);
          }
        } catch (pointError) {
        }
        if (targetsChanged) {
          for (var restoreVideoIndex = 0; restoreVideoIndex < videoTargets.length; restoreVideoIndex++) {
            try {
              sequence.videoTracks[restoreVideoIndex].setTargeted(videoTargets[restoreVideoIndex], true);
            } catch (videoTargetError) {
            }
          }
          for (var restoreAudioIndex = 0; restoreAudioIndex < audioTargets.length; restoreAudioIndex++) {
            try {
              sequence.audioTracks[restoreAudioIndex].setTargeted(audioTargets[restoreAudioIndex], true);
            } catch (audioTargetError) {
            }
          }
        }
      }
    }
  }
};
