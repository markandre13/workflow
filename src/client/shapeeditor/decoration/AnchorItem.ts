import { PointLike } from "shared/geometry/Point"
import { pixel, ns, COLOR } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"
import { PathShape } from "client/shapes/PathShape"

export class AnchorItem extends Item<SVGRectElement> {
    constructor(decoration: Decoration, public p: PointLike, public shape: PathShape, public idx: number) {
        const svg = document.createElementNS(ns, "rect") as SVGRectElement
        svg.setAttributeNS(null, "stroke", COLOR)
        svg.setAttributeNS(null, "fill", "#fff")
        super(decoration, svg)
    }
    move(p: PointLike) {
        this.p = p
        this.draw(this.decoration.handleSize)
    }
    draw(handleSize: number) {
        this.element.setAttributeNS(null, "x", `${pixel(this.p.x - handleSize / 2)}`)
        this.element.setAttributeNS(null, "y", `${pixel(this.p.y - handleSize / 2)}`)
        this.element.setAttributeNS(null, "width", `${handleSize}`)
        this.element.setAttributeNS(null, "height", `${handleSize}`)
    }
}
