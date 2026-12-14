import { PointLike } from "shared/geometry/Point"
import { pixel } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"


export class HandleItem extends Item<SVGCircleElement> {
    constructor(decoration: Decoration, element: SVGCircleElement, public p: PointLike) {
        super(decoration, element)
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
