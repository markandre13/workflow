import { Tool } from "../Tool"
import { Logger } from "toad.js/util/logger/Logger"
import { LogLevel } from "toad.js/util/logger/LogLevel"
import { ShapeEditor } from "client/shapeeditor/ShapeEditor"
import { PathShape } from "client/shapes/PathShape"
import { AnchorType } from "../edittool/Anchor"

/**
 * sub tool for pen tool
 *
 * add/delete anchors, cut path into two
 */

export class PenAnchorTool extends Tool {
    override activate(editor: ShapeEditor): void {
        log.debug("activate")

        editor.outlines.createOutlines()

        // create anchors
        // TODO: set cursors and attach additional information to anchors, etc.
        for (const shape of Tool.selection.selection) {
            if (!(shape instanceof PathShape)) {
                // TODO: should work for all shapes
                continue
            }
            for (let idxType = 0, idxValue = 0; idxType < shape.types.length; ++idxType) {
                if (shape.types[idxType] === AnchorType.CLOSE) {
                    break
                }
                let pos = shape.pos(idxType, idxValue)
                if (shape.matrix !== undefined) {
                    pos = shape.matrix.transformPoint(pos)
                }
                editor.decorations.anchor(pos)
                idxValue += shape.length(idxType)
            }
        }
    }
}

const log = Logger.get(PenAnchorTool, LogLevel.DEBUG)