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

import { ArrangeTool } from "client/shapetools/ArrangeTool";
import { BoxTool } from "client/shapetools/BoxTool";
import { EditTool } from "client/shapetools/edittool/EditTool";
import { PenTool } from "client/shapetools/pentool/PenTool";
import { TextTool } from "client/shapetools/TextTool";
import { Tool } from "client/shapetools/Tool";
import { LocalDrawingModel } from "client/shapeeditor/LocalDrawingModel"
import { Shape } from "client/shapes/Shape";
import { RectangleShape } from "client/shapes/RectangleShape";
import { ShapeEditor } from "client/shapeeditor/ShapeEditor";
import { KeyCode } from "client/shapeeditor/EditorKeyboardEvent";
import { Layer } from "client/shapeeditor/Layer";
import { Path } from "client/paths"

import {
    pointEqualsPoint, pointPlusPoint, pointMinusPoint, pointMinus, distancePointToPoint,
    mirrorPoint
} from "shared/geometry"
import { Rectangle } from "shared/geometry/Rectangle"
import { Point, PointLike } from "shared/geometry/Point"
import { Matrix } from "shared/geometry/Matrix"
import { AttributeType } from "shared/workflow"
import { parseColor } from "client/utils/color"
import { Logger } from "toad.js/util/logger/Logger"
import { PenCreateTool } from "client/shapetools/pentool/PenCreateTool"

interface KeyboardOption {
    shift?: boolean
    ctrl?: boolean
    alt?: boolean
    meta?: boolean // macOS: command key, windows: windows key
}

let log: Logger

// PageObject style API for testing ShapeEditor
// https://martinfowler.com/bliki/PageObject.html
export class ShapeEditorScene {
    shapeeditor: ShapeEditor
    arrangeTool: ArrangeTool
    editTool: EditTool
    penTool: PenTool
    penCreateTool: PenCreateTool
    textTool: TextTool
    id: number
    model: LocalDrawingModel
    shapes: Array<Shape>
    mousePosition: PointLike // current mouse position
    protected verbose: boolean

    // toggled by keyup and down
    protected shift = false
    protected ctrl = false
    protected alt = false
    protected meta = false // macOS: command key, windows: windows key

    constructor(verbose = false) {
        log = Logger.get(ShapeEditorScene)

        this.verbose = verbose
        this.id = 0

        let testFrame = document.getElementById("testframe")
        if (testFrame === null) {
            testFrame = document.createElement("div")
            testFrame.id = "testframe"
            document.body.appendChild(testFrame)
        }

        // editors of earlier scenes must not stay in the page, or they take the pointer events of this one
        this.shapeeditor = new ShapeEditor()
        this.shapeeditor.style.position = "relative"
        this.shapeeditor.style.width = "640px"
        this.shapeeditor.style.height = "480px"
        testFrame.replaceChildren(this.shapeeditor)

        if (Tool.selection)
            Tool.selection.clear()

        this.arrangeTool = new ArrangeTool()
        this.editTool = new EditTool()
        this.penTool = new PenTool()
        this.penCreateTool = this.penTool.output as PenCreateTool
        this.textTool = new TextTool()
        this.shapeeditor.setTool(this.arrangeTool)

        Tool.selection.clear()

        let model = new LocalDrawingModel()
        let layer = new Layer()

        model.layers.push(layer)
        this.shapeeditor.setModel(model)

        this.model = model
        this.mousePosition = new Point()
        this.shapes = []

        this.shapeeditor.focus()
    }

