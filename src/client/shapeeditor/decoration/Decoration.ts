import { Path } from "client/paths"
import { Shape } from "client/shapes/Shape"
import { PointLike } from "shared/geometry/Point"
import { Rectangle } from "shared/geometry/Rectangle"
import { AnchorItem } from "./AnchorItem"
import { FrameItem } from "./FrameItem"
import { HandleItem } from "./HandleItem"
import { Item } from "./Item"
import { LineItem } from "./LineItem"
import { MarqueeItem } from "./MarqueeItem"
import { RotateItem } from "./RotateItem"
import { ScaleItem } from "./ScaleItem"
import { PathShape } from "client/shapes/PathShape"

/**
 * the anchors, handles, outlines and marquee shown on top of the shapes.
 * everything is kept in canvas units, and the sizes are recalculated from the
 * zoom of the editor, so the decoration looks the same at every zoom.
 */
export class Decoration {
    private readonly items = new Set<Item>()

    private _insideAnchor?: AnchorItem
    get insideAnchor() { return this._insideAnchor }

    constructor(public readonly decorations: SVGGElement, private zoom: number) { }

    /**
     * the size of anchors and handles in canvas units
     */
    get handleSize(): number {
        return Shape.HANDLE_RANGE / this.zoom
    }

    anchor(p: PointLike, shape: PathShape, idx: number): AnchorItem {
        const anchor = this.append(new AnchorItem(this, p, shape, idx))
        anchor.element.onpointerenter = () => this._insideAnchor = anchor
        anchor.element.onpointerleave = () => this._insideAnchor = undefined
        return anchor
    }

    handle(p: PointLike): HandleItem {
        return this.append(new HandleItem(this, p))
    }

    line(p0: PointLike, p1: PointLike): LineItem {
        return this.prepend(new LineItem(this, p0, p1))
    }

    scaleHandle(center: PointLike): ScaleItem {
        return this.append(new ScaleItem(this, center))
    }

    rotateHandle(center: PointLike, toCenter: PointLike, flipped: boolean, factor: number): RotateItem {
        return this.append(new RotateItem(this, center, toCenter, flipped, factor))
    }

    frame(path: Path): FrameItem {
        return this.prepend(new FrameItem(this, path))
    }

    marquee(rectangle: Rectangle): MarqueeItem {
        return this.append(new MarqueeItem(this, rectangle))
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
