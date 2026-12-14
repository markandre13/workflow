import { Rectangle } from "shared/geometry/Rectangle"
import { ns, COLOR } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"

export class MarqueeItem extends Item<SVGRectElement> {
    constructor(decoration: Decoration, public rectangle: Rectangle) {
        const svg = document.createElementNS(ns, "rect") as SVGRectElement
        svg.setAttributeNS("", "stroke", COLOR)
        svg.setAttributeNS("", "fill", "rgba(79,128,255,0.2)")
        super(decoration, svg)
    }
    move(rectangle: Rectangle) {
        this.rectangle = rectangle
        this.draw()
    }
    draw() {
        this.element.setAttributeNS("", "x", `${Math.round(this.rectangle.origin.x) + 0.5}`)
        this.element.setAttributeNS("", "y", `${Math.round(this.rectangle.origin.y) + 0.5}`)
        this.element.setAttributeNS("", "width", `${Math.round(this.rectangle.size.width)}`)
        this.element.setAttributeNS("", "height", `${Math.round(this.rectangle.size.height)}`)
    }
}
