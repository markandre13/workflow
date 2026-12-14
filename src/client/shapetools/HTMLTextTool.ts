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
import { ShapeEditor, Operation } from "../shapeeditor/ShapeEditor";
import { EditorPointerEvent } from "../shapeeditor/EditorPointerEvent";
import { EditorKeyboardEvent } from "../shapeeditor/EditorKeyboardEvent";
import { Tool } from "./Tool"
import { BoxTool } from "./BoxTool"
import { HTMLShape } from "../shapes/HTMLShape";

// the browser copies after the key event, see copyNatively
const COPY_DELAY = 1000

enum State {
    NONE,
    AREA,
    EDIT
}

/**
 * types HTML text (see HTMLShape) into a text area
 */
export class HTMLTextTool extends BoxTool {
    state = State.NONE

    mouseDownAt!: PointLike
    defs!: SVGDefsElement
    svgRect!: SVGRectElement

    shape?: HTMLShape

    /** true while the browser copies the hidden selection, see copyNatively */
    protected copying = false

    editor?: ShapeEditor

    override activate(editor: ShapeEditor) {
        this.state = State.NONE
        this.editor = editor
        editor.inputCatcher.addEventListener("keydown", this.copyKeyDown)
        Tool.setHint(`html type tool: <pointer>drag</pointer> to add text area`)
    }

    override deactivate(editor: ShapeEditor) {
        editor.inputCatcher.removeEventListener("keydown", this.copyKeyDown)
        this.editor = undefined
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
        if (shape instanceof HTMLShape) {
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
     * Cmd+C and Cmd+X are handled on the key event: the selection has to be set before the
     * browser starts its default copy, which happens after the copy event
     */
    protected copyKeyDown = (event: KeyboardEvent) => {
        if (!(event.metaKey || event.ctrlKey) || (event.key !== "c" && event.key !== "x"))
            return
        if (this.state != State.EDIT || !this.shape)
            return
        const copied = this.shape.copySelection()
        if (copied === undefined)
            return
        this.copyNatively(copied.html)
        if (event.key === "x" && this.editor) {
            this.shape.cutSelection()
            this.updated(this.editor)
        }
    }

    /**
     * Safari ignores clipboard data written by a page, but it copies a selection of the page
     * with its own rich text and HTML. So the markup is selected in a hidden element and the
     * browser's default copy takes it from there.
     */
    protected copyNatively(html: string) {
        const holder = document.createElement("div")
        // the browser copies the computed style, so the colors and fonts of the app must not leak into it
        // the browser copies the computed style, so the dark theme of the app must not leak into the copy
        // off-screen rather than transparent: opacity is copied into the colors in Safari
        holder.style.cssText = "position:fixed;left:-10000px;top:0;pointer-events:none;white-space:pre;" +
            "color:#000;background:#fff;font-family:arial,helvetica,sans-serif;font-size:12px"
        holder.innerHTML = html
        // the stylesheet of the app sets <b> to medium weight, and the copy takes the computed style
        holder.querySelectorAll("b").forEach((bold) => bold.style.fontWeight = "bold")
        // Safari's RTF takes the text color of the app's theme unless every element sets it
        holder.querySelectorAll("*").forEach((element) => (element as HTMLElement).style.color = "#000")
        document.body.appendChild(holder)

        const selection = window.getSelection()!
        const previous = selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : undefined
        const range = document.createRange()
        range.selectNodeContents(holder)
        selection.removeAllRanges()
        selection.addRange(range)

        this.copying = true
        // the browser copies after the key event, so the selection is kept until it has done so
        setTimeout(() => {
            this.copying = false
            selection.removeAllRanges()
            if (previous)
                selection.addRange(previous)
            holder.remove()
        }, COPY_DELAY)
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

    protected localPosition(shape: HTMLShape, event: EditorPointerEvent): PointLike {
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
        event.editor.decorations.appendChild(this.svgRect)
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
        event.editor.decorations.removeChild(this.svgRect)
        event.editor.svg.removeChild(this.defs)
    }

    protected createTextArea(event: EditorPointerEvent) {
        let x0 = this.mouseDownAt.x,
            y0 = this.mouseDownAt.y,
            x1 = event.x,
            y1 = event.y

        if (x1 < x0) [x0, x1] = [x1, x0]
        if (y1 < y0) [y0, y1] = [y1, y0]

        this.shape = new HTMLShape(new Rectangle(x0, y0, x1 - x0, y1 - y0))
        event.editor.addShape(this.shape)

        Tool.selection.set(this.shape)
        this.updateDecorationOfSelection(event.editor)
    }
}
