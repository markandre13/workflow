import { Path } from "client/paths"
import { Shape } from "client/shapes/Shape"
import { PointLike } from "shared/geometry/Point"
import { Rectangle } from "shared/geometry/Rectangle"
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

    constructor(public readonly decorations: SVGGElement, private zoom: number) { }

    /**
     * the size of anchors and handles in canvas units
     */
    get handleSize(): number {
        return Shape.HANDLE_RANGE / this.zoom
    }

    anchor(p: PointLike): AnchorItem {
        const svg = document.createElementNS(ns, "rect") as SVGRectElement
        svg.setAttributeNS("", "stroke", COLOR)
        svg.setAttributeNS("", "fill", "#fff")
        return this.append(new AnchorItem(this, svg, p))
    }

    handle(p: PointLike): HandleItem {
        const svg = document.createElementNS(ns, "circle") as SVGCircleElement
        svg.setAttributeNS("", "stroke", COLOR)
        svg.setAttributeNS("", "fill", COLOR)
        return this.append(new HandleItem(this, svg, p))
    }

    line(p0: PointLike, p1: PointLike): LineItem {
        const svg = document.createElementNS(ns, "line") as SVGLineElement
        svg.setAttributeNS("", "stroke", COLOR)
        return this.prepend(new LineItem(this, svg, p0, p1))
    }

    scaleHandle(center: PointLike): ScaleItem {
        const svg = new Path().createSVG(COLOR, 1, "#fff")
        return this.append(new ScaleItem(this, svg, center))
    }

    rotateHandle(center: PointLike, toCenter: PointLike, flipped: boolean, factor: number): RotateItem {
        const svg = new Path().createSVG(TRANSPARENT, 1, TRANSPARENT)
        return this.append(new RotateItem(this, svg, center, toCenter, flipped, factor))
    }

    frame(path: Path): FrameItem {
        return this.prepend(new FrameItem(this, path.createSVG(COLOR)))
    }

    marquee(rectangle: Rectangle): MarqueeItem {
        const svg = document.createElementNS(ns, "rect") as SVGRectElement
        svg.setAttributeNS("", "stroke", COLOR)
        svg.setAttributeNS("", "fill", "rgba(79,128,255,0.2)")
        return this.append(new MarqueeItem(this, svg, rectangle))
    }

    // draws all items again, after the zoom changed
    zoomTo(zoom: number) {
        this.zoom = zoom
        this.items.forEach(item => item.draw(this.handleSize))
    }

    clear() {
        this.items.forEach(item => item.element.remove())
        this.items.clear()
        this.decorations.replaceChildren()
    }

    forget(item: Item) {
        this.items.delete(item)
    }

    private append<T extends Item>(item: T): T {
        this.decorations.appendChild(item.element)
        this.items.add(item)
        item.draw(this.handleSize)
        return item
    }

    private prepend<T extends Item>(item: T): T {
        this.decorations.prepend(item.element)
        this.items.add(item)
        item.draw(this.handleSize)
        return item
    }

    appendChild(element: SVGElement) {
        this.decorations.appendChild(element)
    }

    removeChild(element: SVGElement) {
        this.decorations.removeChild(element)
    }
}
