import { LineItem } from "client/shapeeditor/decoration/LineItem"
import { HandleItem } from "client/shapeeditor/decoration/HandleItem"
import { AnchorItem } from "client/shapeeditor/decoration/AnchorItem"
import { PathShape } from "client/shapes/PathShape"
import { applyColorAttribute, modelColor } from "client/utils/color"
import { IconMouseLeft, IconMouseLeftDrag, IconOption } from "client/view/InputIcons"
import { distancePointToPoint, mirrorPointRotated, pointMinusPoint, pointMultiplyNumber, pointPlusPoint } from "shared/geometry"
import { PointLike } from "shared/geometry/Point"
import { Rectangle } from "shared/geometry/Rectangle"
import { AttributeType, shape, StrokeEndType } from "shared/workflow"
import { Operation, ShapeEditor } from "client/shapeeditor/ShapeEditor"

import { Tool } from "../Tool"
import { EditorKeyboardEvent } from "client/shapeeditor/EditorKeyboardEvent"
import { EditorPointerEvent } from "client/shapeeditor/EditorPointerEvent"
import { Shape } from "client/shapes/Shape"
import { Logger } from "toad.js/util/logger/Logger"
import { AnchorType } from "../edittool/Anchor"

enum Cursor {
    DEFAULT,
    READY,
    ACTIVE,
    DIRECT
    // CORNER, // this is a handle cursor
    // ADD_ANCHOR, // position dependent
    // DELETE_ANCHOR, // this is a handle cursor
    // CONTINUE, // this is a handle cursor
    // CLOSE // this is a handle cursor
}
export enum State {
    READY,

    DOWN_ADD_FIRST_ANCHOR,
    DOWN_DRAG_FIRST_ANCHOR,

    ACTIVE,
    DOWN_ADD_ANCHOR,
    DOWN_DRAG_ANCHOR_S,
    DOWN_DRAG_ANCHOR_EA,
    DOWN_DRAG_EDGE,
    DOWN_DRAG_LINE,

    DOWN_CLOSE_EDGE,
    DRAG_CLOSE_EDGE,

    DOWN_CLOSE_CURVE,
    DRAG_CLOSE_CURVE,

    DOWN_EDIT_ANCHOR_S,
    DRAG_EDIT_ANCHOR_S,

    DOWN_EDIT_ANCHOR_SAA,
    DRAG_EDIT_ANCHOR_SAA,

    DOWN_CONTINUE,
    DRAG_CONTINUE
}

enum Handle {
    PREVIOUS_FORWARD,
    CURRENT_BACKWARD,
    CURRENT_FORWARD,
    NEXT_BACKWARD
}

function mirrorPoint(center: PointLike, point: PointLike) {
    return pointMinusPoint(center, pointMinusPoint(point, center))
}

/**
 * create a new path with the pen tool
 */
export class PenCreateTool extends Tool {
    editor!: ShapeEditor
    _state = State.READY;

    set state(state: State) {
        if (this._state === state) {
            return
        }
        log.debug(`${State[this._state]} --> ${State[state]}`)
        this._state = state
    }
    get state() { return this._state }

    svg?: SVGElement
    /** the outline during editing */
    _outline?: PathShape // 
    /** the shape we create, updated per finished segment */
    _shape?: PathShape

    altReleasedAt?: PointLike // pointer position when the alt key was released in DOWN_DRAG_EDGE
    /** length of the backward handle of an anchor being edited by dragging */
    editedBackwardLength?: number

    anchors: AnchorItem[] = [];
    _handles = new Array<HandleItem>(4);
    lines = new Array<LineItem>(4);

    constructor() {
        super()
    }

    override activate(editor: ShapeEditor) {
        log.debug("activate")
        this.editor = editor // FIXME: why not make this a property of Tool and set in in ShapeEditor before calling activate and unset after calling deactive?
        // if (![...Tool.selection.selection].every(shape => shape instanceof PathShape)) {
        //     console.log("PEN CREATE TOOL CLEAR SELECTION")
        Tool.selection.clear()
        // }
        // NOTE: 
        // * at the moment PenTool is just able to create paths
        // * PathEditor can edit paths
        // * on top of that, editing with PenTool would require having outlines and anchors for multiple
        //   paths
        // * there is a key we still need to implement to edit handles during creation, which means we
        //   kind of need to combine PenTool and PathEditor anyway
        // => maybe we can keep what we have and have an aggregate managing an creator, an editor
        //    actually two kinds of editors? the one to move anchors an handles and one to add/remove handles,
        //    cut... ugh...
        // if (!Tool.selection.empty()) {
        //     this.updateOutlineOfSelection(editor)
        //     // PathEditor.createAnchors()
        // }
        this.setCursor(editor, Cursor.READY)
        // Tool.setHint(`technical pen: <pointer>down</pointer>: add anchor, <pointer>drag</pointer>: smooth anchor, <alt/>+<pointer>drag</pointer>: sharp anchor`)
        Tool.setHint(<>
            Pen:
            &nbsp;<IconMouseLeft />&nbsp;click to add line anchor
            &nbsp;<IconMouseLeftDrag />&nbsp;drag to add smooth curve anchor
            &nbsp;<IconOption /><IconMouseLeftDrag />&nbsp;drag only forward curve
            &nbsp;Escape/Enter&nbsp; next path
        </>)
    }

