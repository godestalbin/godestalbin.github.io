/* =====================================================
   FERMETURE DES MENUS AVEC ÉCHAP
===================================================== */
// Capture l'événement avant les autres gestionnaires Escape (outils, pipette, etc.)
// afin que la fermeture d'un menu ne déclenche pas une seconde action.
document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;

    const openMenus = document.querySelectorAll(".toolbar-menu[open]");
    if (!openMenus.length) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    openMenus.forEach(menu => {
        menu.open = false;
    });
}, true);


/* ===== Extracted from original script.js, lines 5008-5157 ===== */
/* =====================================================
   ORDRE DES ÉLÉMENTS
===================================================== */


function getSelectedObjectAndBorder() {
    const object = canvas.getActiveObject();

    if (!object) {
        return null;
    }

    const objects = canvas.getObjects();

    // Si la bordure est sélectionnée, retrouver son image.
    let image = object;

    if (object.fuzeBorderOwnerId) {
        image = objects.find(
            obj => obj.fuzeBorderId === object.fuzeBorderOwnerId
        );

        if (!image) {
            return { objects: [object] };
        }
    }

    // Retrouver la bordure associée à l'image.
    const border = image.fuzeBorderId
        ? objects.find(
            obj => obj.fuzeBorderOwnerId === image.fuzeBorderId
        )
        : null;

    return {
        objects: border ? [image, border] : [object]
    };
}



function getSelectedObjectsForZOrder() {
    const selected = canvas.getActiveObject();

    if (!selected) {
        return null;
    }

    const objects = canvas.getObjects();

    // Si la bordure est sélectionnée, retrouver son image.
    let image = selected;

    if (selected.fuzeBorderOwnerId) {
        image = objects.find(
            obj => obj.fuzeBorderId === selected.fuzeBorderOwnerId
        );

        if (!image) {
            return [selected];
        }
    }

    // Retrouver la bordure de l'image.
    const border = image.fuzeBorderId
        ? objects.find(
            obj => obj.fuzeBorderOwnerId === image.fuzeBorderId
        )
        : null;

    // L'image doit rester juste en dessous de sa bordure.
    return border ? [image, border] : [selected];
}



function moveSelectedObjectsInZOrder(direction) {
    const selectedGroup = getSelectedObjectsForZOrder();

    if (!selectedGroup) {
        return;
    }

    const objects = canvas.getObjects();

    function getFrameGroup(object) {
        let image = object;

        // Si l'objet est la bordure, retrouver son image.
        if (object.fuzeBorderOwnerId) {
            image = objects.find(
                obj => obj.fuzeBorderId === object.fuzeBorderOwnerId
            );

            if (!image) {
                return [object];
            }
        }

        // Retrouver la bordure de l'image.
        const border = image.fuzeBorderId
            ? objects.find(
                obj => obj.fuzeBorderOwnerId === image.fuzeBorderId
            )
            : null;

        return (border ? [image, border] : [image]).sort(
            (a, b) => objects.indexOf(a) - objects.indexOf(b)
        );
    }

    const group = [...new Set(selectedGroup)].sort(
        (a, b) => objects.indexOf(a) - objects.indexOf(b)
    );

    if (group.some(obj => !objects.includes(obj))) {
        return;
    }

    const firstIndex = Math.min(
        ...group.map(obj => objects.indexOf(obj))
    );

    const lastIndex = Math.max(
        ...group.map(obj => objects.indexOf(obj))
    );

    // Trouver le cadre immédiatement voisin.
    const neighborIndex = direction === "up"
        ? lastIndex + 1
        : firstIndex - 1;

    if (neighborIndex < 0 || neighborIndex >= objects.length) {
        return;
    }

    const neighborGroup = getFrameGroup(objects[neighborIndex]);

    // Ne pas déplacer un groupe par rapport à lui-même.
    if (neighborGroup.some(obj => group.includes(obj))) {
        return;
    }

    // Retirer les deux groupes de la pile.
    const movingObjects = new Set([...group, ...neighborGroup]);

    const remaining = objects.filter(
        obj => !movingObjects.has(obj)
    );

    // Calculer la position de réinsertion.
    const allIndices = [...group, ...neighborGroup].map(
        obj => objects.indexOf(obj)
    );

    const insertIndex = objects
        .slice(0, Math.min(...allIndices))
        .filter(obj => !movingObjects.has(obj))
        .length;

    // Les groupes sont échangés en une seule pression.
    const newOrder = direction === "up"
        ? [...neighborGroup, ...group]
        : [...group, ...neighborGroup];

    remaining.splice(insertIndex, 0, ...newOrder);

    newOrder.forEach((obj, index) => {
        canvas.moveObjectTo(obj, remaining.indexOf(obj));
    });

    canvas.requestRenderAll();
    saveHistory();
}



