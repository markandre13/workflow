/*
 *  workflow - A collaborative real-time white- and kanban board
 *  Copyright (C) 2018-2026 Mark-André Hopf <mhopf@mark13.org>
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

import { Rectangle } from "shared/geometry/Rectangle"
import { PointLike } from "shared/geometry/Point"
import { ShapeEditor, EditorPointerEvent, EditorKeyboardEvent, Operation } from "../shapeeditor"
import { Tool } from "./Tool"
import * as shapes from "../shapes"

enum State {
    NONE,
    AREA,
    EDIT
}

/**
 * types HTML text (see shapes.HTMLShape) into a text area
 */
export class HTMLTextTool extends Tool {
    state = State.NONE

    mouseDownAt!: PointLike
    defs!: SVGDefsElement
    svgRect!: SVGRectElement

    shape?: shapes.HTMLShape

    /** true while the browser copies the hidden selection, see copyNatively */
    protected copying = false

    override activate(editor: ShapeEditor) {
        this.state = State.NONE
        Tool.setHint(`html type tool: <pointer>drag</pointer> to add text area`)
    }

    override deactivate(editor: ShapeEditor) {
        this.stopEdit(editor)
        editor.svg.style.cursor = "default"
        this.removeOutlines(editor)
        this.removeDecoration(editor)
    }

    override pointerdown(event: EditorPointerEvent) {
        const shape = event.editor.selectedLayer!.findShapeAt(event)
        if (shape === undefined) {
            this.state = State.AREA
            this.startDrawTextArea(event)
        } else
        if (shape instanceof shapes.HTMLShape) {
            this.shape = shape
            this.state = State.EDIT
            Tool.selection.set(shape)
            this.updateDecorationOfSelection(event.editor)
            this.startEdit(event.editor)
            shape.mouseEvent({ type: "down", pos: this.localPosition(shape, event), leftButton: true })
            this.updated(event.editor)
        }
    }

    override pointermove(event: EditorPointerEvent) {
        switch (this.state) {
            case State.EDIT:
                if (event.editor.pointerIsDown && this.shape) {
                    this.shape.mouseEvent({ type: "move", pos: this.localPosition(this.shape, event), leftButton: true })
                    this.updated(event.editor)
                }
                break
            case State.AREA:
                this.resizeDrawTextArea(event)
                break
        }
    }

    override pointerup(event: EditorPointerEvent) {
        switch (this.state) {
            case State.AREA:
                this.stopDrawTextArea(event)
                this.createTextArea(event)
                this.state = State.EDIT
                this.startEdit(event.editor)
                break
        }
    }

    override keydown(event: EditorKeyboardEvent) {
        if (this.state != State.EDIT || !this.shape)
            return
        const handled = this.shape.keyDown({
            key: event.value,
            shift: event.shift,
            control: event.ctrl || event.meta
        })
        if (handled) {
            event.preventDefault()
            this.updated(event.editor)
        }
    }

    override clipboard(editor: ShapeEditor, event: ClipboardEvent) {
        if (this.copying || this.state != State.EDIT || !this.shape)
            return
        switch (event.type) {
            case "copy": {
                const copied = this.shape.copySelection()
                if (copied) {
                    this.copyNatively(copied.html)
                }
            } break
            case "cut": {
                const copied = this.shape.copySelection()
                if (copied) {
                    this.copyNatively(copied.html)
                    this.shape.cutSelection()
                    this.updated(editor)
                }
            } break
            case "paste": {
                if (!event.clipboardData)
                    return
                const pasted = this.shape.pasteData({
                    plain: event.clipboardData.getData("text/plain"),
                    html: event.clipboardData.getData("text/html")
                })
                if (pasted) {
                    event.preventDefault()
                    this.updated(editor)
                }
            } break
        }
    }

    /**
     * Safari ignores clipboard data written by a page, but it copies a selection of the page
     * with its own rich text and HTML. So the markup is selected in a hidden element and the
     * browser's default copy takes it from there.
     */
    protected copyNatively(html: string) {
        const holder = document.createElement("div")
        holder.style.cssText = "position:fixed;left:0;top:0;opacity:0;pointer-events:none;white-space:pre"
        holder.innerHTML = html
        document.body.appendChild(holder)

        const selection = window.getSelection()!
        const previous = selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : undefined
        const range = document.createRange()
        range.selectNodeContents(holder)
        selection.removeAllRanges()
        selection.addRange(range)

        this.copying = true
        setTimeout(() => {
            this.copying = false
            selection.removeAllRanges()
            if (previous)
                selection.addRange(previous)
            holder.remove()
        })
    }

    //
    // Edit
    //

    startEdit(editor: ShapeEditor) {
        this.stopEdit(editor)
        if (this.shape) {
            this.shape.editing = true
            this.updated(editor)
        }
    }

    stopEdit(editor: ShapeEditor) {
        if (this.shape === undefined || !this.shape.editing)
            return
        this.shape.editing = false
        this.updated(editor)
    }

    protected updated(editor: ShapeEditor) {
        editor.model?.signal.emit({
            operation: Operation.UPDATE_SHAPES,
            shapes: [this.shape!]
        })
    }

    protected localPosition(shape: shapes.HTMLShape, event: EditorPointerEvent): PointLike {
        return { x: event.x - shape.origin.x, y: event.y - shape.origin.y }
    }

    //
    // TextArea
    //

    protected startDrawTextArea(event: EditorPointerEvent) {
        this.mouseDownAt = { x: event.x, y: event.y }
        this.defs = document.createElementNS("http://www.w3.org/2000/svg", "defs")
        this.defs.innerHTML =
            `<pattern id="htmlTextToolPattern"
                x="0" y="0" width="100" height="4"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)">
               <line x1="0" y1="0" x2="100" y2="0" style="stroke: rgb(79,128,255)" />
            </pattern>`
        event.editor.svg.appendChild(this.defs)

        this.svgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect")
        this.svgRect.setAttributeNS("", 'stroke', 'rgb(79,128,255)')
        this.svgRect.setAttributeNS("", 'fill', 'url(#htmlTextToolPattern)')
        event.editor.decoration.appendChild(this.svgRect)
    }

    protected resizeDrawTextArea(event: EditorPointerEvent) {
        let x0 = this.mouseDownAt.x, y0 = this.mouseDownAt.y, x1 = event.x, y1 = event.y
        if (x1 < x0) [x0, x1] = [x1, x0]
        if (y1 < y0) [y0, y1] = [y1, y0]
        this.svgRect.setAttributeNS("", "x", `${Math.round(x0) + 0.5}`)
        this.svgRect.setAttributeNS("", "y", `${Math.round(y0) + 0.5}`)
        this.svgRect.setAttributeNS("", "width", `${Math.round(x1 - x0)}`)
        this.svgRect.setAttributeNS("", "height", `${Math.round(y1 - y0)}`)
    }

    protected stopDrawTextArea(event: EditorPointerEvent) {
        event.editor.decoration.removeChild(this.svgRect)
        event.editor.svg.removeChild(this.defs)
    }

    protected createTextArea(event: EditorPointerEvent) {
        let x0 = this.mouseDownAt.x,
            y0 = this.mouseDownAt.y,
            x1 = event.x,
            y1 = event.y

        if (x1 < x0) [x0, x1] = [x1, x0]
        if (y1 < y0) [y0, y1] = [y1, y0]

        this.shape = new shapes.HTMLShape(new Rectangle(x0, y0, x1 - x0, y1 - y0))
        event.editor.addShape(this.shape)

        Tool.selection.set(this.shape)
        this.updateDecorationOfSelection(event.editor)
    }
}