    override deactivate(editor: ShapeEditor) {
        log.debug("deactivate")
        this.clear(editor)
        this.setCursor(editor, Cursor.DEFAULT)
        editor.removeOutlines()
        editor.removeDecoration()
    }

    override keydown(event: EditorKeyboardEvent): void {
        switch (this.state) {
            case State.DOWN_DRAG_ANCHOR_S:
                switch (event.value) {
                    case "Alt":
                        this.state = State.DOWN_DRAG_EDGE
                        break
                    case "Control":
                        // this.state = State.DOWN_DRAG_LINE
                        break
                } break
        }
    }

    override keyup(event: EditorKeyboardEvent): void {
        switch (this.state) {
            case State.DOWN_DRAG_EDGE:
                switch (event.value) {
                    case "Alt":
                        this.altReleasedAt = event.editor.pointerNowAt!
                        break
                    case "Control":
                        // this.state = State.DOWN_DRAG_LINE
                        break
                } break
        }
    }

    override pointerEvent(event: EditorPointerEvent) {
        // if (!this.wasMove || event.type !== "mousemove") {
        //     console.log(`PenTool.mouseEvent(): state=${State[this.state]}, type=${event.type}`)
        // }
        // console.log(this.shape?.toInternalString())
        switch (this.state) {
            case State.READY:
                switch (event.type) {
                    case "down":
                        this.prepareEditor(event)
                        this.setCursor(event.editor, Cursor.DIRECT)
                        this.state = State.DOWN_ADD_FIRST_ANCHOR
                        this.addAnchor(event)
                        this._outline!.appendEdge(event)
                        this.updateOutline()
                        this._shape!.appendEdge(event)
                        break
                } break
            case State.DOWN_ADD_FIRST_ANCHOR:
                switch (event.type) {
                    case "move": {
                        if (distancePointToPoint(event.editor.pointerDownAt!, event) > Shape.DRAG_START_DISTANCE) {
                            this.state = State.DOWN_DRAG_FIRST_ANCHOR
                            const anchor = event.editor.pointerDownAt!
                            const forwardHandle = event
                            const backwardHandle = mirrorPoint(anchor, forwardHandle)
                            this.updateHandle(Handle.CURRENT_FORWARD, anchor, forwardHandle)
                            this.updateHandle(Handle.CURRENT_BACKWARD, anchor, backwardHandle)
                        }
                    } break
                    case "up": {
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        this.state = State.ACTIVE
                    } break
                } break
            case State.DOWN_DRAG_FIRST_ANCHOR:
                switch (event.type) {
                    case "move": {
                        const anchor = event.editor.pointerDownAt!
                        const forwardHandle = event
                        const backwardHandle = mirrorPoint(anchor, forwardHandle)
                        this.updateHandle(Handle.CURRENT_FORWARD, anchor, forwardHandle)
                        this.updateHandle(Handle.CURRENT_BACKWARD, anchor, backwardHandle)
                    } break
                    case "up": {
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        this.state = State.ACTIVE
                        const forwardHandle = event
                        this._outline!.changeEdgeToEdgeAngle(forwardHandle)
                        this._shape!.changeEdgeToEdgeAngle(forwardHandle)
                    } break
                } break
            case State.ACTIVE:
                switch (event.type) {
                    case "down":
                        if (this.isFirstAnchor(event)) {
                            this.setCursor(event.editor, Cursor.DIRECT)
                            if (this.anchors.length === 1) {
                                this.updateHandle(Handle.CURRENT_FORWARD)
                                this.updateHandle(Handle.CURRENT_BACKWARD)
                            }
                            switch (this._outline!.types[0]) {
                                case shape.AnchorType.ANCHOR_EDGE:
                                    this.state = State.DOWN_CLOSE_EDGE
                                    // FIXME: add a dummy point into the test to be able to check the handles
                                    break
                                case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                                    this.state = State.DOWN_CLOSE_CURVE
                                    const anchor = { x: this._outline!.values[0], y: this._outline!.values[1] }
                                    const forwardHandle = { x: this._outline!.values[2], y: this._outline!.values[3] }
                                    this.updateHandle(Handle.PREVIOUS_FORWARD, anchor, forwardHandle)
                                    this.updateHandle(Handle.NEXT_BACKWARD)
                                    break
                                case shape.AnchorType.ANCHOR_SYMMETRIC:
                                case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
                                case shape.AnchorType.ANCHOR_ANGLE_ANGLE: {
                                    this.state = State.DOWN_CLOSE_CURVE
                                    const { anchor, forwardHandle } = this.firstAnchorAndForward(this._outline!)
                                    this._outline!.changeFirstToEdgeAngle()
                                    this.updateHandle(Handle.PREVIOUS_FORWARD, anchor, forwardHandle)
                                    this.updateHandle(Handle.NEXT_BACKWARD)
                                } break
                                case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                                    this.state = State.DOWN_CLOSE_EDGE
                                    this._outline!.changeFirstAngleEdgeToEdge()
                                    break
                                default:
                                    throw Error(`PenTool: mousedown at state ACTIVE unexpected 1st anchor of type ${shape.AnchorType[this._outline!.types[0]]}`)
                            }
                            this._outline!.appendClose()
                            this.updateOutline()
                        } else {
                            this.setCursor(event.editor, Cursor.DIRECT)
                            this.state = State.DOWN_ADD_ANCHOR
                            this.addAnchor(event)
                            this._outline!.appendEdge(event)
                            this.updateOutline()
                            this._shape!.appendEdge(event)
                            this.switchHandle(Handle.CURRENT_FORWARD, Handle.PREVIOUS_FORWARD)
                            this.updateHandle(Handle.CURRENT_BACKWARD)
                        }
                }break
            case State.DOWN_ADD_ANCHOR:
                switch (event.type) {
                    case "move": {
                        if (distancePointToPoint(event.editor.pointerDownAt!, event) > Shape.DRAG_START_DISTANCE) {
                            if (event.altKey) {
                                this.state = State.DOWN_DRAG_ANCHOR_EA
                                const anchor = event.editor.pointerDownAt!
                                const forwardHandle = event
                                this._outline!.changeEdgeToEdgeAngle(forwardHandle)
                                this.updateOutline()
                                this.updateHandle(Handle.CURRENT_FORWARD, anchor, forwardHandle)
                            } else {
                                this.state = State.DOWN_DRAG_ANCHOR_S
                                const anchor = event.editor.pointerDownAt!
                                const forwardHandle = event
                                const backwardHandle = mirrorPoint(anchor, forwardHandle)
                                this._outline!.changeEdgeToSymmetric(backwardHandle)
                                this.updateOutline()
                                this.updateHandle(Handle.CURRENT_FORWARD, anchor, forwardHandle)
                                this.updateHandle(Handle.CURRENT_BACKWARD, anchor, backwardHandle)
                            }
                        }
                    } break
                    case "up": {
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        this.state = State.ACTIVE
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                    } break
                }break
            case State.DOWN_DRAG_ANCHOR_S:
                switch (event.type) {
                    case "move": {
                        const anchor = event.editor.pointerDownAt!
                        const forwardHandle = event
                        const backwardHandle = mirrorPoint(anchor, forwardHandle)
                        this._outline!.updateSymmetric(backwardHandle)
                        this.updateOutline()
                        this.updateHandle(Handle.CURRENT_FORWARD, anchor, forwardHandle)
                        this.updateHandle(Handle.CURRENT_BACKWARD, anchor, backwardHandle)
                    } break
                    case "up": {
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        this.state = State.ACTIVE
                        const anchor = event.editor.pointerDownAt!
                        const forwardHandle = event
                        const backwardHandle = mirrorPoint(anchor, forwardHandle)
                        this._outline!.updateSymmetric(backwardHandle)
                        this.updateOutline()
                        this._shape!.changeEdgeToSymmetric(backwardHandle)
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                    } break
                } break
            case State.DOWN_EDIT_ANCHOR_SAA:
                switch (event.type) {
                    case "move":
                        if (distancePointToPoint(event.editor.pointerDownAt!, event) > Shape.DRAG_START_DISTANCE) {
                            this.state = State.DRAG_EDIT_ANCHOR_SAA
                            const n = this._outline!.values.length
                            const backward = { x: this._outline!.values[n - 6], y: this._outline!.values[n - 5] }
                            this.editedBackwardLength = distancePointToPoint(event.editor.pointerDownAt!, backward)
                            this.updateEditedAnchor(event)
                        }
                        break
                    case "up":
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        this.state = State.ACTIVE
                        break
                } break
            case State.DRAG_EDIT_ANCHOR_SAA:
                switch (event.type) {
                    case "move":
                        this.updateEditedAnchor(event)
                        break
                    case "up":
                        this.setCursor(event.editor, Cursor.DIRECT)
                        this.state = State.DOWN_EDIT_ANCHOR_SAA
                        this.updateEditedAnchor(event)
                        this._shape!.updateSmoothAngleAngle(this.parallelBackwardHandle(event), event)
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                        break
                } break
            case State.DOWN_EDIT_ANCHOR_S:
                switch (event.type) {
                    case "move":
                        if (distancePointToPoint(event.editor.pointerDownAt!, event) > Shape.DRAG_START_DISTANCE) {
                            this.state = State.DRAG_EDIT_ANCHOR_S
                            const n = this._outline!.values.length
                            const backward = { x: this._outline!.values[n - 4], y: this._outline!.values[n - 3] }
                            this.editedBackwardLength = distancePointToPoint(event.editor.pointerDownAt!, backward)
                            this._outline!.changeSymmetricToSmoothAngleAngle(event)
                            this.updateEditedAnchor(event)
                        }
                        break
                    case "up":
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        this.state = State.ACTIVE
                        if (this._outline!.types[this._outline!.types.length - 1] === shape.AnchorType.ANCHOR_SYMMETRIC) {
                            this._outline!.changeSymmetricToAngleEdge()
                            this._shape!.changeSymmetricToAngleEdge()
                        }
                        this.updateOutline()
                        this.updateHandle(Handle.CURRENT_FORWARD)
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                        break
                } break
            case State.DRAG_EDIT_ANCHOR_S:
                switch (event.type) {
                    case "move":
                        this.updateEditedAnchor(event)
                        break
                    case "up":
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        this.state = State.ACTIVE
                        this.updateEditedAnchor(event)
                        this._shape!.updateSymmetric(this.parallelBackwardHandle(event))
                        this._shape!.changeSymmetricToSmoothAngleAngle(event)
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                        break
                } break
            case State.DOWN_DRAG_ANCHOR_EA:
                switch (event.type) {
                    case "move": {
                        const anchor = event.editor.pointerDownAt!
                        const forwardHandle = event
                        this._outline!.updateEdgeAngle(forwardHandle)
                        this.updateOutline()
                        this.updateHandle(Handle.CURRENT_FORWARD, anchor, forwardHandle)
                    } break
                    case "up": {
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        this.state = State.ACTIVE

                        const forwardHandle = event

                        this._outline!.updateEdgeAngle(forwardHandle)
                        this.updateOutline()
                        this._shape!.changeEdgeToEdgeAngle(forwardHandle)

                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                    } break
                } break
            case State.DOWN_DRAG_EDGE:
                switch (event.type) {
                    case "move": {
                        const anchor = event.editor.pointerDownAt!
                        const forwardHandle = event
                        if (this.altReleasedAt && distancePointToPoint(this.altReleasedAt!, event) > Shape.DRAG_START_DISTANCE) {
                            this.altReleasedAt = undefined
                            this.state = State.DOWN_DRAG_ANCHOR_S
                            const backwardHandle = mirrorPoint(anchor, forwardHandle)
                            this._outline!.updateSymmetric(backwardHandle)
                            this.updateOutline()
                            this.updateHandle(Handle.CURRENT_FORWARD, anchor, forwardHandle)
                            this.updateHandle(Handle.CURRENT_BACKWARD, anchor, backwardHandle)
                        } else {
                            this.updateHandle(Handle.CURRENT_FORWARD, anchor, forwardHandle)
                        }
                    } break
                    case "up": {
                        this.state = State.ACTIVE
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        const backwardHandle = this.getHandlePos(Handle.CURRENT_BACKWARD)
                        const forwardHandle = event
                        this._outline!.changeSymmetricToSmoothAngleAngle(forwardHandle)
                        this._shape!.changeEdgeToSmoothAngleAngle(backwardHandle, forwardHandle)
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                    } break
                }break
            case State.DOWN_CLOSE_EDGE:
                switch (event.type) {
                    case "move":
                        if (distancePointToPoint(event.editor.pointerDownAt!, event) > Shape.DRAG_START_DISTANCE) {
                            this.state = State.DRAG_CLOSE_EDGE
                            const anchor = event.editor.pointerDownAt!
                            const forwardHandle = event
                            const backwardHandle = mirrorPoint(anchor, forwardHandle)
                            this.updateHandle(Handle.NEXT_BACKWARD, anchor, backwardHandle)
                            this._outline!.changeEdgeToAngleEdge(0, backwardHandle)
                            this.updateOutline()
                        }
                        break
                    case "up":
                        this.state = State.READY
                        this.setCursor(event.editor, Cursor.READY)
                        this.dropFirstBackwardHandle(this._shape!)
                        this._shape!.appendClose()
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                        break
                } break
            case State.DRAG_CLOSE_EDGE:
                switch (event.type) {
                    case "move": {
                        const anchor = event.editor.pointerDownAt!
                        const forwardHandle = event
                        const backwardHandle = mirrorPoint(anchor, forwardHandle)
                        this.updateHandle(Handle.NEXT_BACKWARD, anchor, backwardHandle)
                        this._outline!.updateAngleEdge(0, backwardHandle)
                        this.updateOutline()
                    } break
                    case "up": {
                        this.setCursor(event.editor, Cursor.READY)
                        this.state = State.READY
                        const anchor = event.editor.pointerDownAt!
                        const forwardHandle = event
                        const backwardHandle = mirrorPoint(anchor, forwardHandle)
                        this.updateHandle(Handle.NEXT_BACKWARD, anchor, backwardHandle)
                        this._outline!.updateAngleEdge(0, backwardHandle)
                        this.updateOutline()
                        this.dropFirstBackwardHandle(this._shape!)
                        this._shape!.appendClose()
                        this._shape!.changeEdgeToAngleEdge(0, backwardHandle)
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                    } break
                } break
            case State.DOWN_CLOSE_CURVE:
                switch (event.type) {
                    case "move":
                        if (distancePointToPoint(event.editor.pointerDownAt!, event) > Shape.DRAG_START_DISTANCE) {
                            this.state = State.DRAG_CLOSE_CURVE
                            if (this._outline!.types[0] === shape.AnchorType.ANCHOR_SYMMETRIC) {
                                this.updateCloseCurveSymmetric(event)
                                break
                            }
                            const virtualforwardHandle = event
                            const { anchor, forwardHandle: forward } = this.firstAnchorAndForward(this._shape!)
                            let forwardHandle = forward
                            const backwardHandle = mirrorPoint(anchor, virtualforwardHandle)
                            const d0 = distancePointToPoint(anchor, backwardHandle)
                            const d1 = distancePointToPoint(anchor, forwardHandle)
                            const d = pointMultiplyNumber(pointMinusPoint(virtualforwardHandle, anchor), d1 / d0)
                            forwardHandle = pointPlusPoint(anchor, d)
                            this.updateHandle(Handle.PREVIOUS_FORWARD, anchor, forwardHandle)
                            this.updateHandle(Handle.NEXT_BACKWARD, anchor, backwardHandle)
                            this._outline!.changeEdgeAngleToSmooth(0,
                                backwardHandle,
                                forwardHandle
                            )
                            this.updateOutline()
                        }
                        break
                    case "up":
                        this.state = State.READY
                        this.setCursor(event.editor, Cursor.READY)
                        this.dropFirstBackwardHandle(this._shape!)
                        this._shape!.appendClose()
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                        break
                } break
            case State.DRAG_CLOSE_CURVE:
                switch (event.type) {
                    case "move": {
                        if (this._outline!.types[0] === shape.AnchorType.ANCHOR_SYMMETRIC) {
                            this.updateCloseCurveSymmetric(event)
                            break
                        }
                        const virtualforwardHandle = event
                        const { anchor, forwardHandle: forward } = this.firstAnchorAndForward(this._shape!)
                        let forwardHandle = forward
                        const backwardHandle = mirrorPoint(anchor, virtualforwardHandle)
                        const d0 = distancePointToPoint(anchor, backwardHandle)
                        const d1 = distancePointToPoint(anchor, forwardHandle)
                        const d = pointMultiplyNumber(pointMinusPoint(virtualforwardHandle, anchor), d1 / d0)
                        forwardHandle = pointPlusPoint(anchor, d)
                        this.updateHandle(Handle.PREVIOUS_FORWARD, anchor, forwardHandle)
                        this.updateHandle(Handle.NEXT_BACKWARD, anchor, backwardHandle)
                        this._outline!.updateSmooth(0,
                            backwardHandle,
                            forwardHandle
                        )
                        this.updateOutline()
                    } break
                    case "up": {
                        this.setCursor(event.editor, Cursor.READY)
                        this.state = State.READY
                        if (this._outline!.types[0] === shape.AnchorType.ANCHOR_SYMMETRIC) {
                            this.updateCloseCurveSymmetric(event)
                            this._shape!.updateFirstSymmetric(mirrorPoint({ x: this._shape!.values[2], y: this._shape!.values[3] }, event))
                            this._shape!.appendClose()
                            event.editor.model!.signal.emit({
                                operation: Operation.UPDATE_SHAPES,
                                shapes: [this._shape!]
                            })
                            break
                        }
                        const virtualforwardHandle = event
                        const { anchor, forwardHandle: forward } = this.firstAnchorAndForward(this._shape!)
                        let forwardHandle = forward
                        const backwardHandle = mirrorPoint(anchor, virtualforwardHandle)
                        const d0 = distancePointToPoint(anchor, backwardHandle)
                        const d1 = distancePointToPoint(anchor, forwardHandle)
                        const d = pointMultiplyNumber(pointMinusPoint(virtualforwardHandle, anchor), d1 / d0)
                        forwardHandle = pointPlusPoint(anchor, d)
                        this.updateHandle(Handle.PREVIOUS_FORWARD, anchor, forwardHandle)
                        this.updateHandle(Handle.NEXT_BACKWARD, anchor, backwardHandle)
                        this._outline!.updateSmooth(0, backwardHandle, forwardHandle)
                        this.dropFirstBackwardHandle(this._shape!)
                        this._shape!.appendClose()
                        this._shape!.changeEdgeAngleToSmooth(0, backwardHandle, forwardHandle)
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                    } break
                } break
            case State.DOWN_CONTINUE:
                switch (event.type) {
                    case "move":
                        if (distancePointToPoint(event.editor.pointerDownAt!, event) > Shape.DRAG_START_DISTANCE) {
                            this.state = State.DRAG_CONTINUE
                            this.updateContinueOutline(event)
                        }
                        break
                    case "up":
                        this.state = State.ACTIVE
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        if (this.canDropForwardHandle(this._shape!)) {
                            this.dropForwardHandle(this._shape!)
                            this._outline = this._shape!.clone()
                            this.updateOutline()
                            event.editor.model!.signal.emit({
                                operation: Operation.UPDATE_SHAPES,
                                shapes: [this._shape!]
                            })
                        }
                        break
                } break
            case State.DRAG_CONTINUE:
                switch (event.type) {
                    case "move":
                        this.updateContinueOutline(event)
                        break
                    case "up": {
                        this.state = State.ACTIVE
                        this.setCursor(event.editor, Cursor.ACTIVE)
                        this.applyContinueDrag(this._shape!, event)
                        this._outline = this._shape!.clone()
                        this.updateOutline()
                        this.showContinueHandlesAfterDrag()
                        event.editor.model!.signal.emit({
                            operation: Operation.UPDATE_SHAPES,
                            shapes: [this._shape!]
                        })
                    } break
                } break
        }
    }

