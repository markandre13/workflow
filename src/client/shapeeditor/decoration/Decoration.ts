import { Path } from "client/paths"
import { Shape } from "client/shapes/Shape"
import { PointLike } from "shared/geometry/Point"
import { Rectangle } from "shared/geometry/Rectangle"
import type { ShapeEditor } from "../ShapeEditor"
import { AnchorItem } from "./AnchorItem"
import { ns, COLOR, TRANSPARENT } from "./util"
import { FrameItem } from "./FrameItem"
import { HandleItem } from "./HandleItem"
import { Item } from "./Item"
import { LineItem } from "./LineItem"
import { MarqueeItem } from "./MarqueeItem"
import { RotateItem } from "./RotateItem"
import { ScaleItem } from "./ScaleItem"

/**
 * the anchors, handles, outlines and marquee shown on top of the shapes.
 * everything is kept in canvas units, and the sizes are recalculated from the
 * zoom of the editor, so the decoration looks the same at every zoom.
 */
export class Decoration {
    private readonly items = new Set<Item>();

    constructor(private readonly editor: ShapeEditor) { }

    // the size of anchors and handles in canvas units
    get handleSize(): number {
        return Shape.HANDLE_RANGE / this.editor.zoom
    }

    anchor(p: PointLike): AnchorItem {
        const svg = document.createElementNS(ns, "rect") as SVGRectElement
        svg.setAttributeNS("", "stroke", COLOR)
        svg.setAttributeNS("", "fill", "#fff")
        return this.add(this.editor.decoration, new AnchorItem(this, svg, p))
    }

    handle(p: PointLike): HandleItem {
        const svg = document.createElementNS(ns, "circle") as SVGCircleElement
        svg.setAttributeNS("", "stroke", COLOR)
        svg.setAttributeNS("", "fill", COLOR)
        return this.add(this.editor.decoration, new HandleItem(this, svg, p))
    }

    line(p0: PointLike, p1: PointLike): LineItem {
        const svg = document.createElementNS(ns, "line") as SVGLineElement
        svg.setAttributeNS("", "stroke", COLOR)
        return this.add(this.editor.outline.outlines, new LineItem(this, svg, p0, p1))
    }

    scaleHandle(center: PointLike): ScaleItem {
        const svg = new Path().createSVG(COLOR, 1, "#fff")
        return this.add(this.editor.decoration, new ScaleItem(this, svg, center))
    }

    rotateHandle(center: PointLike, toCenter: PointLike, flipped: boolean, factor: number): RotateItem {
        const svg = new Path().createSVG(TRANSPARENT, 1, TRANSPARENT)
        return this.add(this.editor.decoration, new RotateItem(this, svg, center, toCenter, flipped, factor))
    }

    frame(path: Path): FrameItem {
        return this.add(this.editor.outline.outlines, new FrameItem(this, path.createSVG(COLOR)))
    }

    marquee(rectangle: Rectangle): MarqueeItem {
        const svg = document.createElementNS(ns, "rect") as SVGRectElement
        svg.setAttributeNS("", "stroke", COLOR)
        svg.setAttributeNS("", "fill", "rgba(79,128,255,0.2)")
        return this.add(this.editor.decoration, new MarqueeItem(this, svg, rectangle))
    }

    // draws all items again, after the zoom changed
    refresh() {
        this.items.forEach(item => item.draw(this.handleSize))
    }

    clear() {
        this.items.forEach(item => item.element.remove())
        this.items.clear()
        this.editor.decoration.replaceChildren()
    }

    forget(item: Item) {
        this.items.delete(item)
    }

    private add<T extends Item>(parent: Element, item: T): T {
        parent.appendChild(item.element)
        this.items.add(item)
        item.draw(this.handleSize)
        return item
    }
}
