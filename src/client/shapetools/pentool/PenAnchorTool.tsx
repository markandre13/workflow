import { Tool } from "../Tool"
import { Logger } from "toad.js/util/logger/Logger"
import { LogLevel } from "toad.js/util/logger/LogLevel"
import { ShapeEditor } from "client/shapeeditor/ShapeEditor"
import { Shape } from "client/shapes/Shape"

/**
 * sub tool for pen tool
 *
 * add/delete anchors, cut path into two
 */

export class PenAnchorTool extends Tool {
    override activate(editor: ShapeEditor): void {
        log.debug("activate")

        const outline = new Outline(editor)
        outline.createOutlines()

        // create outline for all objects in selection -> outline
        // draw anchors for all objects in selection -> decoration
    }
}

class Decoration {

}

class Outline {
    private editor: ShapeEditor
    private outlines: SVGGElement

    constructor(editor: ShapeEditor) {
        this.editor = editor
        this.outlines = editor.outline
    }

    createOutlines() {
        for (let shape of Tool.selection.selection) {
            this.outlines.appendChild(this.createOutline(shape))
        }
    }

    createOutline(shape: Shape) {
        let path = shape.getPath()
        if (shape.matrix !== undefined) {
            path.transform(shape.matrix)
        }
        // path.transform(this.transformation)
        let svg = path.updateSVG(this.editor.outline, undefined)
        Tool.setOutlineColors(svg)
        return svg
    }

    removeOutlines(): void {
        this.editor.removeOutlines()
    }

}

const log = Logger.get(PenAnchorTool, LogLevel.DEBUG)