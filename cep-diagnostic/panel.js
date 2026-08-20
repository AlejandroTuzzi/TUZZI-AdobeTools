(function () {
  "use strict";

  var csInterface = new CSInterface();
  var output = document.getElementById("output");
  var applyCurveButton = document.getElementById("applyCurveButton");
  var presetInputs = document.querySelectorAll("input[name='curvePreset']");
  var holdFramesInput = document.getElementById("holdFrames");
  var rampFramesInput = document.getElementById("rampFrames");

  function selectedPresetId() {
    for (var index = 0; index < presetInputs.length; index++) {
      if (presetInputs[index].checked) {
        return presetInputs[index].value;
      }
    }
    return "100-50";
  }

  function reloadHostScript() {
    try {
      var extensionRoot = csInterface.getSystemPath(SystemPath.EXTENSION);
      var scriptPath = String(extensionRoot).replace(/\\/g, "/") +
        "/jsx/TuzziSpeedCurves.jsx";
      var command =
        "$.evalFile(" + JSON.stringify(scriptPath) + ");" +
        "typeof $._TuzziSpeedCurves !== 'undefined'" +
        " ? 'TUZZI_SPEED_CURVES_READY' : 'TUZZI_SPEED_CURVES_NOT_READY'";
      var loadFinished = false;

      applyCurveButton.disabled = true;
      output.textContent = "Cargando el motor de curvas...";

      window.setTimeout(function () {
        if (!loadFinished) {
          output.textContent =
            "ERROR: Premiere no respondió al cargar el motor. Cierra y vuelve a abrir el panel.";
        }
      }, 4000);

      csInterface.evalScript(command, function (result) {
        loadFinished = true;
        if (String(result) !== "TUZZI_SPEED_CURVES_READY") {
          output.textContent =
            "ERROR: Premiere no pudo cargar el motor de curvas. Reinicia Premiere e inténtalo otra vez.";
          return;
        }
        applyCurveButton.disabled = false;
        output.textContent = "Selecciona un clip y pulsa Aplicar curva y anidar.";
      });
    } catch (error) {
      output.textContent = "ERROR al preparar la herramienta: " + String(error.message || error);
    }
  }

  function parseHostContext(result) {
    if (!result || String(result).charAt(0) !== "{") {
      throw new Error("Premiere devolvió: " + String(result || "(respuesta vacía)"));
    }
    var context = JSON.parse(result);
    if (!context.ok) {
      throw new Error(context.error || "No se pudo analizar el clip seleccionado.");
    }
    if (Math.abs(Number(context.speed) - 1) > 0.001) {
      throw new Error("El clip seleccionado debe estar al 100% antes de aplicar la curva.");
    }
    return context;
  }

  function applyAndNest(context) {
    var plan = TuzziSteppedCurve.buildSegmentPlan({
      presetId: selectedPresetId(),
      holdFrames: Number(holdFramesInput.value),
      rampFrames: Number(rampFramesInput.value),
      clipFrames: Number(context.durationFrames)
    });
    plan.context = context;

    var planJson = JSON.stringify(plan);
    var applyScript = "$._TuzziSpeedCurves.applySteppedCurve(" +
      JSON.stringify(planJson) + ", 'CURVA_FINAL_CONFIRMADA')";
    output.textContent =
      "Aplicando " + plan.label + " · " + plan.segments.length +
      " tramos · anidado automático...";

    csInterface.evalScript(applyScript, function (curveResult) {
      var curveSucceeded = String(curveResult).indexOf(
        "RESULTADO: curva completa aplicada y verificada."
      ) >= 0;
      if (!curveSucceeded) {
        applyCurveButton.disabled = false;
        output.textContent = curveResult || "Premiere no devolvió el resultado de la curva.";
        return;
      }

      output.textContent = "Curva aplicada. Creando el clip anidado...";
      csInterface.evalScript(
        "$._TuzziSpeedCurves.nestSelectedCurveSegments('ANIDADO_FINAL_CONFIRMADO')",
        function (nestResult) {
          applyCurveButton.disabled = false;
          var nestSucceeded = String(nestResult).indexOf(
            "RESULTADO: la curva ahora se ve como un unico clip anidado."
          ) >= 0;
          if (!nestSucceeded) {
            output.textContent =
              "La curva se aplicó, pero el anidado automático no se confirmó.\n\n" +
              String(nestResult || "Sin respuesta de Premiere.");
            return;
          }

          output.textContent =
            "LISTO\n" +
            "Patrón: " + plan.label + "\n" +
            "Clip original: " + context.clipName + "\n" +
            "Pista: V" + (context.trackIndex + 1) + "\n" +
            "Tramos internos: " + plan.segments.length + "\n" +
            "Audio: sin modificar\n" +
            "Resultado: curva aplicada y anidada en un único clip.";
        }
      );
    });
  }

  applyCurveButton.addEventListener("click", function () {
    applyCurveButton.disabled = true;
    output.textContent = "Analizando el clip seleccionado...";

    csInterface.evalScript(
      "$._TuzziSpeedCurves.getCurveContext()",
      function (result) {
        try {
          applyAndNest(parseHostContext(result));
        } catch (error) {
          applyCurveButton.disabled = false;
          output.textContent = "ERROR: " + String(error.message || error);
        }
      }
    );
  });

  reloadHostScript();
})();
