import { EditorPointerEvent } from "client/shapeeditor/EditorPointerEvent";
import { EditorKeyboardEvent } from "client/shapeeditor/EditorKeyboardEvent";
import { Decoration } from "client/shapeeditor/decoration/Decoration"
import { LineItem } from "client/shapeeditor/decoration/LineItem"
import { HandleItem } from "client/shapeeditor/decoration/HandleItem"
import { AnchorItem } from "client/shapeeditor/decoration/AnchorItem"
import { Matrix } from "shared/geometry"
import { PointLike } from "shared/geometry/Point"
import { PathShape } from "client/shapes/PathShape"

export abstract class EditToolEditor {
    shapeToScreen?: Matrix
    screenToShape?: Matrix

    abstract get decorations(): Decoration

    destructor(): void { }
    pointerEvent(event: EditorPointerEvent): boolean { return false }
    keyEvent(event: EditorKeyboardEvent): boolean { return false }

    protected toScreen(p: PointLike): PointLike {
        return this.shapeToScreen ? this.shapeToScreen.transformPoint(p) : p
    }

    createAnchor(p: PointLike, shape: PathShape, idx: number): AnchorItem {
        return this.decorations.anchor(this.toScreen(p), shape, idx)
    }

    moveAnchor(anchor: AnchorItem, p: PointLike) {
        anchor.move(this.toScreen(p))
    }

    createHandle(p: PointLike): HandleItem {
        return this.decorations.handle(this.toScreen(p))
    }

    moveHandle(handle: HandleItem, p: PointLike) {
        handle.move(this.toScreen(p))
    }

    createLine(p0: PointLike, p1: PointLike): LineItem {
        return this.decorations.line(this.toScreen(p0), this.toScreen(p1))
    }

    moveLine(line: LineItem, p0: PointLike, p1: PointLike) {
        line.move(this.toScreen(p0), this.toScreen(p1))
    }
}