    /** closing drops the backward handle of the first anchor, the closing segment has no handle */
    private dropFirstBackwardHandle(path: PathShape) {
        switch (path.types[0]) {
            case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                path.changeFirstAngleEdgeToEdge()
                break
            case shape.AnchorType.ANCHOR_SYMMETRIC:
            case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
            case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                path.changeFirstToEdgeAngle()
                break
        }
    }

    /** anchor and forward handle of the first anchor of path, as an edge-angle would have them */
    private firstAnchorAndForward(path: PathShape) {
        const v = path.values
        switch (path.types[0]) {
            case shape.AnchorType.ANCHOR_SYMMETRIC: {
                const anchor = { x: v[2], y: v[3] }
                return { anchor, forwardHandle: mirrorPoint(anchor, { x: v[0], y: v[1] }) }
            }
            case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
            case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                return { anchor: { x: v[2], y: v[3] }, forwardHandle: { x: v[4], y: v[5] } }
            default:
                return { anchor: { x: v[0], y: v[1] }, forwardHandle: { x: v[2], y: v[3] } }
        }
    }

    /** the last anchor of an open path loses its forward handle when it is clicked */
    private canDropForwardHandle(path: PathShape) {
        switch (path.types[path.types.length - 1]) {
            case shape.AnchorType.ANCHOR_EDGE_ANGLE:
            case shape.AnchorType.ANCHOR_SYMMETRIC:
            case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
            case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                return true
        }
        return false
    }

