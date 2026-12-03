
/* ===== Extracted from original script.js, lines 522-684 ===== */
/* =====================================================
   HISTORIQUE
===================================================== */

const SERIALIZED_PROPERTIES = [

    "arrowType",
    "cx",
    "cy",

    "x1",
    "y1",

    "x2",
    "y2",

    "arrowColor",
    "arrowStrokeWidth",

    // Coordonnées locales indispensables à l'édition des Smart Arrows
    // après rechargement d'un fichier .fuze.
    "arrowPointStart",
    "arrowPointEnd",
    "fuzeTool",
    "fuzeNumber",
    "fuzeCalloutAnchor",
    "fuzeCalloutId",
    "fuzeCalloutRole",
    "fuzeCalloutColor",
    "fuzeCalloutOpacity",
    "fuzeCalloutStrokeWidth",
    "fuzeCalloutWidth",
    "fuzeCalloutWidthLocked",
    "fuzeCalloutPart",
    "stampText",
    "stampFontSize",
    "stampStrokeWidth",
    "stampColor",
    "stampWidth",
    "stampHeight",
    "blurType",
    "blurRadius",
    "fuzeBorderId",
    "fuzeBorderOwnerId",
    "fuzeBorderShadowOwnerId",
    "fuzeGroupBorderId",
    "fuzeGroupBorderShadowOwnerId",
    "fuzeMagnifierId",
    "fuzeMagnifierRole",
    "fuzeMagnifierBorderEnabled",
    "fuzeMagnifierBorderColor",
    "fuzeMagnifierBorderOpacity",
    "fuzeMagnifierBorderWidth",

];


function serializeCanvas() {

    return JSON.stringify(
        canvas.toObject(
            SERIALIZED_PROPERTIES
        )
    );
}


function saveHistory() {

    if (restoringHistory) {
        return;
    }

    const state =
        serializeCanvas();

    // Plusieurs gestionnaires peuvent signaler la même action Fabric
    // (par exemple object:moved puis object:modified). Ne conserver qu’un
    // instantané si le contenu du canvas n’a pas réellement changé.
    if (historyIndex >= 0 && history[historyIndex] === state) {
        updateUndoRedoButtons();
        return;
    }

    if (
        historyIndex <
        history.length - 1
    ) {

        history =
            history.slice(
                0,
                historyIndex + 1
            );
    }

    history.push(state);

    historyIndex =
        history.length - 1;

    updateUndoRedoButtons();
}


function restoreHistoryState(
    state
) {

    editingText = null;
    editingTextChanged = false;
    restoringHistory = true;

    hideArrowHandles();

    canvas.loadFromJSON(state)
        .then(() => {

            restoreFuzeBorderObjects();
        if (typeof restoreMagnifierDecorations === "function") restoreMagnifierDecorations();
            restoringHistory = false;

            canvas.renderAll();

            updateEmptyMessage();
            updateUndoRedoButtons();

            const active =
                canvas.getActiveObject();

            if (
                active &&
                isFancyArrow(active)
            ) {

                editingArrow =
                    active;

                showArrowHandles(
                    active
                );

            } else {

                editingArrow = null;

                hideArrowHandles();
            }
        })
        .catch(error => {

            restoringHistory = false;

            console.error(
                "Erreur restauration historique :",
                error
            );
        });
}


function undo() {

    if (historyIndex <= 0) {
        return;
    }

    historyIndex--;

    restoreHistoryState(
        history[historyIndex]
    );
}


function redo() {

    if (
        historyIndex >=
        history.length - 1
    ) {
        return;
    }

    historyIndex++;

    restoreHistoryState(
        history[historyIndex]
    );
}


function updateUndoRedoButtons() {

    document.getElementById(
        "undoButton"
    ).disabled =
        historyIndex <= 0;

    document.getElementById(
        "redoButton"
    ).disabled =
        historyIndex >=
        history.length - 1;
}


