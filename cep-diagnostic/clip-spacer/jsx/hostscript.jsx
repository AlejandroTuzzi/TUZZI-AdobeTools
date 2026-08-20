/* TUZZIAI - Espaciador de clips | ExtendScript para Premiere Pro */

var TUZZIAI = (typeof TUZZIAI !== "undefined") ? TUZZIAI : {};
TUZZIAI.TICKS_PER_SECOND = 254016000000;

TUZZIAI.escapeJSON = function (value) {
    return String(value).replace(/\\/g, "\\\\").replace(/\"/g, "\\\"")
        .replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/\t/g, "\\t");
};
TUZZIAI.result = function (ok, message, extra) {
    var json = "{\"ok\":" + (ok ? "true" : "false") +
        ",\"message\":\"" + TUZZIAI.escapeJSON(message) + "\"";
    var key;
    if (extra) {
        for (key in extra) {
            if (extra.hasOwnProperty(key)) {
                json += ",\"" + TUZZIAI.escapeJSON(key) + "\":" + extra[key];
            }
        }
    }
    return json + "}";
};

TUZZIAI.ticks = function (timeObject) {
    return Math.round(Number(timeObject.ticks));
};

TUZZIAI.collectSelected = function (sequence) {
    var selected = [];
    var collections = [sequence.videoTracks, sequence.audioTracks];
    var mediaTypes = ["Video", "Audio"];
    var collectionIndex, trackIndex, clipIndex, tracks, clips, clip;

    for (collectionIndex = 0; collectionIndex < collections.length; collectionIndex += 1) {
        tracks = collections[collectionIndex];
        for (trackIndex = 0; trackIndex < tracks.numTracks; trackIndex += 1) {
            clips = tracks[trackIndex].clips;
            for (clipIndex = 0; clipIndex < clips.numItems; clipIndex += 1) {
                clip = clips[clipIndex];
                if (clip && clip.isSelected && clip.isSelected()) {
                    selected.push({
                        item: clip,
                        nodeId: String(clip.nodeId),
                        mediaType: mediaTypes[collectionIndex],
                        trackIndex: trackIndex,
                        start: TUZZIAI.ticks(clip.start),
                        end: TUZZIAI.ticks(clip.end)
                    });
                }
            }
        }
    }
    return selected;
};

/* Los elementos seleccionados con el mismo inicio forman un bloque (p. ej. vídeo + audio). */
TUZZIAI.makeGroups = function (selected) {
    var groups = [];
    var current = null;
    var i, entry;

    selected.sort(function (a, b) {
        if (a.start !== b.start) { return a.start - b.start; }
        if (a.mediaType !== b.mediaType) { return a.mediaType === "Video" ? -1 : 1; }
        return a.trackIndex - b.trackIndex;
    });

    for (i = 0; i < selected.length; i += 1) {
        entry = selected[i];
        if (!current || current.originalStart !== entry.start) {
            current = { originalStart: entry.start, originalEnd: entry.end, items: [] };
            groups.push(current);
        }
        current.items.push(entry);
        if (entry.end > current.originalEnd) { current.originalEnd = entry.end; }
    }
    return groups;
};

TUZZIAI.randomInteger = function (minimum, maximum) {
    return minimum + Math.floor(Math.random() * (maximum - minimum + 1));
};

TUZZIAI.makePlan = function (groups, mode, fixedFrames, minFrames, maxFrames, ticksPerFrame) {
    var plan = [];
    var previousNewEnd = groups[0].originalEnd;
    var groupIndex, itemIndex, group, gapFrames, targetStart, delta, entry;

    for (groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
        group = groups[groupIndex];
        if (groupIndex === 0) {
            targetStart = group.originalStart;
            gapFrames = 0;
        } else {
            gapFrames = mode === "random" ?
                TUZZIAI.randomInteger(minFrames, maxFrames) : fixedFrames;
            targetStart = previousNewEnd + (gapFrames * ticksPerFrame);
        }

        delta = targetStart - group.originalStart;
        group.newStart = targetStart;
        group.newEnd = group.originalEnd + delta;

        for (itemIndex = 0; itemIndex < group.items.length; itemIndex += 1) {
            entry = group.items[itemIndex];
            plan.push({
                item: entry.item,
                mediaType: entry.mediaType,
                trackIndex: entry.trackIndex,
                originalStart: entry.start,
                originalEnd: entry.end,
                newStart: entry.start + delta,
                newEnd: entry.end + delta,
                delta: delta,
                nodeId: entry.nodeId,
                groupIndex: groupIndex
            });
        }
        previousNewEnd = group.newEnd;
    }
    return plan;
};

