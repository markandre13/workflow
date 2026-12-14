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

import { AbstractPath } from "../paths/AbstractPath"
import { Path } from "../paths/Path"
import { Shape } from "../shapes/Shape"
import { EditorPointerEvent } from "../shapeeditor/EditorPointerEvent"
import { EditorKeyboardEvent } from "../shapeeditor/EditorKeyboardEvent"
import { ShapeSelectionModel } from "../shapeeditor/ShapeSelectionModel"
import { ShapeEditor } from "../shapeeditor/ShapeEditor"
import { Rectangle } from "shared/geometry/Rectangle"
import { Matrix } from "shared/geometry/Matrix"
import { parseXML, Tag, TagType, Text } from "client/utils/xml"
import { JSX, replaceChildren } from "toad.jsx/jsx-runtime"
import { nonScalingStroke } from "client/shapeeditor/decoration/util"

/**
 * base class for all tools
 */
export class Tool {
    /**
     * current the programs global selection
     */
    static selection: ShapeSelectionModel // = new ShapeSelectionModel()

    /**
     * relative path to the directory with all the pointer shapes for all tools
     */
    static cursorPath = "img/cursor/"

    debug = false
    insideHandle?: number

    transformation: Matrix
    /**
     * boundary of currently selected shapes, centered around (0, 0)
     */
    boundary: Rectangle
    /**
     * translation and rotation for boundary
     */
    boundaryTransformation: Matrix

    handles: Map<Shape, Array<AbstractPath>>

    activate(editor: ShapeEditor) { }
    deactivate(editor: ShapeEditor) { }

    pointerEvent(event: EditorPointerEvent) {
        switch (event.type) {
            case "down": return this.pointerdown(event)
            case "move": return this.pointermove(event)
            case "up": return this.pointerup(event)
        }
    }
    pointerdown(event: EditorPointerEvent) { }
    pointermove(event: EditorPointerEvent) { }
    pointerup(event: EditorPointerEvent) { }

    keyEvent(event: EditorKeyboardEvent) {
        switch (event.type) {
            case "down": return this.keydown(event)
            case "up": return this.keyup(event)
        }
    }
    keydown(event: EditorKeyboardEvent) { }
    keyup(event: EditorKeyboardEvent) { }
    clipboard(editor: ShapeEditor, event: ClipboardEvent) { }

    constructor() {
        if (Tool.selection === undefined) Tool.selection = new ShapeSelectionModel() // FIXME: initialization via static doesn't work
        this.transformation = new Matrix()
        this.boundary = new Rectangle()
        this.boundaryTransformation = new Matrix()
        this.handles = new Map<Shape, Array<Path>>()
    }

    static setOutlineColors(svg: SVGElement): void {
        if (svg instanceof SVGGElement) {
            // for(let child of svg.childNodes) {
            for (let i = 0; i < svg.childNodes.length; ++i) {
                let child = svg.childNodes[i] as SVGElement
                this.setOutlineColors(child)
            }
        } else {
            svg.setAttributeNS("", "stroke-width", "1")
            svg.setAttributeNS("", "stroke", "#4f80ff")
            svg.setAttributeNS("", "fill", "none")
            nonScalingStroke(svg)
        }
    }

    static setHint(hint: string | JSX.Element) {
        const hintView = document.getElementById("hint")
        if (!hintView) {
            return
        }
        if (typeof hint === "string") {
            const xml = parseXML("Tool.setHint()", hint)
            Tool.transform(xml)
            hintView.innerHTML = xml.toString()
        } else {
            replaceChildren(hintView, hint)
        }
    }

    static clearHint() {
        const hintView = document.getElementById("hint")
        if (!hintView)
            return
        hintView.innerHTML = ``
    }

    static transform(xml: Tag) {
        xml.forAll("pointer", (tag: Tag) => {
            tag.name = "span"
            tag.addAttribute("class", "action")
        })
        xml.forAll("ctrl", (tag: Tag) => {
            tag.name = "kbd"
            tag.type = TagType.Start
            const text = new Text(tag.filename, tag.row, tag.col)
            if (navigator.appVersion.indexOf("Macintosh") !== -1) {
                text.text = " ^ " // aka. ctrl, control
            } else {
                text.text = "ctrl"
            }
            tag.pushBack(text)
        })
        xml.forAll("alt", (tag: Tag) => {
            tag.name = "kbd"
            tag.type = TagType.Start
            const text = new Text(tag.filename, tag.row, tag.col)
            if (navigator.appVersion.indexOf("Macintosh") !== -1) {
                text.text = "⌥" // aka. opt, option
            } else {
                text.text = "alt"
            }
            tag.pushBack(text)
        })
        xml.forAll("meta", (tag: Tag) => {
            tag.name = "kbd"
            tag.type = TagType.Start
            const text = new Text(tag.filename, tag.row, tag.col)
            if (navigator.appVersion.indexOf("Macintosh") !== -1) {
                text.text = "⌘" // aka. cmd, command
            } else {
                text.text = "⊞" // aka. windows, linux key
            }
            tag.pushBack(text)
        })
        xml.forAll("shift", (tag: Tag) => {
            tag.name = "kbd"
            tag.type = TagType.Start
            const text = new Text(tag.filename, tag.row, tag.col)
            text.text = "⇧"
            tag.pushBack(text)
        })
        xml.forAll("enter", (tag: Tag) => {
            tag.name = "kbd"
            tag.type = TagType.Start
            const text = new Text(tag.filename, tag.row, tag.col)
            text.text = "↩"
            tag.pushBack(text)
        })
        xml.forAll("esc", (tag: Tag) => {
            tag.name = "kbd"
            tag.type = TagType.Start
            const text = new Text(tag.filename, tag.row, tag.col)
            text.text = "esc"
            tag.pushBack(text)
        })

        return xml
    }
}
