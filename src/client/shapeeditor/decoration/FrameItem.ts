import { Path } from "client/paths"
import { COLOR } from "./util"
import { Decoration } from "./Decoration"
import { Item } from "./Item"

/**
 * the frame around the selection, which does not depend on the zoom
 */

export class FrameItem extends Item<SVGPathElement> {
    constructor(decoration: Decoration, path: Path) {
        super(decoration, path.createSVG(COLOR))
    }
    draw() { }
}