TUZZIAI.findCollision = function (sequence, plan) {
    var planIndex, planned, tracks, clips, clipIndex, other, otherStart, otherEnd;
    for (planIndex = 0; planIndex < plan.length; planIndex += 1) {
        planned = plan[planIndex];
        tracks = planned.mediaType === "Video" ? sequence.videoTracks : sequence.audioTracks;
        clips = tracks[planned.trackIndex].clips;
        for (clipIndex = 0; clipIndex < clips.numItems; clipIndex += 1) {
            other = clips[clipIndex];
            if (!other || (other.isSelected && other.isSelected())) { continue; }
            otherStart = TUZZIAI.ticks(other.start);
            otherEnd = TUZZIAI.ticks(other.end);
            if (planned.newStart < otherEnd && planned.newEnd > otherStart) {
                return {
                    found: true,
                    clipName: other.name || "clip sin nombre",
                    trackName: planned.mediaType.charAt(0) + (planned.trackIndex + 1)
                };
            }
        }
    }
    return { found: false };
};

TUZZIAI.resolveEntry = function (sequence, entry) {
    var tracks = entry.mediaType === "Video" ? sequence.videoTracks : sequence.audioTracks;
    var clips = tracks[entry.trackIndex].clips;
    var i, clip;
    for (i = 0; i < clips.numItems; i += 1) {
        clip = clips[i];
        if (clip && String(clip.nodeId) === entry.nodeId) { return clip; }
    }
    return null;
};

TUZZIAI.timelineEnd = function (sequence) {
    var collections = [sequence.videoTracks, sequence.audioTracks];
    var maximum = 0;
    var collectionIndex, trackIndex, clipIndex, tracks, clips, clipEnd;
    for (collectionIndex = 0; collectionIndex < collections.length; collectionIndex += 1) {
        tracks = collections[collectionIndex];
        for (trackIndex = 0; trackIndex < tracks.numTracks; trackIndex += 1) {
            clips = tracks[trackIndex].clips;
            for (clipIndex = 0; clipIndex < clips.numItems; clipIndex += 1) {
                clipEnd = TUZZIAI.ticks(clips[clipIndex].end);
                if (clipEnd > maximum) { maximum = clipEnd; }
            }
        }
    }
    return maximum;
};

TUZZIAI.moveEntryTo = function (sequence, entry, targetStart) {
    var clip = TUZZIAI.resolveEntry(sequence, entry);
    var currentStart, delta, shift, moveResult, movedClip, actualStart;
    if (!clip) {
        throw new Error("Premiere perdió la referencia de " + entry.item.name + ".");
    }
    currentStart = TUZZIAI.ticks(clip.start);
    delta = targetStart - currentStart;
    if (delta === 0) { return false; }

    shift = new Time();
    shift.seconds = delta / TUZZIAI.TICKS_PER_SECOND;
    moveResult = clip.move(shift);

    /*
     * Según la versión, Premiere puede devolver 0, "0", false o undefined aun
     * cuando el movimiento se realizó. La posición resultante es la autoridad.
     */
    movedClip = TUZZIAI.resolveEntry(sequence, entry) || clip;
    actualStart = TUZZIAI.ticks(movedClip.start);
    if (Math.abs(actualStart - targetStart) > 1) {
        throw new Error("Premiere no movió " + clip.name +
            " a la posición solicitada (respuesta: " + String(moveResult) + ").");
    }
    return true;
};

/*
 * Premiere comprueba colisiones en cada llamada a move(). Para que los clips no
 * choquen con sus posiciones antiguas, primero se estacionan fuera del montaje y
 * luego se colocan en sus destinos definitivos.
 */
