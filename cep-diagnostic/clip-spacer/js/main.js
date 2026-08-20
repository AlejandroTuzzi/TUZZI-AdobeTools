(function () {
    "use strict";

    var modeInputs = document.querySelectorAll('input[name="mode"]');
    var fixedFields = document.getElementById("fixed-fields");
    var randomFields = document.getElementById("random-fields");
    var fixedFrames = document.getElementById("fixed-frames");
    var minFrames = document.getElementById("min-frames");
    var maxFrames = document.getElementById("max-frames");
    var avoidCollisions = document.getElementById("avoid-collisions");
    var distributeButton = document.getElementById("distribute-button");
    var status = document.getElementById("status");

    function getMode() {
        var i;
        for (i = 0; i < modeInputs.length; i += 1) {
            if (modeInputs[i].checked) { return modeInputs[i].value; }
        }
        return "fixed";
    }

    function updateModeUI() {
        var random = getMode() === "random";
        fixedFields.classList.toggle("is-hidden", random);
        randomFields.classList.toggle("is-hidden", !random);
    }

    function wholeNumber(input, label) {
        var value = Number(input.value);
        if (!isFinite(value) || value < 0 || Math.floor(value) !== value) {
            throw new Error(label + " debe ser un número entero igual o mayor que 0.");
        }
        return value;
    }

    function setStatus(type, message) {
        status.className = "status status--" + type;
        status.textContent = message;
    }

    function setLoading(loading) {
        distributeButton.disabled = loading;
        distributeButton.classList.toggle("is-loading", loading);
    }

    function parseResult(raw) {
        if (!raw || raw === "EvalScript error.") {
            return { ok: false, message: "Premiere no pudo ejecutar el script de la extensión." };
        }
        try {
            return JSON.parse(raw);
        } catch (error) {
            return { ok: false, message: "Respuesta inesperada de Premiere: " + raw };
        }
    }

    function distribute() {
        var mode;
        var fixed;
        var minimum;
        var maximum;
        var script;

        try {
            mode = getMode();
            fixed = wholeNumber(fixedFrames, "La separación");
            minimum = wholeNumber(minFrames, "El mínimo");
            maximum = wholeNumber(maxFrames, "El máximo");
            if (mode === "random" && minimum > maximum) {
                throw new Error("El mínimo no puede ser mayor que el máximo.");
            }
        } catch (error) {
            setStatus("error", error.message);
            return;
        }

        if (!window.__adobe_cep__ || !window.__adobe_cep__.evalScript) {
            setStatus("error", "El panel debe ejecutarse dentro de Adobe Premiere Pro.");
            return;
        }

        setLoading(true);
        setStatus("working", "Calculando y moviendo los clips…");
        script = "TUZZIAI.distributeClips(\"" + mode + "\"," + fixed + "," +
            minimum + "," + maximum + "," + (avoidCollisions.checked ? "true" : "false") + ")";

        window.__adobe_cep__.evalScript(script, function (raw) {
            var result = parseResult(raw);
            setLoading(false);
            setStatus(result.ok ? "success" : "error", result.message);
        });
    }

    Array.prototype.forEach.call(modeInputs, function (input) {
        input.addEventListener("change", updateModeUI);
    });
    distributeButton.addEventListener("click", distribute);
    updateModeUI();
}());
