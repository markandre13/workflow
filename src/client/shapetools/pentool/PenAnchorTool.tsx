import { Tool } from "../Tool"
import { Logger } from "toad.js/util/logger/Logger"
import { LogLevel } from "toad.js/util/logger/LogLevel"
import { ShapeEditor } from "client/shapeeditor/ShapeEditor"
import { Outline } from "../../shapeeditor/Outline"

/**
 * sub tool for pen tool
 *
 * add/delete anchors, cut path into two
 */

export class PenAnchorTool extends Tool {
    override activate(editor: ShapeEditor): void {
        log.debug("activate")

        editor.outlines.createOutlines()

        // create outline for all objects in selection -> outline
        // draw anchors for all objects in selection -> decoration
    }
}

class Decoration {

}

const log = Logger.get(PenAnchorTool, LogLevel.DEBUG)