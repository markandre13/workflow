import { PointLike } from "shared/geometry/Point"
import { pixel } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"


export class AnchorItem extends Item<SVGRectElement> {
    constructor(decoration: Decoration, element: SVGRectElement, public p: PointLike) {
        super(decoration, element)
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