function bringSelectedObjectForward() {
    moveSelectedObjectsInZOrder("up");
}


function sendSelectedObjectBackward() {
    moveSelectedObjectsInZOrder("down");
}

/* =====================================================
   MENUS FILE / EDIT
===================================================== */

document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
        const action = button.dataset.action;
        if (action === "open-image") imageInput.click();
        if (action === "copy-png") document.getElementById("copyPngButton").click();
        if (action === "save-png") document.getElementById("downloadPngButton").click();
        if (action === "clear-panel") document.getElementById("clearButton").click();
        document.querySelectorAll(".toolbar-menu").forEach(menu => menu.removeAttribute("open"));
    });
});

document.addEventListener("click", event => {
    if (!event.target.closest(".toolbar-menu")) {
        document.querySelectorAll(".toolbar-menu").forEach(menu => menu.removeAttribute("open"));
    }
});

/* =====================================================
   BOUTONS OUTILS
===================================================== */

document
    .querySelectorAll(
        "[data-tool]"
    )
    .forEach(button => {

        button.addEventListener(
            "click",
            () => {

                // Bordure est une action ponctuelle sur l'image sélectionnée,
                // pas un outil de dessin à activer.
                if (button.dataset.tool === "border") {
                    addBorderToSelectedImage();
                    document.querySelectorAll(".toolbar-menu").forEach(menu => menu.removeAttribute("open"));
                    return;
                }

                setTool(
                    button.dataset.tool
                );
                document.querySelectorAll(".toolbar-menu").forEach(menu => menu.removeAttribute("open"));
            }
        );
    });


document
    .getElementById(
        "undoButton"
    )
    .addEventListener(
        "click",
        undo
    );


document
    .getElementById(
        "redoButton"
    )
    .addEventListener(
        "click",
        redo
    );



/* ===== Extracted from original script.js, lines 5158-5386 ===== */

/* =====================================================
   COPIER / COLLER DES OBJETS
===================================================== */

let fuzeObjectClipboard = null;
let fuzePasteCount = 0;
window.__fuzeHasObjectClipboard = () => !!fuzeObjectClipboard?.length;

function getClipboardSourceObjects() {
    const active = canvas.getActiveObject();
    if (!active) return [];

    const selected = active.type === "activeselection"
        ? active.getObjects()
        : [active];

    const objects = canvas.getObjects();
    const result = [...selected];

    // Une bordure d'image fait partie de l'objet copié.
    selected.forEach(object => {
        if (object.fuzeBorderId) {
            const border = objects.find(
                item => item.fuzeBorderOwnerId === object.fuzeBorderId
            );
            if (border && !result.includes(border)) result.push(border);
        }
    });

    return result.sort(
        (a, b) => objects.indexOf(a) - objects.indexOf(b)
    );
}

