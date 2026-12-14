import { Path } from "client/paths"
import { pointPlusPoint, pointMultiplyNumber, rotatePointAroundPointBy } from "shared/geometry"
import { PointLike } from "shared/geometry/Point"
import { TRANSPARENT } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"

/**
 * a transparent area to rotate the selection, next to a corner or edge handle
 */

export class RotateItem extends Item<SVGPathElement> {
    constructor(
        decoration: Decoration,
        public center: PointLike,
        private readonly toCenter: PointLike,
        private readonly flipped: boolean,
        private readonly factor: number
    ) {
        super(decoration, new Path().createSVG(TRANSPARENT, 1, TRANSPARENT))
    }
    draw(handleSize: number) {
        const size = handleSize * this.factor
        const center = this.center
        const start0 = pointPlusPoint(center, pointMultiplyNumber(this.toCenter, -size * 2))
        const start = this.flipped ? rotatePointAroundPointBy(start0, center, -Math.PI / 4) : start0
        const path = new Path()
        path.move(center)
        for (let i = 0, r = Math.PI / 2; i <= 8; ++i, r += Math.PI / 16) {
            path.line(rotatePointAroundPointBy(start, center, r))
        }
        path.close()
        this.element.setAttributeNS("", "d", path.toString())
    }
}
