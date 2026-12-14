/*
 *  workflow - A collaborative real-time white- and kanban board
 *  Copyright (C) 2018-2021 Mark-André Hopf <mhopf@mark13.org>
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

/******************************************************************
 * TERMS
 * o decoration: a rectangular frame with the handles (FIXME: frame is missing, TODO: pivot point for rotation as handle)
 * o outline   : an outline of the selected shapes
 *               transformations will only be applied to the outline
 *               until the mouse is released, upon which the transformation
 *               is applied to the model/send to the server
 ******************************************************************/

 import { Rectangle } from "shared/geometry/Rectangle"
import { PointLike } from "shared/geometry/Point"
import { ShapeEditor, Operation } from "../shapeeditor/ShapeEditor";
import { EditorPointerEvent } from "../shapeeditor/EditorPointerEvent";
import { EditorKeyboardEvent } from "../shapeeditor/EditorKeyboardEvent";
import { Tool } from "./Tool"
import { BoxTool } from "./BoxTool"
import { TextShape } from "../shapes/TextShape";
import { TextEditor } from "client/wordwrap/TextEditor"

enum TextCursorType {
    NONE,
    EDIT,
    AREA,
    SHAPE,
    PATH
}

enum TextToolState {
    NONE,
    AREA,
    EDIT
}

export class TextTool extends BoxTool {
    state: TextToolState
    currentCursor: TextCursorType

    mouseDownAt!: PointLike
    defs!: SVGDefsElement
    svgRect!: SVGRectElement

    shape!: TextShape // FIXME: this doesn't work in server mode
    texteditor?: TextEditor

    constructor() {
        super()
        this.state = TextToolState.NONE
        this.currentCursor = TextCursorType.NONE
    }

    override activate(editor: ShapeEditor) {
        this.state = TextToolState.NONE
        Tool.setHint(`type tool: <pointer>drag</pointer> to add text area`)
    }

    override deactivate(editor: ShapeEditor) {
        this.stopEdit(editor)
        this.setCursor(TextCursorType.NONE, editor.svg)
        editor.svg.style.cursor = "default"
        this.removeOutlines(editor)
        this.removeDecoration(editor)
    }

    override pointerdown(event: EditorPointerEvent) {
        let shape = event.editor.selectedLayer!.findShapeAt(event)
        if (shape === undefined) {
            this.state = TextToolState.AREA
            this.startDrawTextArea(event)
        } else {
            if (shape instanceof TextShape) {
                this.shape = shape
                this.state = TextToolState.EDIT
                Tool.selection.set(shape)
                this.updateDecorationOfSelection(event.editor)
                this.startEdit(event.editor)
                this.texteditor!.mousedown(event)
            } else {
                // create text within shape
            }
        }
    }

    override pointermove(event: EditorPointerEvent) {
        switch (this.state) {
            case TextToolState.EDIT:
                if (event.editor.pointerIsDown) {
                    this.texteditor!.mousemove(event)
                    return
                }
            case TextToolState.NONE:
                this.setCursorBasedOnShapeBelowMouse(event)
                break
            case TextToolState.AREA:
                this.resizeDrawTextArea(event)
                break
        }
    }

    override pointerup(event: EditorPointerEvent) {
        switch (this.state) {
            case TextToolState.AREA:
                this.stopDrawTextArea(event)
                this.createTextArea(event)
                this.state = TextToolState.EDIT
                this.startEdit(event.editor)
                break
        }
    }

    override keydown(event: EditorKeyboardEvent) {
        if (this.state == TextToolState.EDIT) {
            this.texteditor!.keydown(event)
            event.editor.model?.signal.emit({
                operation: Operation.UPDATE_SHAPES,
                shapes: [this.shape]
            })
        }
    }

    override clipboard(editor: ShapeEditor, event: ClipboardEvent) {
        if (this.state == TextToolState.EDIT) {
            this.texteditor!.clipboard(editor, event)
            editor.model?.signal.emit({
                operation: Operation.UPDATE_SHAPES,
                shapes: [this.shape]
            })
        }
    }

