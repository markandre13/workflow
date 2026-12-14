import { Path } from "client/paths"
import { PointLike } from "shared/geometry/Point"
import { Rectangle } from "shared/geometry/Rectangle"
import { pixel, COLOR } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"

/**
 * a square handle to scale the selection
 */

export class ScaleItem extends Item<SVGPathElement> {
    constructor(decoration: Decoration, public center: PointLike) {
        super(decoration, new Path().createSVG(COLOR, 1, "#fff"))
    }
    draw(handleSize: number) {
        const rectangle = new Rectangle(
            pixel(this.center.x - handleSize / 2),
            pixel(this.center.y - handleSize / 2),
            handleSize,
            handleSize
        )
        this.element.setAttributeNS("", "d", new Path().appendRect(rectangle).toString())
    }
}
