import { Rectangle } from "shared/geometry/Rectangle"
import { Decoration } from "./Decoration"
import { Item } from "./Item"


export class MarqueeItem extends Item<SVGRectElement> {
    constructor(decoration: Decoration, element: SVGRectElement, public rectangle: Rectangle) {
        super(decoration, element)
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
