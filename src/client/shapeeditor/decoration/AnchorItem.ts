import { PointLike } from "shared/geometry/Point"
import { pixel, ns, COLOR } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"


export class AnchorItem extends Item<SVGRectElement> {
    constructor(decoration: Decoration, public p: PointLike) {
        const svg = document.createElementNS(ns, "rect") as SVGRectElement
        svg.setAttributeNS("", "stroke", COLOR)
        svg.setAttributeNS("", "fill", "#fff")
        super(decoration, svg)
    }
    move(p: PointLike) {
        this.p = p
        this.draw(this.decoration.handleSize)
    }
    draw(handleSize: number) {
        this.element.setAttributeNS("", "x", `${pixel(this.p.x - handleSize / 2)}`)
        this.element.setAttributeNS("", "y", `${pixel(this.p.y - handleSize / 2)}`)
        this.element.setAttributeNS("", "width", `${handleSize}`)
        this.element.setAttributeNS("", "height", `${handleSize}`)
    }
}