    private dropForwardHandle(path: PathShape) {
        if (path.types[path.types.length - 1] === shape.AnchorType.ANCHOR_EDGE_ANGLE) {
            path.changeLastToEdge()
        } else {
            path.changeLastToAngleEdge()
        }
    }

    /** anchor and stored handle of the last anchor of path */
    private lastSegment(path: PathShape) {
        const idxType = path.types.length - 1
        const idxValue = path.values.length - path.lengthOfSegment(idxType)
        return {
            anchor: path.getAnchorPos(idxType, idxValue),
            handle: { x: path.values[idxValue], y: path.values[idxValue + 1] }
        }
    }

    /**
     * while dragging to continue a path, the forward handle of the last anchor follows the pointer
     */
    private updateContinueOutline(pointer: PointLike) {
        this._outline = this._shape!.clone()
        this.applyContinueDrag(this._outline, pointer)
        this.updateOutline()
        switch (this._shape!.types[this._shape!.types.length - 1]) {
            case shape.AnchorType.ANCHOR_EDGE:
            case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                this.updateHandle(Handle.CURRENT_FORWARD, this.lastSegment(this._shape!).anchor, pointer)
                break
            default: {
                const { anchor, handle } = this.backwardHandleFor(this._shape!, pointer)
                this.updateHandle(Handle.CURRENT_BACKWARD, anchor, handle)
                this.updateHandle(Handle.CURRENT_FORWARD, anchor, pointer)
            }
        }
    }