TUZZIAI.executePlan = function (sequence, plan, groups, ticksPerFrame) {
    var stageCursor = TUZZIAI.timelineEnd(sequence) + (ticksPerFrame * 10);
    var stageStarts = [];
    var movable = [];
    var groupIndex, planIndex, entry, stageDelta, movedCount = 0;

    for (groupIndex = 1; groupIndex < groups.length; groupIndex += 1) {
        stageStarts[groupIndex] = stageCursor;
        stageCursor += (groups[groupIndex].originalEnd - groups[groupIndex].originalStart) + ticksPerFrame;
    }

    for (planIndex = 0; planIndex < plan.length; planIndex += 1) {
        if (plan[planIndex].groupIndex > 0) { movable.push(plan[planIndex]); }
    }

    try {
        /* Fase 1: liberar todas las posiciones originales. */
        for (planIndex = movable.length - 1; planIndex >= 0; planIndex -= 1) {
            entry = movable[planIndex];
            stageDelta = stageStarts[entry.groupIndex] - groups[entry.groupIndex].originalStart;
            TUZZIAI.moveEntryTo(sequence, entry, entry.originalStart + stageDelta);
        }

        /* Fase 2: colocar de izquierda a derecha en el espacio ya liberado. */
        for (planIndex = 0; planIndex < movable.length; planIndex += 1) {
            entry = movable[planIndex];
            if (TUZZIAI.moveEntryTo(sequence, entry, entry.newStart)) { movedCount += 1; }
        }
    } catch (moveError) {
        /* Restauración de mejor esfuerzo; normalmente deja el montaje como estaba. */
        for (planIndex = 0; planIndex < movable.length; planIndex += 1) {
            entry = movable[planIndex];
            try { TUZZIAI.moveEntryTo(sequence, entry, entry.originalStart); } catch (rollbackError) {}
        }
        throw moveError;
    }
    return movedCount;
};

TUZZIAI.distributeClips = function (mode, fixedFrames, minFrames, maxFrames, avoidCollisions) {
    var sequence, ticksPerFrame, selected, groups, plan, collision, movedCount, description;
    try {
        sequence = app.project && app.project.activeSequence;
        if (!sequence) { return TUZZIAI.result(false, "No hay una secuencia activa."); }
        if (mode !== "fixed" && mode !== "random") {
            return TUZZIAI.result(false, "El tipo de separación no es válido.");
        }

        fixedFrames = Math.floor(Number(fixedFrames));
        minFrames = Math.floor(Number(minFrames));
        maxFrames = Math.floor(Number(maxFrames));
        if (isNaN(fixedFrames) || isNaN(minFrames) || isNaN(maxFrames) ||
                fixedFrames < 0 || minFrames < 0 || maxFrames < minFrames) {
            return TUZZIAI.result(false, "Los valores de fotogramas no son válidos.");
        }

        ticksPerFrame = Number(sequence.timebase);
        if (!ticksPerFrame || ticksPerFrame <= 0) {
            return TUZZIAI.result(false, "No se pudo obtener la duración de fotograma de la secuencia.");
        }

        selected = TUZZIAI.collectSelected(sequence);
        groups = TUZZIAI.makeGroups(selected);
        if (groups.length < 2) {
            return TUZZIAI.result(false, "Selecciona al menos dos clips con distintos puntos de inicio.");
        }

        plan = TUZZIAI.makePlan(groups, mode, fixedFrames, minFrames, maxFrames, ticksPerFrame);
        if (avoidCollisions) {
            collision = TUZZIAI.findCollision(sequence, plan);
            if (collision.found) {
                return TUZZIAI.result(false, "Operación cancelada: el resultado se superpondría con \"" +
                    collision.clipName + "\" en " + collision.trackName + ".");
            }
        }

        movedCount = TUZZIAI.executePlan(sequence, plan, groups, ticksPerFrame);
        description = mode === "fixed" ? fixedFrames + " fotogramas" :
            "entre " + minFrames + " y " + maxFrames + " fotogramas";
        return TUZZIAI.result(true, "Listo: " + groups.length + " bloques distribuidos con " +
            description + ". Se movieron " + movedCount + " elementos.", {
                groups: groups.length, items: selected.length, moved: movedCount
            });
    } catch (error) {
        return TUZZIAI.result(false, "No se pudo completar la distribución: " +
            (error.message || error.toString()));
    }
};