    protected setCursor(type: TextCursorType, svg: SVGElement) {
        if (this.currentCursor === type)
            return
        this.currentCursor = type
        svg.style.cursor = ""
        switch (type) {
            case TextCursorType.NONE:
                svg.style.cursor = "default"
                break
            case TextCursorType.EDIT:
                svg.style.cursor = `url(${Tool.cursorPath}text-edit.svg) 9 12, move`
                break
            case TextCursorType.AREA:
                svg.style.cursor = `url(${Tool.cursorPath}text-area.svg) 9 12, move`
                break
            case TextCursorType.SHAPE:
                svg.style.cursor = `url(${Tool.cursorPath}text-shape.svg) 9 12, move`
                break
            case TextCursorType.PATH:
                svg.style.cursor = `url(${Tool.cursorPath}text-path.svg) 9 12, move`
                break
        }
    }

    protected setCursorBasedOnShapeBelowMouse(event: EditorPointerEvent) {
        let shape = event.editor.selectedLayer!.findShapeAt(event)
        // console.log(`at ${event.x},${event.y} found ${shape}`)
        if (shape === undefined) {
            this.setCursor(TextCursorType.AREA, event.editor.svg)
        } else {
            if (shape instanceof TextShape) {
                this.setCursor(TextCursorType.EDIT, event.editor.svg)
            } else {
                this.setCursor(TextCursorType.SHAPE, event.editor.svg)
            }
        }
    }

    //
    // Edit
    //

    startEdit(editor: ShapeEditor) {
        this.stopEdit(editor)
        this.texteditor = new TextEditor(editor, this.shape)
    }

    stopEdit(editor: ShapeEditor) {
        if (this.texteditor === undefined)
            return
        this.texteditor.stop()
        this.texteditor = undefined
        editor.model?.signal.emit({
            operation: Operation.UPDATE_SHAPES,
            shapes: [this.shape]
        })
    }

    //
    // TextArea
    //

    protected startDrawTextArea(event: EditorPointerEvent) {
        this.mouseDownAt = event
        // create text area
        this.defs = document.createElementNS("http://www.w3.org/2000/svg", "defs")
        this.defs.innerHTML =
            `<pattern id="textToolPattern"
                x="0" y="0" width="100" height="4"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)">
               <line x1="0" y1="0" x2="100" y2="0" style="stroke: rgb(79,128,255)" />
            </pattern>`
        event.editor.svg.appendChild(this.defs)

        this.svgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect")
        this.svgRect.setAttributeNS("", 'stroke', 'rgb(79,128,255)')
        this.svgRect.setAttributeNS("", 'fill', 'url(#textToolPattern)')
        event.editor.decorations.appendChild(this.svgRect)
    }

    protected resizeDrawTextArea(event: EditorPointerEvent) {
        let x0 = this.mouseDownAt!.x, y0 = this.mouseDownAt!.y, x1 = event.x, y1 = event.y
        if (x1 < x0) [x0, x1] = [x1, x0]
        if (y1 < y0) [y0, y1] = [y1, y0]
        this.svgRect!.setAttributeNS("", "x", `${Math.round(x0) + 0.5}`) // FIXME: just a hunch for nice rendering
        this.svgRect!.setAttributeNS("", "y", `${Math.round(y0) + 0.5}`)
        this.svgRect!.setAttributeNS("", "width", `${Math.round(x1 - x0)}`)
        this.svgRect!.setAttributeNS("", "height", `${Math.round(y1 - y0)}`)
    }

    protected stopDrawTextArea(event: EditorPointerEvent) {
        event.editor.decorations.removeChild(this.svgRect)
        event.editor.svg.removeChild(this.defs)
    }

    protected createTextArea(event: EditorPointerEvent) {
        let x0 = this.mouseDownAt!.x,
            y0 = this.mouseDownAt!.y,
            x1 = event.x,
            y1 = event.y

        if (x1 < x0) [x0, x1] = [x1, x0]
        if (y1 < y0) [y0, y1] = [y1, y0]

        // we add the shape here
        let rect = new Rectangle(x0, y0, x1 - x0, y1 - y0)
        this.shape = new TextShape(rect)
        event.editor.addShape(this.shape)

        Tool.selection.set(this.shape)
        this.updateDecorationOfSelection(event.editor)
    }
}