    /**
     * the forward handle of the last anchor of path becomes pointer, a smooth anchor gets a
     * backward handle which is mirrored to be in line with the forward handle
     */
    private applyContinueDrag(path: PathShape, pointer: PointLike) {
        switch (path.types[path.types.length - 1]) {
            case shape.AnchorType.ANCHOR_EDGE:
                path.changeEdgeToEdgeAngle(pointer)
                break
            case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                path.updateEdgeAngle(pointer)
                break
            default:
                path.changeLastToSmoothAngleAngle(this.backwardHandleFor(this._shape!, pointer).handle, pointer)
        }
    }

    /** the handles at an open end after a drag: an edge-angle keeps its forward handle, a smooth anchor its backward handle */
    private showContinueHandlesAfterDrag() {
        const path = this._shape!
        this.updateHandle(Handle.CURRENT_FORWARD)
        this.updateHandle(Handle.CURRENT_BACKWARD)
        switch (path.types[path.types.length - 1]) {
            case shape.AnchorType.ANCHOR_EDGE_ANGLE: {
                const { anchor } = this.lastSegment(path)
                const n = path.values.length
                this.updateHandle(Handle.CURRENT_FORWARD, anchor, { x: path.values[n - 2], y: path.values[n - 1] })
            } break
            case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE: {
                const { anchor, handle } = this.lastSegment(path)
                this.updateHandle(Handle.CURRENT_BACKWARD, anchor, handle)
                const n = path.values.length
                this.updateHandle(Handle.CURRENT_FORWARD, anchor, { x: path.values[n - 2], y: path.values[n - 1] })
            } break
        }
    }

