/*
 *  workflow - A collaborative real-time white- and kanban board
 *  Copyright (C) 2018-2022 Mark-André Hopf <mhopf@mark13.org>
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU Affero General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU Affero General Public License for more details.
 *
 *  You should have received a copy of the GNU Affero General Public License
 *  along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

// Quick orientation for myself before going to work:

// Similar tools:
// Curvature Tool (Shift+~): draw lines first, then bend them (isograph picking a curve?)
// how about combining this with the pen tool by moving add/remove anchor elsewhere?

// Pencil Tool (N): Freehand with fixed width (Icon: isograph/radiograph & winding line)
// Paintbrush Tool (B): Freehand with variable width (Icon: brush/nib)
// pencil, brush, nib, ... should all be the same tool, but with different configuration,
// similar to manga studio/cell studio paint, icon/cursor would be a nib, which might be
// confusion to illustrator users but it would be more realistic

// Blob Tool (Shift B): Like the marker tool I came up with (Icon: marker)

// Testing: I want visual unit tests for this!!!

// cleanup to do before continuing
// [ ] write domain dictionary
// [ ] is there a name for the boundary shown by the arrange tool?
// [ ] make outline and decotations their own classes
//     (decorations may manage the anchor classes i added)

import { PenCreateTool, State } from "./PenCreateTool"
import { DemultiplexerTool } from "../DemultiplexerTool"
import { Tool } from "../Tool"
import { PenAnchorTool } from "./PenAnchorTool"
import { Logger } from "toad.js/util/logger/Logger"
import { ShapeEditor } from "client/shapeeditor/ShapeEditor"
import { EditorPointerEvent } from "client/shapeeditor/EditorPointerEvent"
import { EditorKeyboardEvent } from "client/shapeeditor/EditorKeyboardEvent"

export class PenTool extends DemultiplexerTool {
    readonly createTool = new PenCreateTool()
    readonly anchorTool = new PenAnchorTool()

    constructor() {
        super()
        this.output = this.createTool
    }

    override activate(editor: ShapeEditor): void {
        if (Tool.selection.empty()) {
            log.debug("activate: selection is empty -> create")
            this.output = this.createTool
            this.createTool._state = State.READY
        } else {
            log.debug("activate: selection is NOT empty -> edit anchors")
            this.output = this.anchorTool
        }
        super.activate(editor)
    }

    override pointerEvent(event: EditorPointerEvent): void {
        super.pointerEvent(event)
        if (this.output === this.anchorTool && this.anchorTool.needToSwitchToCreateMode) {
            this.anchorTool.deactivate(event.editor)
            this.output = this.createTool
            this.createTool.activate(event.editor)
            if (this.anchorTool.continueShape) {
                this.createTool.continueShape(event.editor, this.anchorTool.continueShape, this.anchorTool.continueAnchor!)
            } else {
                this.createTool._state = State.READY
                this.createTool.pointerEvent(event)
            }
        }
    }

    override keyEvent(event: EditorKeyboardEvent): void {
        if (event.type === "down" && this.output === this.createTool) {
            if (event.value === "Escape" || event.value === "Enter") {
                this.createTool.deactivate(event.editor)
                this.output = this.anchorTool
                this.anchorTool.activate(event.editor)
                return
            }
        }
        super.keyEvent(event)
    }
}

const log = Logger.get(PenTool)