async function copySelectedObjects() {
    const selected = getClipboardSourceObjects();
    if (!selected.length) return;

    // Ctrl+C dans Fuze remplace aussi le contenu système précédent.
    // Sinon une ancienne image copiée depuis Windows/Chrome reste présente
    // et peut être confondue avec une image copiée après l'objet Fuze.
    // On vide le presse-papiers système pendant le geste utilisateur ; si
    // l'utilisateur copie ensuite une image externe, celle-ci le remplacera.
    let clearSystemClipboard = Promise.resolve();
    if (navigator.clipboard?.writeText) {
        clearSystemClipboard = navigator.clipboard.writeText("").catch(error => {
            console.warn("Impossible de vider le presse-papiers système :", error);
        });
    }

    try {
        await clearSystemClipboard;
        // ActiveSelection place temporairement ses objets dans le repère du
        // groupe. La désélection les remet dans le repère du canvas avant clone.
        const hadMultipleSelection = canvas.getActiveObject()?.type === "activeselection";
        if (hadMultipleSelection) canvas.discardActiveObject();

        try {
            // Les objets sont clonés en mémoire : le presse-papiers reste
            // indépendant des originaux et des collages ultérieurs.
            fuzeObjectClipboard = await Promise.all(
                selected.map(object => object.clone(SERIALIZED_PROPERTIES))
            );
        } finally {
            // Restaurer exactement la sélection source après la copie.
            if (hadMultipleSelection) {
                canvas.setActiveObject(new fabric.ActiveSelection(selected, { canvas }));
                canvas.requestRenderAll();
            }
        }
        fuzePasteCount = 0;
        updateStatus(selected.length > 1
            ? `${selected.length} objets copiés`
            : "Objet copié");
    } catch (error) {
        console.error("Erreur lors de la copie des objets :", error);
        updateStatus("Impossible de copier les objets");
    }
}

