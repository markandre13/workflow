import { Tool } from "../Tool"
import { Logger } from "toad.js/util/logger/Logger"
import { LogLevel } from "toad.js/util/logger/LogLevel"
import { Operation, ShapeEditor } from "client/shapeeditor/ShapeEditor"
import { PathShape } from "client/shapes/PathShape"
import { AnchorType } from "../edittool/Anchor"
import { EditorPointerEvent } from "client/shapeeditor/EditorPointerEvent"
import { Shape } from "client/shapes/Shape"
import { PointLike } from "shared/geometry/Point"
import { Matrix } from "shared/geometry"
import { IconMouseLeft, IconMouseLeftDrag, IconOption } from "client/view/InputIcons"
import { EditorKeyboardEvent } from "client/shapeeditor/EditorKeyboardEvent"

enum Cursor {
    DEFAULT,
    READY,
    ACTIVE,
    DIRECT,
    // CORNER, // this is a handle cursor
    ADD_ANCHOR, // position dependent
    DEL_ANCHOR, // this is a handle cursor
    CONTINUE, // this is a handle cursor
    CLOSE, // this is a handle cursor
    CUT
}

function setCursor(element: HTMLElement | SVGElement, cursor: Cursor) {
    switch (cursor) {
        case Cursor.DEFAULT:
            element.style.cursor = ""
            break
        case Cursor.READY:
            element.style.cursor = `url(${Tool.cursorPath}pen-ready.svg) 5 1, crosshair`
            break
        case Cursor.ACTIVE:
            element.style.cursor = `url(${Tool.cursorPath}pen-active.svg) 5 1, crosshair`
            break
        case Cursor.DIRECT:
            element.style.cursor = `url(${Tool.cursorPath}edit-cursor.svg) 1 1, crosshair`
            break
        case Cursor.ADD_ANCHOR:
            element.style.cursor = `url(${Tool.cursorPath}pen-add.svg) 5 1, crosshair`
            break
        case Cursor.DEL_ANCHOR:
            element.style.cursor = `url(${Tool.cursorPath}pen-del.svg) 5 1, crosshair`
            break
        case Cursor.CONTINUE:
            element.style.cursor = `url(${Tool.cursorPath}pen-cont.svg) 5 1, crosshair`
            break
        case Cursor.CLOSE:
            element.style.cursor = `url(${Tool.cursorPath}pen-close.svg) 5 1, crosshair`
            break
        case Cursor.CUT:
            element.style.cursor = `url(${Tool.cursorPath}pen-cut.svg) 5 1, crosshair`
            break
    }
}

/**
 * sub tool for pen tool
 *
 * add/delete anchors, cut path into two
 */
export class PenAnchorTool extends Tool {

    /** indicator on outline where to cut / add anchor */
    outlineIntersectionIndicator!: SVGGraphicsElement

    needToSwitchToCreateMode = false
    continueShape?: PathShape
    continueAnchor?: number

    override activate(editor: ShapeEditor): void {
        log.debug("activate")
        this.init(editor)
        this.needToSwitchToCreateMode = false
        this.continueShape = undefined
    }

    override deactivate(editor: ShapeEditor): void {
        editor.outlines.clear()
        editor.decorations.clear()
    }

    private init(editor: ShapeEditor) {
        editor.outlines.clear()
        editor.outlines.createOutlines()

        this.outlineIntersectionIndicator = document.createElementNS("http://www.w3.org/2000/svg", "line")
        this.outlineIntersectionIndicator.style.display = "none"
        editor.outlines.appendChild(this.outlineIntersectionIndicator)

        // create anchors
        // TODO: set cursors and attach additional information to anchors, etc.
        // [ ] x  ready as default
        // [ ] +  add   when over line
        // [ ] |  cont  when over end anchor
        // [ ] -  del   CTRL when over anchor and a line indicating where it would be placed
        // [ ] -- cut   CTRL when over line and a line indicating where it would be cut
        // (not quite sure, the cont and del is an unexpected conflict... i hadn't considered cont yet)
        for (const shape of Tool.selection.selection) {
            if (!(shape instanceof PathShape)) {
                // TODO: should work for all shapes
                continue
            }

            for (let idxType = 0, idxValue = 0; idxType < shape.types.length; ++idxType) {
                if (shape.types[idxType] === AnchorType.CLOSE) {
                    break
                }
                let pos = shape.getAnchorPos(idxType, idxValue)
                if (shape.matrix !== undefined) {
                    pos = shape.matrix.transformPoint(pos)
                }
                const anchor = editor.decorations.anchor(pos, shape, idxType)

                if (idxType === 0 || idxType === shape.types.length - 1) {
                    setCursor(anchor.element, Cursor.CONTINUE)
                } else {
                    setCursor(anchor.element, Cursor.DEL_ANCHOR)
                }

                idxValue += shape.lengthOfSegment(idxType)
            }
        }

        setCursor(editor.svg, Cursor.READY)
        // Tool.setHint(`technical pen: <pointer>down</pointer>: add anchor, <pointer>drag</pointer>: smooth anchor, <alt/>+<pointer>drag</pointer>: sharp anchor`)
        Tool.setHint(<>
            Pen:
            &nbsp;Edit selected path or create new path with
            &nbsp;<IconMouseLeft />&nbsp;click to add line anchor
            &nbsp;<IconMouseLeftDrag />&nbsp;drag to add smooth curve anchor
            &nbsp;<IconOption /><IconMouseLeftDrag />&nbsp;drag only forward curve
            &nbsp;Escape/Enter&nbsp; next path
        </>)
    }

