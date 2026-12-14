import { PointLike } from "shared/geometry/Point"
import { pixel, ns, COLOR } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"


export class HandleItem extends Item<SVGCircleElement> {
    constructor(decoration: Decoration, public p: PointLike) {
        const svg = document.createElementNS(ns, "circle") as SVGCircleElement
        svg.setAttributeNS("", "stroke", COLOR)
        svg.setAttributeNS("", "fill", COLOR)
        super(decoration, svg)
    }
    move(p: PointLike) {
        this.p = p
        this.draw(this.decoration.handleSize)
    }
    draw(handleSize: number) {
        this.element.setAttributeNS("", "cx", `${pixel(this.p.x)}`)
        this.element.setAttributeNS("", "cy", `${pixel(this.p.y)}`)
        this.element.setAttributeNS("", "r", `${handleSize / 2}`)
    }
}
