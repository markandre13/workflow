import { PointLike } from "shared/geometry/Point"
import { ns, COLOR } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"


export class LineItem extends Item<SVGLineElement> {
    constructor(decoration: Decoration, public p0: PointLike, public p1: PointLike) {
        const svg = document.createElementNS(ns, "line") as SVGLineElement
        svg.setAttributeNS("", "stroke", COLOR)
        super(decoration, svg)
    }
    move(p0: PointLike, p1: PointLike) {
        this.p0 = p0
        this.p1 = p1
        this.draw()
    }
    draw() {
        this.element.setAttributeNS("", "x1", `${this.p0.x}`)
        this.element.setAttributeNS("", "y1", `${this.p0.y}`)
        this.element.setAttributeNS("", "x2", `${this.p1.x}`)
        this.element.setAttributeNS("", "y2", `${this.p1.y}`)
    }
}