    /** backward handle for the last anchor of path if its forward handle was at forwardHandle */
    private backwardHandleFor(path: PathShape, forwardHandle: PointLike) {
        const { anchor, handle } = this.lastSegment(path)
        return { anchor, handle: mirrorPointRotated(handle, anchor, forwardHandle) }
    }

    /** backward handle of an edited anchor: opposite to the forward handle, keeping its original length */
    private parallelBackwardHandle(event: EditorPointerEvent): PointLike {
        const anchor = event.editor.pointerDownAt!
        const length = distancePointToPoint(anchor, event)
        if (length === 0) {
            return anchor
        }
        const direction = pointMultiplyNumber(pointMinusPoint(event, anchor), -this.editedBackwardLength! / length)
        return pointPlusPoint(anchor, direction)
    }

    private updateEditedAnchor(event: EditorPointerEvent) {
        const anchor = event.editor.pointerDownAt!
        const backwardHandle = this.parallelBackwardHandle(event)
        this._outline!.updateSmoothAngleAngle(backwardHandle, event)
        this.updateOutline()
        this.updateHandle(Handle.CURRENT_FORWARD, anchor, event)
        this.updateHandle(Handle.CURRENT_BACKWARD, anchor, backwardHandle)
    }

    private updateCloseCurveSymmetric(pointer: PointLike) {
        const anchor = { x: this._outline!.values[2], y: this._outline!.values[3] }
        const backwardHandle = mirrorPoint(anchor, pointer)
        this.updateHandle(Handle.PREVIOUS_FORWARD, anchor, pointer)
        this.updateHandle(Handle.NEXT_BACKWARD, anchor, backwardHandle)
        this._outline!.updateFirstSymmetric(backwardHandle)
        this.updateOutline()
    }

