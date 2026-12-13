/*
 *  workflow - A collaborative real-time white- and kanban board
 *  Copyright (C) 2018-2021 Mark-André Hopf <mhopf@mark13.org>
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU Affero General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU Affero General Public License for more details.
 *
 *  You should have received a copy of the GNU Affero General Public License
 *  along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { PointLike } from "shared/geometry/Point"
import { AbstractPath, Path } from "../paths"
import { BoxShape } from "./BoxShape"
import { AttributeType } from "shared/workflow"
import { rgbaToString } from "client/utils/color"
import * as valuetype from "shared/workflow_valuetype"
import * as value from "shared/workflow_value"

export class RectangleShape extends BoxShape implements valuetype.shape.Rectangle {
    constructor(init?: Partial<RectangleShape>) {
        super(init)
        value.shape.initRectangle(this, init)
    }
    override unsupportedAttributes(): AttributeType[] {
        return [AttributeType.STROKE_START, AttributeType.STROKE_END]
    }
    distance(pt: PointLike): number {
        // FIXME: not final: RANGE and fill="none" need to be considered
        if (this.origin.x <= pt.x && pt.x < this.origin.x + this.size.width &&
            this.origin.y <= pt.y && pt.y < this.origin.y + this.size.height) {
            return BoxShape.SHAPE_RANGE / 4 * 3
        }
        return Number.MAX_VALUE
    }
    getPath(): Path {
        let path = new Path()
        path.appendRect(this)
        return path
    }
    override updateSVG(path: AbstractPath, parentSVG: SVGElement, svg?: SVGElement): SVGElement {
        if (!svg) {
            svg = document.createElementNS("http://www.w3.org/2000/svg", "path")
        }
        // console.log(`Rectangle.updateSVG()`)
        // console.log(this)
        svg.setAttributeNS("", "d", (path as Path).toString())
        svg.setAttributeNS("", "stroke-width", String(this.getAttributeValue(AttributeType.STROKE_WIDTH) ?? 1))
        svg.setAttributeNS("", "stroke", rgbaToString(this.getAttributeValue(AttributeType.STROKE_RGBA)))
        svg.setAttributeNS("", "fill", rgbaToString(this.getAttributeValue(AttributeType.FILL_RGBA)))
        return svg
    }
}