async function pasteCopiedObjects() {
    if (!fuzeObjectClipboard?.length) return;

    // Un collage crée une sélection éditable : quitter d'abord l'outil actif.
    setTool("select");

    try {
        const pasted = await Promise.all(
            fuzeObjectClipboard.map(object =>
                object.clone(SERIALIZED_PROPERTIES)
            )
        );

        // Centrer la copie (ou la sélection complète) sous le pointeur.
        // Les coordonnées sont dans le repère du canvas : zoom et déplacement
        // de la vue sont donc pris en compte.
        const pastePoint = getCanvasPastePoint();
        pasted.forEach(object => object.setCoords());
        const bounds = pasted.map(object => object.getBoundingRect());
        const minLeft = Math.min(...bounds.map(rect => rect.left));
        const minTop = Math.min(...bounds.map(rect => rect.top));
        const maxRight = Math.max(...bounds.map(rect => rect.left + rect.width));
        const maxBottom = Math.max(...bounds.map(rect => rect.top + rect.height));
        const offsetX = pastePoint.x - (minLeft + maxRight) / 2;
        const offsetY = pastePoint.y - (minTop + maxBottom) / 2;

        // Recréer les identifiants des bordures pour éviter tout lien
        // avec les images originales ou les collages précédents.
        const borderIds = new Map();
        pasted.forEach(object => {
            if (object.fuzeBorderId) {
                borderIds.set(
                    object.fuzeBorderId,
                    `fuze-border-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
                );
            }
        });

        pasted.forEach(object => {
            object.set({
                left: (object.left || 0) + offsetX,
                top: (object.top || 0) + offsetY
            });

            // Les extrémités des flèches sont mémorisées dans le repère
            // du canvas (contrairement à arrowPointStart/End, locaux au Path).
            // Il faut donc les décaler elles aussi, sinon les handles des
            // flèches collées restent ancrés sur les coordonnées d'origine.
            ["x1", "y1", "x2", "y2"].forEach(property => {
                if (typeof object[property] === "number") {
                    object[property] += property === "x1" || property === "x2"
                        ? offsetX
                        : offsetY;
                }
            });

            if (object.fuzeBorderId && borderIds.has(object.fuzeBorderId)) {
                object.fuzeBorderId = borderIds.get(object.fuzeBorderId);
            }
            if (object.fuzeBorderOwnerId && borderIds.has(object.fuzeBorderOwnerId)) {
                object.fuzeBorderOwnerId = borderIds.get(object.fuzeBorderOwnerId);
            }
            object.setCoords();
            canvas.add(object);
        });

        canvas.discardActiveObject();

        if (pasted.length === 1) {
            canvas.setActiveObject(pasted[0]);
        } else {
            const selection = new fabric.ActiveSelection(pasted, { canvas });
            canvas.setActiveObject(selection);
        }

        fuzePasteCount++;
        canvas.requestRenderAll();
        saveHistory();
        updateEmptyMessage();
        updateStatus(pasted.length > 1
            ? `${pasted.length} objets collés`
            : "Objet collé");
    } catch (error) {
        console.error("Erreur lors du collage des objets :", error);
        updateStatus("Impossible de coller les objets");
    }
}

function deleteSelectedObjects() {
    const active = canvas.getActiveObject();
    if (!active) return false;

    const selected = active.type === "activeselection"
        ? [...active.getObjects()]
        : [active];

    const allObjects = canvas.getObjects();
    const toDelete = new Set(selected);

    // Supprimer l'image, sa bordure et le support noir qui porte son ombre.
    // Ces trois objets forment un seul élément logique dans Fuze.
    const groupBorderIds = new Set();
    selected.forEach(object => {
        if (object.fuzeGroupBorderId) groupBorderIds.add(object.fuzeGroupBorderId);
        if (object.fuzeGroupBorderShadowOwnerId) groupBorderIds.add(object.fuzeGroupBorderShadowOwnerId);
    });
    groupBorderIds.forEach(borderId => {
        allObjects.filter(item => item.fuzeGroupBorderId === borderId || item.fuzeGroupBorderShadowOwnerId === borderId)
            .forEach(item => toDelete.add(item));
    });

    const borderIds = new Set();
    selected.forEach(object => {
        if (object.fuzeBorderId) borderIds.add(object.fuzeBorderId);
        if (object.fuzeBorderOwnerId) borderIds.add(object.fuzeBorderOwnerId);
        if (object.fuzeBorderShadowOwnerId) borderIds.add(object.fuzeBorderShadowOwnerId);
    });

    borderIds.forEach(borderId => {
        const image = allObjects.find(item => item.fuzeBorderId === borderId);
        const border = allObjects.find(item => item.fuzeBorderOwnerId === borderId);
        const shadowBacking = allObjects.find(item => item.fuzeBorderShadowOwnerId === borderId);
        if (image) toDelete.add(image);
        if (border) toDelete.add(border);
        if (shadowBacking) toDelete.add(shadowBacking);
    });

    canvas.discardActiveObject();
    toDelete.forEach(object => canvas.remove(object));

    if (editingArrow && toDelete.has(editingArrow)) {
        editingArrow = null;
        hideArrowHandles();
    }

    canvas.requestRenderAll();
    saveHistory();
    updateEmptyMessage();
    updateUndoRedoButtons();
    return true;
}


/* =====================================================
   CLAVIER
===================================================== */

document.addEventListener("keydown", event => {

    // Échap revient au mode Select. Pendant l'édition d'un texte, il quitte
    // également l'édition Fabric.js avant de changer d'outil.
    if (event.key === "Escape") {
        const target = event.target;
        const isFormField =
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement ||
            target.isContentEditable;

        if (!isFormField || (editingText && editingText.isEditing)) {
            event.preventDefault();
            if (editingText && editingText.isEditing) {
                editingText.exitEditing();
            }
            setTool("select");
            return;
        }
    }

    /* =================================================
       UNDO
    ================================================= */

    if (
        event.ctrlKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "z"
    ) {

        event.preventDefault();

        if (
            editingText &&
            editingText.isEditing
        ) {

            editingText.exitEditing();

            requestAnimationFrame(() => {
                undo();
            });

        } else {

            undo();
        }

        return;
    }


    /* =================================================
       REDO
    ================================================= */

    if (
        (
            event.ctrlKey &&
            event.key.toLowerCase() === "y"
        )
        ||
        (
            event.ctrlKey &&
            event.shiftKey &&
            event.key.toLowerCase() === "z"
        )
    ) {

        event.preventDefault();

        if (
            editingText &&
            editingText.isEditing
        ) {

            editingText.exitEditing();

            requestAnimationFrame(() => {
                redo();
            });

        } else {

            redo();
        }

        return;
    }


    /* =================================================
       NE PAS INTERCEPTER LES CHAMPS HTML
    ================================================= */

    const target = event.target;

    // Les contrôles du bandeau (taille image, couleur, épaisseur,
    // transparence, taille du texte et zoom) peuvent conserver le focus
    // après leur utilisation. Ils ne doivent pas bloquer les raccourcis Fuze.
    // En revanche, on continue d'ignorer les véritables champs de saisie
    // situés ailleurs dans l'interface.
    const isFormField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target.isContentEditable;

    const isToolbarControl = Boolean(
        target.closest && target.closest(".toolbar")
    );

    if (isFormField && !isToolbarControl) {
        return;
    }

    // Backspace est réservé à l'édition du contenu des champs (notamment
    // les contrôles numériques du bandeau). Il ne supprime jamais un objet.
    // Hors d'un champ, on neutralise aussi Backspace pour éviter la
    // navigation arrière du navigateur.
    if (event.key === "Backspace") {
        if (!isFormField) {
            event.preventDefault();
        }
        return;
    }


    /* =================================================
       RACCOURCIS FUZE
    ================================================= */

    const key = event.key.toLowerCase();

    // J : faire défiler la justification du texte sélectionné.
    // Le raccourci n'intervient pas pendant la saisie du texte (gérée plus
    // haut par le contrôle contenteditable de Fabric).
    if (
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.shiftKey &&
        key === "j"
    ) {
        const selectedObject = canvas.getActiveObject();
        const isTextObject = selectedObject &&
            ["i-text", "text", "textbox"].includes(selectedObject.type);

        if (isTextObject && !(editingText && editingText.isEditing)) {
            event.preventDefault();

            const alignments = ["center", "left", "right"];
            const currentIndex = alignments.indexOf(selectedObject.textAlign || "left");
            const nextAlignment = alignments[(currentIndex + 1) % alignments.length];

            selectedObject.set("textAlign", nextAlignment);
            selectedObject.initDimensions();
            selectedObject.setCoords();
            canvas.requestRenderAll();
            saveHistory();

            const alignmentLabels = {
                center: FUZE_LANGUAGE === "en" ? "Centered" : "Centré",
                left: FUZE_LANGUAGE === "en" ? "Left justified" : "Aligné à gauche",
                right: FUZE_LANGUAGE === "en" ? "Right justified" : "Aligné à droite"
            };
            updateStatus(alignmentLabels[nextAlignment]);
            return;
        }
    }

    // Ctrl+A : sélectionner tous les éléments présents sur le canvas.
    // Les poignées des flèches sont des éléments HTML et ne font donc pas
    // partie de canvas.getObjects(). On exclut seulement l'objet temporaire
    // utilisé pendant un dessin en cours.
    if (
        event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey &&
        !event.metaKey &&
        key === "a"
    ) {
        if (editingText && editingText.isEditing) {
            return;
        }

        // Ctrl+A bascule également vers Select avant de créer la sélection.
        // setTool("select") réactive la sélection des objets sans effacer
        // l'ActiveSelection qui sera construite juste après.
        setTool("select");

        const objects = canvas.getObjects().filter(object =>
            object !== temporaryObject && object.visible !== false
        );

        event.preventDefault();

        if (!objects.length) {
            canvas.discardActiveObject();
            canvas.requestRenderAll();
            updateStatus("Aucun objet à sélectionner");
            return;
        }

        canvas.discardActiveObject();

        if (objects.length === 1) {
            canvas.setActiveObject(objects[0]);
        } else {
            canvas.setActiveObject(
                new fabric.ActiveSelection(objects, { canvas })
            );
        }

        canvas.requestRenderAll();
        updateStatus("Tous les objets sélectionnés");
        return;
    }

    // Copier / coller les objets sélectionnés (presse-papiers interne Fuze).
    if (event.ctrlKey && !event.altKey && !event.metaKey && key === "c") {
        if (!(editingText && editingText.isEditing) && canvas.getActiveObject()) {
            event.preventDefault();
            copySelectedObjects();
            return;
        }
    }

    // Ctrl+V est traité dans l'événement "paste" (files.js), afin de
    // pouvoir examiner le vrai presse-papiers système avant le presse-papiers
    // interne Fuze. Une image copiée depuis Chrome doit être prioritaire.

    // Ouvrir / enregistrer un document Fuze.
    if (event.ctrlKey && event.shiftKey && !event.altKey && key === "o") {
        event.preventDefault();
        chooseFuzeFile();
        return;
    }

    if (event.ctrlKey && event.shiftKey && !event.altKey && key === "s") {
        event.preventDefault();
        saveFuzeFile();
        return;
    }

    // Actions de fichier : raccourcis choisis pour éviter les commandes Chrome.
    if (event.ctrlKey && !event.shiftKey && !event.altKey && key === "o") {
        event.preventDefault();
        imageInput.click();
        return;
    }

    if (event.ctrlKey && !event.shiftKey && !event.altKey && key === "s") {
        event.preventDefault();
        document.getElementById("downloadPngButton").click();
        return;
    }

    if (event.ctrlKey && event.altKey && !event.shiftKey && key === "c") {
        event.preventDefault();
        document.getElementById("copyPngButton").click();
        return;
    }

    if (event.ctrlKey && event.altKey && !event.shiftKey && key === "backspace") {
        event.preventDefault();
        document.getElementById("clearButton").click();
        return;
    }

    // Bordure : action sur l’image actuellement sélectionnée.
    if (!event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey && key === "o") {
        event.preventDefault();
        addBorderToSelectedImage();
        document.querySelectorAll(".toolbar-menu").forEach(menu => menu.removeAttribute("open"));
        return;
    }

    // Tampon : Shift+T.
    if (!event.ctrlKey && !event.altKey && !event.metaKey && event.shiftKey && key === "t") {
        event.preventDefault();
        setTool("stamp");
        document.querySelectorAll(".toolbar-menu").forEach(menu => menu.removeAttribute("open"));
        return;
    }

    // Flèche simple : Shift+A.
    if (!event.ctrlKey && !event.altKey && !event.metaKey && event.shiftKey && key === "a") {
        event.preventDefault();
        setTool("simpleArrow");
        document.querySelectorAll(".toolbar-menu").forEach(menu => menu.removeAttribute("open"));
        return;
    }

    // Pipette : P active/désactive le prélèvement de couleur.
    if (!event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey && key === "p") {
        event.preventDefault();
        activateEyedropper();
        document.querySelectorAll(".toolbar-menu").forEach(menu => menu.removeAttribute("open"));
        return;
    }

    // Sélection rapide des outils : uniquement sans modificateur.
    if (!event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
        const toolByKey = {
            s: "select",
            t: "text",
            k: "callout",
            n: "number",
            a: "arrow",
            q: "curvedArrow",
            r: "rectangle",
            c: "circle",
            f: "felt",
            h: "highlight",
            b: "blur",
            z: "magnifier"
        };
        if (toolByKey[key]) {
            event.preventDefault();
            setTool(toolByKey[key]);
            document.querySelectorAll(".toolbar-menu").forEach(menu => menu.removeAttribute("open"));
            return;
        }
    }

    /* =================================================
       SUPPRESSION
    ================================================= */

    // La suppression d'un objet se fait avec Delete uniquement.
    // Backspace reste disponible pour corriger les valeurs des champs.
    if (event.key === "Delete") {
        if (canvas.getActiveObject()) {
            event.preventDefault();
            deleteSelectedObjects();
        }
        return;
    }});

// Masquer temporairement les poignées pendant le déplacement clavier.
// Le délai est réinitialisé à chaque répétition de touche : les poignées
// ne réapparaissent qu'une fois le déplacement terminé.
let arrowHandlesRestoreTimer = null;
const ARROW_HANDLES_RESTORE_DELAY = 400;

function temporarilyHideArrowHandlesForKeyboardMove() {
    const activeObject = canvas.getActiveObject();

    if (
        !activeObject ||
        (activeObject.arrowType !== "simple" && activeObject.arrowType !== "fancy") ||
        editingArrow !== activeObject
    ) {
        return;
    }

    if (arrowHandlesRestoreTimer !== null) {
        clearTimeout(arrowHandlesRestoreTimer);
        arrowHandlesRestoreTimer = null;
    }

    hideArrowHandles();

    const arrow = activeObject;
    arrowHandlesRestoreTimer = setTimeout(() => {
        arrowHandlesRestoreTimer = null;

        // Ne réafficher les poignées que si cette même flèche est toujours
        // sélectionnée et en cours d'édition.
        if (canvas.getActiveObject() === arrow && editingArrow === arrow) {
            showArrowHandles(arrow);
        }
    }, ARROW_HANDLES_RESTORE_DELAY);
}


function moveSelectedObjectsByKeyboard(dx, dy) {

    const selection = getSelectedObjectAndBorder();

    if (!selection || !selection.objects.length) {
        return false;
    }

    // Déplacer ensemble l'image et sa bordure éventuelle.
    // Pour une sélection multiple Fabric.js, l'objet actif est
    // l'ActiveSelection : modifier sa position déplace tous ses objets.
    selection.objects.forEach(object => {
        const previousLeft = object.left || 0;
        const previousTop = object.top || 0;

        object.set({
            left: previousLeft + dx,
            top: previousTop + dy
        });
        object.setCoords();

        // Le déplacement clavier ne déclenche pas les événements Fabric
        // object:moving. Les flèches utilisent cet événement pour mettre à
        // jour leurs coordonnées et repositionner leurs poignées.
        if (object.arrowType === "simple" || object.arrowType === "fancy") {
            object.__previousLeft = previousLeft;
            object.__previousTop = previousTop;

            canvas.fire("object:moving", { target: object });

            delete object.__previousLeft;
            delete object.__previousTop;
        }
    });

    canvas.requestRenderAll();
    saveHistory();

    return true;
}


document.addEventListener("keydown", event => {

    const target = event.target;

    // Ne pas intercepter les flèches dans les champs ou pendant
    // l'édition directe d'un texte Fabric.js.
    if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target.isContentEditable ||
        (editingText && editingText.isEditing)
    ) {
        return;
    }

    // Ctrl + flèche : modifier le z-index.
    if (
        event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.shiftKey &&
        (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
        if (!canvas.getActiveObject()) {
            return;
        }

        event.preventDefault();

        if (event.key === "ArrowUp") {
            bringSelectedObjectForward();
        } else {
            sendSelectedObjectBackward();
        }

        return;
    }

    // Flèches seules : déplacement précis d'un pixel.
    if (
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.shiftKey
    ) {
        const movements = {
            ArrowUp: [0, -1],
            ArrowRight: [1, 0],
            ArrowDown: [0, 1],
            ArrowLeft: [-1, 0]
        };

        const movement = movements[event.key];

        if (!movement || !canvas.getActiveObject()) {
            return;
        }

        event.preventDefault();
        temporarilyHideArrowHandlesForKeyboardMove();
        moveSelectedObjectsByKeyboard(movement[0], movement[1]);
    }
});