    // TODO: continue on either end of path
    continueShape(editor: ShapeEditor, shape: PathShape, anchor: number) {

        if (anchor === 0) {
            shape.revert()
        }

        // console.log(`ANCHOR ${anchor}`)
        this.clear(editor)

        this._shape = shape
        this._outline = shape.clone()

        Tool.selection.set(this._shape)

        this.svg = this._outline.getPath().createSVG()
        Tool.setOutlineColors(this.svg)
        editor.outlines.appendChild(this.svg)

        // add anchors
        for (let idxType = 0, idxValue = 0; idxType < shape.types.length; ++idxType) {
            const type = shape.types[idxType]
            if (type === AnchorType.CLOSE) {
                break
            }

            if (idxType === shape.types.length - 2) {
                switch (type) {
                    case AnchorType.ANCHOR_EDGE: {
                        const p0 = { x: shape.values[idxValue], y: shape.values[idxValue + 1] }
                        this.addAnchor(p0)
                    } break
                    case AnchorType.ANCHOR_EDGE_ANGLE: {
                        const p0 = { x: shape.values[idxValue], y: shape.values[idxValue + 1] }
                        const p1 = { x: shape.values[idxValue + 2], y: shape.values[idxValue + 3] }
                        this.addAnchor(p0)
                        this.updateHandle(Handle.PREVIOUS_FORWARD, p0, p1)
                    } break
                    case AnchorType.ANCHOR_ANGLE_EDGE: {
                        const p1 = { x: shape.values[idxValue + 2], y: shape.values[idxValue + 3] }
                        this.addAnchor(p1)
                    } break
                    case AnchorType.ANCHOR_SYMMETRIC: {
                        const p0 = { x: shape.values[idxValue], y: shape.values[idxValue + 1] }
                        const p1 = { x: shape.values[idxValue + 2], y: shape.values[idxValue + 3] }
                        const p2 = mirrorPoint(p1, p0)
                        this.addAnchor(p1)
                        this.updateHandle(Handle.PREVIOUS_FORWARD, p1, p2)
                    } break
                    case AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
                    case AnchorType.ANCHOR_ANGLE_ANGLE: {
                        const p1 = { x: shape.values[idxValue + 2], y: shape.values[idxValue + 3] }
                        const p2 = { x: shape.values[idxValue + 4], y: shape.values[idxValue + 5] }
                        this.addAnchor(p1)
                        this.updateHandle(Handle.PREVIOUS_FORWARD, p1, p2)
                    } break
                    default:
                        throw Error(`TBD: NEXT TO LAST ${AnchorType[type]}`)
                    // this.addAnchor(shape.getAnchorPos(idxType, idxValue))
                }
            } else if (idxType === shape.types.length - 1) {
                switch (type) {
                    case AnchorType.ANCHOR_EDGE: {
                        const p0 = { x: shape.values[idxValue], y: shape.values[idxValue + 1] }
                        this.addAnchor(p0)
                    } break
                    case AnchorType.ANCHOR_EDGE_ANGLE: {
                        const p0 = { x: shape.values[idxValue], y: shape.values[idxValue + 1] }
                        const p1 = { x: shape.values[idxValue + 2], y: shape.values[idxValue + 3] }
                        this.addAnchor(p0)
                    } break
                    case AnchorType.ANCHOR_ANGLE_EDGE: {
                        const p0 = { x: shape.values[idxValue], y: shape.values[idxValue + 1] }
                        const p1 = { x: shape.values[idxValue + 2], y: shape.values[idxValue + 3] }
                        this.addAnchor(p1)
                        this.updateHandle(Handle.CURRENT_BACKWARD, p1, p0)
                    } break
                    case AnchorType.ANCHOR_SYMMETRIC: {
                        const p0 = { x: shape.values[idxValue], y: shape.values[idxValue + 1] }
                        const p1 = { x: shape.values[idxValue + 2], y: shape.values[idxValue + 3] }
                        this.addAnchor(p1)
                        this.updateHandle(Handle.CURRENT_BACKWARD, p1, p0)
                    } break
                    case AnchorType.ANCHOR_ANGLE_ANGLE:
                    case AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE: {
                        const p0 = { x: shape.values[idxValue], y: shape.values[idxValue + 1] }
                        const p1 = { x: shape.values[idxValue + 2], y: shape.values[idxValue + 3] }
                        const p2 = { x: shape.values[idxValue + 4], y: shape.values[idxValue + 5] }
                        this.addAnchor(p1)
                        this.updateHandle(Handle.CURRENT_BACKWARD, p1, p0)
                    } break
                    default:
                        throw Error(`TBD: LAST ${AnchorType[type]}`)
                    // this.addAnchor(shape.getAnchorPos(idxType, idxValue))
                }
            } else {
                this.addAnchor(shape.getAnchorPos(idxType, idxValue))
            }

            idxValue += shape.lengthOfSegment(idxType)

            this.state = State.ACTIVE
            this.setCursor(editor, Cursor.ACTIVE)
        }

        if (anchor === 0) {
            this.state = State.DOWN_EDIT_ANCHOR_S
        } else {
            this.state = State.DOWN_CONTINUE
        }
        this.setCursor(editor, Cursor.DIRECT)
    }