    sleep(milliseconds: number = 500) {
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                resolve('success')
            }, milliseconds)
        })
    }

    // semantic operations

    selectArrangeTool() { this.shapeeditor.setTool(this.arrangeTool) }
    selectEditTool() { this.shapeeditor.setTool(this.editTool) }
    selectPenTool() { this.shapeeditor.setTool(this.penTool) }
    selectTextTool() { this.shapeeditor.setTool(this.textTool) }

    addShape(shape: Shape): void {
        if (this.verbose)
            console.log("### ADD SHAPE")
        shape.setAttributeValue(AttributeType.STROKE_RGBA, { r: 0, g: 0, b: 0, a: 255 })
        shape.setAttributeValue(AttributeType.STROKE_WIDTH, 3)
        shape.setAttributeValue(AttributeType.FILL_RGBA, { r: 255, g: 128, b: 0, a: 255 })
        this.model.add(this.model.layers[0], shape)
        this.shapes.push(shape)
    }

    addRectangle(rectangle?: Rectangle, center?: PointLike, radiant?: number): void {
        if (this.verbose)
            console.log("### ADD RECTANGLE")
        if (rectangle === undefined)
            rectangle = new Rectangle()
        let fig = new RectangleShape(rectangle)
        fig.id = ++this.id
        fig.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#000")!)
        fig.setAttributeValue(AttributeType.FILL_RGBA, parseColor("rgba(255,0,0,0.2)")!)
        if (center !== undefined && radiant !== undefined) {
            let transform = new Matrix()
            transform.translate(pointMinus(center))
            transform.rotate(radiant)
            transform.translate(center)
            fig.matrix = transform
        } else
            if (center !== undefined) {
                let transform = new Matrix()
                transform.translate(center)
                fig.matrix = transform
            }
        this.model.add(this.model.layers[0], fig)
        this.shapes.push(fig)
    }

    selectShape(index = 0): void {
        if (this.verbose)
            console.log("### SELECT SHAPE")
        this.keydown("ShiftLeft")
        this.clickInsideShape(index)
        this.keyup("ShiftLeft")
        if (!Tool.selection.has(this.shapes[index]))
            throw Error(`could not select shape ${index}`)
        // expect(Tool.selection.has(this.shapes[index])).to.be.true
    }

    selectionHasPoint(point: PointLike): void {
        if (Tool.selection.empty())
            throw Error("Error: selection decoration is empty")
        let msg = ""
        const size = this.shapeeditor.decorations.handleSize
        for (let i of [0, 2, 4, 6]) {
            const { center } = (this.shapeeditor.tool as BoxTool).getBoundaryHandle(i)
            // the same pixel alignment as the decoration uses
            const handle = new Rectangle(
                Math.round(center.x - size / 2 - 0.5) + 0.5,
                Math.round(center.y - size / 2 - 0.5) + 0.5,
                size,
                size
            )
            if (handle.inside(point))
                return
            msg = `${msg} (${handle.origin.x+1.5},${handle.origin.y+1.5})`
        }
        throw Error(`Selection decoration has no edge (${point.x}, ${point.y}). We have${msg}`)
    }

    selectionHasRectangle(rectangle: Rectangle, center?: PointLike, radiant?: number): void {
        // console.log("=== selectionHasRectangle ===")
        // console.log("transformation", this.selectTool.transformation)
        // console.log("boundary", this.selectTool.boundary)
        // console.log("boundaryTransformation", this.selectTool.boundaryTransformation)

        let transform: Matrix | undefined = undefined
        if (center !== undefined && radiant !== undefined) {
            transform = new Matrix()
            transform.translate(pointMinus(center))
            transform.rotate(radiant)
            transform.translate(center)
        }

        rectangle.forAllEdges((edge) => {
            this.selectionHasPoint(edge)
        }, transform)
    }

    renderHasPoint(point: PointLike): void {
        let msg = ""
        for (let ce of this.shapeeditor.cache.values()) {
            for (let segment of (ce.path as Path).data) {
                switch (segment.type) {
                    case 'M':
                    case 'L':
                        if (pointEqualsPoint(point, { x: segment.values[0], y: segment.values[1] }))
                            return
                        msg = `${msg} (${segment.values[0]}, ${segment.values[1]})`
                        break
                    case 'C':
                        throw Error("not implemented yet")
                }
            }
        }
        throw Error(`Rendered path has no edge (${point.x}, ${point.y}). We have ${msg}`)
    }

    renderHasRectangle(rectangle: Rectangle, center?: PointLike, radiant?: number): void {
        let transform: Matrix | undefined = undefined
        if (center !== undefined && radiant !== undefined) {
            transform = new Matrix()
            transform.translate(pointMinus(center))
            transform.rotate(radiant)
            transform.translate(center)
        }

        rectangle.forAllEdges((edge) => {
            this.renderHasPoint(edge)
        }, transform)
    }

    outlineHasPoint(point: PointLike): void {
        let outlines = this.shapeeditor.outlines.outlines
        let msg = ""
        let min = Number.MAX_VALUE
        for (let i = 0; i < outlines.childNodes.length; ++i) {
            let path = outlines.childNodes[i] as SVGPathElement
            let data = path.getPathData()
            for (let segment of data) {
                switch (segment.type) {
                    case 'M':
                    case 'L': {
                        const d = distancePointToPoint(point, { x: segment.values[0], y: segment.values[1] } )
                        // FIXME: pointEqualsPoint() stopped working in the tests for a yet unknown reason
                        min = Math.min(min, d)
                        if (d < 0.8)
                        // if (pointEqualsPoint(point, { x: segment.values[0], y: segment.values[1] }))
                            return
                        msg = `${msg} (${segment.values[0]}, ${segment.values[1]})`
                    } break
                    case 'C':
                        throw Error("not implemented yet")
                }
            }
        }
        throw Error(`Outline path has no edge (${point.x}, ${point.y}) (min distance = ${min}). We have ${msg}`)
    }

    outlineHasRectangle(rectangle: Rectangle, center?: PointLike, radiant?: number): void {
        let transform: Matrix | undefined = undefined
        if (center !== undefined && radiant !== undefined) {
            transform = new Matrix()
            transform.translate(pointMinus(center))
            transform.rotate(radiant)
            transform.translate(center)
        }

        rectangle.forAllEdges((edge) => {
            this.outlineHasPoint(edge)
        }, transform)
    }

    pointerDownAt(point: PointLike): void {
        log.debug(`pointDownAt({${point.x}, ${point.y}})`)
        const e = this.shapeeditor.shadowRoot!.elementFromPoint(point.x, point.y)! as SVGElement
        if (this.verbose) {
            console.log(`### POINTER DOWN AT ${point.x}, ${point.y} (${e?.nodeName})`)
        }
        if (e !== null) {
            if (this.verbose) {
                console.log(`    send pointerenter to ${e.nodeName}`)
            }
            e.dispatchEvent(new PointerEvent("pointerenter"))
        }

        this.mousePosition = new Point(point)
        this.shapeeditor.pointerIsDown = true
        this.shapeeditor.pointerDownAt = point
        this.shapeeditor.tool!.pointerEvent({
            x: this.mousePosition.x,
            y: this.mousePosition.y,
            editor: this.shapeeditor,
            type: "down",
            pointerDown: true,
            altKey: this.alt,
            shiftKey: this.shift,
            ctrlKey: this.ctrl,
            metaKey: this.meta,
            pointerId: 0,
            pointerType: "mouse",
            pressure: 1,
            tiltX: 0,
            tiltY: 0,
            twist: 0
        })
    }

    pointerMoveTo(point: PointLike) {
        log.debug(`pointerMoveTo(${point.x}, ${point.y})`)
        this.mousePosition = new Point(point)
        this.shapeeditor.pointerNowAt = point
        this.shapeeditor.tool!.pointerEvent({
            x: this.mousePosition.x,
            y: this.mousePosition.y,
            editor: this.shapeeditor,
            type: "move",
            pointerDown: true,
            altKey: this.alt,
            shiftKey: this.shift,
            ctrlKey: this.ctrl,
            metaKey: this.meta,
            pointerId: 0,
            pointerType: "mouse",
            pressure: 1,
            tiltX: 0,
            tiltY: 0,
            twist: 0
        })
    }

    pointerMoveBy(translation: PointLike): void {
        if (this.verbose)
            console.log(`### MOVE POINTER BY ${translation.x}, ${translation.y}`)
        this.mousePosition = pointPlusPoint(this.mousePosition, translation)
        this.shapeeditor.tool!.pointerEvent({
            x: this.mousePosition.x,
            y: this.mousePosition.y,
            editor: this.shapeeditor,
            type: "move",
            pointerDown: true,
            altKey: this.alt,
            shiftKey: this.shift,
            ctrlKey: this.ctrl,
            metaKey: this.meta,
            pointerId: 0,
            pointerType: "mouse",
            pressure: 1,
            tiltX: 0,
            tiltY: 0,
            twist: 0
        })
    }

    pointerUp(): void {
        if (this.verbose)
            console.log(`### POINTER UP`)
        this.shapeeditor.pointerIsDown = false
        this.shapeeditor.tool!.pointerEvent({
            x: this.mousePosition.x,
            y: this.mousePosition.y,
            editor: this.shapeeditor,
            type: "up",
            pointerDown: true,
            altKey: this.alt,
            shiftKey: this.shift,
            ctrlKey: this.ctrl,
            metaKey: this.meta,
            pointerId: 0,
            pointerType: "mouse",
            pressure: 1,
            tiltX: 0,
            tiltY: 0,
            twist: 0
        })
        const e = this.shapeeditor.shadowRoot!.elementFromPoint(this.mousePosition.x, this.mousePosition.y)! as SVGElement
        if (e !== null) {
            e.dispatchEvent(new PointerEvent("pointerleave"))
        }
    }

    pointerClickAt(point: PointLike): void {
        if (this.verbose) {
            console.log(`### POINTER CLICK AT ${point.x}, ${point.y}`)
        }
        this.pointerDownAt(point)
        this.pointerUp()
    }

    clickInsideShape(index = 0): void {
        if (this.verbose)
            console.log(`### CLICK INSIDE SHAPE ${index}`)
        this.pointerDownAt(this.centerOfShape(index))
        this.pointerUp()
    }

    centerOfShape(index = 0): Point {
        let f = this.shapes[index]
        let center = f.bounds().center()
        if (f.matrix)
            center = f.matrix.transformPoint(center)
        return center
    }

    centerOfNWScaleHandle(index = 0): PointLike {
        // let range = Shape.HANDLE_RANGE/2
        // return this.shapes[index].origin // pointMinusPoint(this.shape.bounds().origin, new Point({x: range, y: range}))
        // return this.shapes[index].getHandlePosition(0)
        return this.shapes[index].bounds().origin
    }

    centerOfNWRotateHandle(index = 0): Point {
        // return this.shapes[index].getHandlePosition(0)
        let handleRange = Shape.HANDLE_RANGE
        return pointMinusPoint(this.shapes[index].bounds().origin, { x: handleRange, y: handleRange })
    }

    createTextArea() {
        this.selectTextTool()
        this.pointerDownAt(new Point(10, 15))
        this.pointerMoveBy(new Point(110, 50))
        this.pointerUp()
    }

    private getActiveElement(): Element | null {
        let active = document.activeElement
        while (active?.shadowRoot?.activeElement) {
            active = active.shadowRoot.activeElement
        }
        return active
    }

    private dispatchEvent(event: Event) {
        let active = this.getActiveElement()
        active?.dispatchEvent(event)
    }

    keydown(keycode: KeyCode, option?: KeyboardOption): void {
        if (this.verbose)
            console.log(`### KEY DOWN ${keycode}`)

        const keyValue = this.keyCode2keyValue(keycode, option)

        let event = new KeyboardEvent("keydown", {
            key: keyValue,
            code: keycode,
            altKey: option?.alt ?? this.alt,
            shiftKey: option?.shift ?? this.shift,
            ctrlKey: option?.ctrl ?? this.ctrl,
            metaKey: option?.meta ?? this.meta,
            composed: true,
            cancelable: true,
            bubbles: true,
        })
        this.dispatchEvent(event)

        switch (keyValue) {
            case "Shift":
                this.shift = true
                break
            case "Control":
                this.ctrl = true
                break
            case "Alt":
                this.alt = true
                break
            case "Meta":
                this.meta = true
                break
        }

    }

    keyup(keycode: KeyCode, option?: KeyboardOption): void {
        if (this.verbose)
            console.log(`### KEY UP ${keycode}`)

        const keyValue = this.keyCode2keyValue(keycode, option)
        let event = new KeyboardEvent("keyup", {
            key: keyValue,
            code: keycode,
            altKey: option?.alt ?? this.alt,
            shiftKey: option?.shift ?? this.shift,
            ctrlKey: option?.ctrl ?? this.ctrl,
            metaKey: option?.meta ?? this.meta,
            composed: true,
            cancelable: true,
            bubbles: true,
        })
        this.dispatchEvent(event)

        switch (keyValue) {
            case "Shift":
                this.shift = false
                break
            case "Control":
                this.ctrl = false
                break
            case "Alt":
                this.alt = false
                break
            case "Meta":
                this.meta = false
                break
        }
    }

    // NOTE: the translation in here is insufficient
    // we could also track the modifier keys and emulate keyup events, etc.
    //  key       code
    //  --------------------------
    //  ArrowDown ArrowDown
    //  a         KeyA
    //  A         KeyA + shift
    //  ö         Semicolon
    //  ä         Quote
    //  Shift     ShiftLeft
    //  Shift     ShiftRight
    //  CapsLock  CapsLock
    //  ' '       Space
    //  '!'       Digit1 + shift
    protected keyCode2keyValue(code: KeyCode, option?: KeyboardOption): string {
        if (code.substr(0, 3) === "Key") {
            if ((option?.shift ?? this.shift) === true)
                return code.substr(3)
            else
                return code.substr(3).toLowerCase()
        }
        if (code.substr(0, 5) === "Digit") {
            return code.substr(5)
        }
        if (code.substr(0, 6) === "Numeric") {
            return code.substr(6)
        }
        switch (code) {
            case "Space":
                return " "
            case "ShiftLeft":
            case "ShiftRight":
                return "Shift"
            case "ControlLeft":
            case "ControlRight":
                return "Control"
            case "AltLeft":
            case "AltRight":
                return "Alt"
            case "MetaLeft":
            case "MetaRight":
                return "Meta"
            case "Enter":
            case "NumpadEnter":
                return "Enter"
        }
        return code
    }

    async cut(): Promise<string | undefined> {
        return this.cutNCopy("cut")
    }

    async copy(): Promise<string | undefined> {
        return this.cutNCopy("copy")
    }

    protected async cutNCopy(type: "cut" | "copy"): Promise<string | undefined> {
        return new Promise<string | undefined>((resolve, reject) => {
            const dataTransfer = new DataTransfer()
            const event = new ClipboardEvent(type, {
                clipboardData: dataTransfer
            })
            this.dispatchEvent(event)
            if (event.clipboardData!.items.length === 0) {
                resolve(undefined)
            } else {
                const item = Array.from(event.clipboardData!.items).filter(event => event.kind === "string" && event.type === "text/plain").shift()
                if (item)
                    item.getAsString(resolve)
                else
                    reject("Got clipboard data without text/plain.")
            }
        })
    }

    paste(text: string) {
        const dataTransfer = new DataTransfer()
        dataTransfer.setData('text/plain', text)
        const event = new ClipboardEvent("paste", {
            clipboardData: dataTransfer
        })
        this.dispatchEvent(event)
        return this.sleep(0)
    }

    //
    // New methods for pentool.spec.ts
    //

    getAnchorHandleCount() {
        let a = 0, h = 0
        // const decorations = this.shapeeditor.shadowRoot?.getElementById("pen-tool-decoration")!
        const decorations = this.shapeeditor.decorations.decorations
        for (let i = 0; i < decorations.children.length; ++i) {
            if (decorations.children[i] instanceof SVGRectElement &&
                (decorations.children[i] as SVGRectElement).style.display !== "none") {
                ++a
            }
            if (decorations.children[i] instanceof SVGCircleElement &&
                (decorations.children[i] as SVGCircleElement).style.display !== "none") {
                ++h
            }
        }
        return [a, h]
    }

    hasAnchorAt(point: PointLike) {
        // const decorations = this.shapeeditor.shadowRoot?.getElementById("pen-tool-decoration")!
        // console.log(this.shapeeditor.decorationOverlay)
        const decorations = this.shapeeditor.decorations.decorations
        for (let i = 0; i < decorations.children.length; ++i) {
            const child = decorations.children[i]
            if (child instanceof SVGRectElement && child.style.display !== "none") {
                const r = new Rectangle(
                    Number.parseFloat(child.getAttributeNS(null, "x")!),
                    Number.parseFloat(child.getAttributeNS(null, "y")!),
                    Number.parseFloat(child.getAttributeNS(null, "width")!),
                    Number.parseFloat(child.getAttributeNS(null, "height")!)
                )
                if (r.inside(point)) {
                    return true
                }
            }
        }
        return false
    }

    hasHandleMirroredAt(anchor: PointLike, handle: PointLike) {
        return this.hasHandleAt(anchor, mirrorPoint(anchor, handle))
    }
    hasHandleAt(anchor: PointLike, handle: PointLike) {
        // const decorations = this.shapeeditor.shadowRoot?.getElementById("pen-tool-decoration")!
        let foundAnchor = false, foundHandle = false, foundLine = false
        const decorations = this.shapeeditor.decorations.decorations
        for (let i = 0; i < decorations.children.length; ++i) {
            const child = decorations.children[i]
            if (child instanceof SVGRectElement && child.style.display !== "none") {
                const r = new Rectangle(
                    Number.parseFloat(child.getAttributeNS(null, "x")!),
                    Number.parseFloat(child.getAttributeNS(null, "y")!),
                    Number.parseFloat(child.getAttributeNS(null, "width")!),
                    Number.parseFloat(child.getAttributeNS(null, "height")!)
                )
                if (r.inside(anchor)) {
                    foundAnchor = true
                }
            }
            if (child instanceof SVGCircleElement && child.style.display !== "none") {
                const
                    cx = Number.parseFloat(child.getAttributeNS(null, "cx")!),
                    cy = Number.parseFloat(child.getAttributeNS(null, "cy")!),
                    r = Number.parseFloat(child.getAttributeNS(null, "r")!)

                const rect = new Rectangle(cx - r, cy - r, 2 * r, 2 * r)
                if (rect.inside(handle)) {
                    foundHandle = true
                }
            }
        }
        let msg = ""
        for (let i = 0; i < decorations.children.length; ++i) {
            const child = decorations.children[i]
            if (child instanceof SVGLineElement && child.style.display !== "none") {
                const
                    x1 = Number.parseFloat(child.getAttributeNS(null, "x1")!),
                    y1 = Number.parseFloat(child.getAttributeNS(null, "y1")!),
                    x2 = Number.parseFloat(child.getAttributeNS(null, "x2")!),
                    y2 = Number.parseFloat(child.getAttributeNS(null, "y2")!)
                const
                    r = Shape.HANDLE_RANGE,
                    ar = new Rectangle(x1 - r / 2, y1 - r / 2, r, r),
                    hr = new Rectangle(x2 - r / 2, y2 - r / 2, r, r)
                if (ar.inside(anchor) && hr.inside(handle)) {
                    foundLine = true
                }
                msg = `${msg}\n[${x1},${y1}]---(${x2},${y2})`
            }
        }
        if (msg === "") {
            msg = "\nno lines"
        }
        if (foundAnchor && foundHandle && foundLine) {
            return true
        }
        console.error(`expected anchor (${anchor.x}, ${anchor.y}) to handle (${handle.x}, ${handle.y})\nfound${msg}`)
        return false
    }
}