    override pointermove(event: EditorPointerEvent): void {
        this._lastPointerEvent = event
        this.updateCursor()
    }

    private _lastPointerEvent?: EditorPointerEvent

    private updateCursor() {
        if (this._lastPointerEvent === undefined) {
            return
        }
        let cursor = Cursor.READY

        if (this._lastPointerEvent.editor.decorations.insideAnchor) {
            this.outlineIntersectionIndicator.style.display = "none"
            return
        }

        const near = this.nearOutline(this._lastPointerEvent)

        if (near.point) {
            if (this._lastPointerEvent.ctrlKey) {
                cursor = Cursor.CUT
            } else {
                cursor = Cursor.ADD_ANCHOR
            }
            const half = 7 / this._lastPointerEvent.editor.zoom
            const nx = -near.tangent!.y * half, ny = near.tangent!.x * half
            this.outlineIntersectionIndicator.setAttributeNS(null, "x1", `${near.point.x - nx}`)
            this.outlineIntersectionIndicator.setAttributeNS(null, "y1", `${near.point.y - ny}`)
            this.outlineIntersectionIndicator.setAttributeNS(null, "x2", `${near.point.x + nx}`)
            this.outlineIntersectionIndicator.setAttributeNS(null, "y2", `${near.point.y + ny}`)
            Tool.setOutlineColors(this.outlineIntersectionIndicator)
            this.outlineIntersectionIndicator.style.display = ""
        } else {
            this.outlineIntersectionIndicator.style.display = "none"
        }

        setCursor(this._lastPointerEvent.editor.svg, cursor)
    }

    override keyEvent(event: EditorKeyboardEvent): void {
        super.keyEvent(event)
        if (this._lastPointerEvent) {
            this._lastPointerEvent.ctrlKey = event.ctrl
            this.updateCursor()
        }
    }

    override pointerdown(event: EditorPointerEvent): void {
        const anchor = event.editor.decorations.insideAnchor

        // if pointer came down within anchor
        if (anchor) {
            // CONTINUE PATH
            if (!anchor.shape.isClosed()) {
                if (anchor.idx === 0 || anchor.idx === anchor.shape!.types.length - 1) {
                    this.needToSwitchToCreateMode = true
                    this.continueShape = anchor.shape
                    this.continueAnchor = anchor.idx
                    return
                }
            }

            // REMOVE ANCHOR
            anchor.shape.removeAnchor(anchor.idx)
            this.deactivate(event.editor)
            this.activate(event.editor)
            event.editor.model!.signal.emit({
                operation: Operation.UPDATE_SHAPES,
                shapes: [anchor.shape]
            })
            return
        }

        const near = this.nearOutline(event)
        if (near.point && near.shape instanceof PathShape) {
            // FIXME: needs to take care of the transform (here because in case shape is inside groups, which it does not know of in general)
            near.shape.insertAnchorNear(near.point)
            event.editor.outlines.clear()
            this.init(event.editor)
            event.editor.model!.signal.emit({
                operation: Operation.UPDATE_SHAPES,
                shapes: [near.shape]
            })
        }
        if (near.point === undefined) {
            this.needToSwitchToCreateMode = true
        }
    }

    private nearOutline(event: EditorPointerEvent) {
        let closestDistance = Number.MAX_VALUE
        let closestShape: Shape | undefined
        let closestPoint: PointLike | undefined
        let closestTangent: PointLike | undefined

        for (const shape of Tool.selection.selection) {
            if (!(shape instanceof PathShape)) {
                // TODO: should work for all shapes
                continue
            }
            let pt: PointLike = event
            if (shape.matrix !== undefined) {
                const m = new Matrix(shape.matrix)
                m.invert()
                pt = m.transformPoint(event)
            }
            const path = shape.getPath()
            const nearestPoint = path.pointNear(pt)
            if (nearestPoint === undefined)
                continue
            const worldPoint = shape.matrix !== undefined ? shape.matrix.transformPoint(nearestPoint.point) : nearestPoint.point
            const d = Math.hypot(event.x - worldPoint.x, event.y - worldPoint.y)
            if (d < event.editor.decorations.handleSize && d < closestDistance) {
                closestDistance = d
                closestShape = shape
                closestPoint = worldPoint

                const tangent = path.tangentAt(nearestPoint.segment, nearestPoint.u)
                const toWorld = (p: PointLike) => shape.matrix !== undefined ? shape.matrix.transformPoint(p) : p
                const worldTip = toWorld({ x: nearestPoint.point.x + tangent.x, y: nearestPoint.point.y + tangent.y })
                const tx = worldTip.x - worldPoint.x, ty = worldTip.y - worldPoint.y
                const length = Math.hypot(tx, ty)
                closestTangent = length > 0 ? { x: tx / length, y: ty / length } : { x: 1, y: 0 }
            }
        }

        return {
            distance: closestDistance,
            shape: closestShape,
            point: closestPoint,
            tangent: closestTangent
        }
    }
}

const log = Logger.get(PenAnchorTool)