    protected prepareEditor(event: EditorPointerEvent) {
        this.clear(event.editor)
        Tool.selection.clear()

        // this.updateBoundary() // FIXME: side effect
        this._outline = new PathShape()
        this.svg = this._outline.getPath().createSVG()
        Tool.setOutlineColors(this.svg)
        event.editor.outlines.appendChild(this.svg)

        this._shape = new PathShape() // FIXME: won't work in client/server mode

        // FIXME: there should be a method for this
        if (event.editor.shapeAttributes) {
            applyColorAttribute(this._shape, AttributeType.STROKE_RGBA, modelColor(event.editor.shapeAttributes.stroke))
            applyColorAttribute(this._shape, AttributeType.FILL_RGBA, modelColor(event.editor.shapeAttributes.fill))
            const { strokeWidth, strokeStart, strokeEnd } = event.editor.shapeAttributes
            const width = strokeWidth.value
            if (width !== undefined && width !== 1) {
                this._shape.setAttributeValue(AttributeType.STROKE_WIDTH, width)
            }
            const start = strokeStart.value
            if (start !== undefined && start !== StrokeEndType.NONE) {
                this._shape.setAttributeValue(AttributeType.STROKE_START, start)
            }
            const end = strokeEnd.value
            if (end !== undefined && end !== StrokeEndType.NONE) {
                this._shape.setAttributeValue(AttributeType.STROKE_END, end)
            }
        }

        // add shape to selection so that it gets property updates (stroke, fill, etc.)
        Tool.selection.set(this._shape)

        event.editor.addShape(this._shape)
    }

    clear(editor: ShapeEditor) {
        this.state = State.READY
        this.anchors = []
        this._handles = new Array<HandleItem>(4)
        this.lines = new Array<LineItem>(4)
        this._outline = undefined
        this.svg = undefined
        editor.removeOutlines()
        editor.removeDecoration()
    }

    setCursor(editor: ShapeEditor, cursor: Cursor) {
        switch (cursor) {
            case Cursor.DEFAULT:
                editor.svg.style.cursor = ""
                break
            case Cursor.READY:
                editor.svg.style.cursor = `url(${Tool.cursorPath}pen-ready.svg) 5 1, crosshair`
                break
            case Cursor.ACTIVE:
                editor.svg.style.cursor = `url(${Tool.cursorPath}pen-active.svg) 5 1, crosshair`
                break
            case Cursor.DIRECT:
                editor.svg.style.cursor = `url(${Tool.cursorPath}edit-cursor.svg) 1 1, crosshair`
                break
        }
    }

    addAnchor(p: PointLike) {
        if (this.anchors.length > 1) {
            this.anchors[this.anchors.length - 1].element.style.cursor = ""
        }
        const anchor = this.editor.decorations.anchor(p, this._shape!, this.anchors.length)
        if (this.anchors.length === 0) {
            anchor.element.style.cursor = `url(${Tool.cursorPath}pen-close.svg) 5 1, crosshair`
        } else {
            anchor.element.style.cursor = `url(${Tool.cursorPath}pen-edge.svg) 5 1, crosshair`
        }
        this.anchors.push(anchor)
    }

    isFirstAnchor(p: PointLike) {
        if (this.anchors.length === 0)
            return false
        const first = this.anchors[0]
        const rect = new Rectangle(
            Number.parseFloat(first.element.getAttributeNS(null, "x")!),
            Number.parseFloat(first.element.getAttributeNS(null, "y")!),
            Number.parseFloat(first.element.getAttributeNS(null, "width")!),
            Number.parseFloat(first.element.getAttributeNS(null, "height")!)
        )
        return rect.inside(p)
    }

    isLastAnchor(p: PointLike) {
        if (this.anchors.length === 0)
            return false
        const last = this.anchors[this.anchors.length - 1]
        const rect = new Rectangle(
            Number.parseFloat(last.element.getAttributeNS(null, "x")!),
            Number.parseFloat(last.element.getAttributeNS(null, "y")!),
            Number.parseFloat(last.element.getAttributeNS(null, "width")!),
            Number.parseFloat(last.element.getAttributeNS(null, "height")!)
        )
        return rect.inside(p)
    }

    // use updateHandle
    updateHandle(idx: Handle): void
    updateHandle(idx: Handle, anchorPos: PointLike, handlePos: PointLike): void
    updateHandle(idx: Handle, anchorPos?: PointLike, handlePos?: PointLike): void {
        if (anchorPos === undefined) {
            this._handles[idx]?.hide()
            this.lines[idx]?.hide()
            return
        }
        if (handlePos === undefined)
            throw Error("yikes")

        if (this._handles[idx] === undefined) {
            this.lines[idx] = this.editor.decorations.line(anchorPos, handlePos)
            this._handles[idx] = this.editor.decorations.handle(handlePos)
        } else {
            this._handles[idx].show()
            this.lines[idx].show()
            this._handles[idx].move(handlePos)
            this.lines[idx].move(anchorPos, handlePos)
        }
    }
    switchHandle(idxOld: Handle, idxNew: Handle) {
        [
            this._handles[idxOld],
            this._handles[idxNew],
            this.lines[idxOld],
            this.lines[idxNew],
        ] = [
                this._handles[idxNew],
                this._handles[idxOld],
                this.lines[idxNew],
                this.lines[idxOld],
            ]
        this.updateHandle(idxOld)
    }

    getHandlePos(idx: Handle): PointLike {
        return this._handles[idx]!.p
    }

    private updateOutline() {
        this._outline!.getPath().updateSVG(this.svg as SVGPathElement)
    }
}

const log = Logger.get(PenCreateTool)