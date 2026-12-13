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
import { Path } from "client/paths"
import { BoxShape } from "./BoxShape"
import { AttributeType } from "shared/workflow"
import { rgbaToString } from "client/utils/color"

import * as valuetype from "shared/workflow_valuetype"
import * as value     from "shared/workflow_value"

export class CircleShape extends BoxShape implements valuetype.shape.Circle {
    constructor(init?: Partial<CircleShape>) {
        super(init)
        value.shape.initCircle(this, init)
    }
    override unsupportedAttributes(): AttributeType[] {
        return [AttributeType.STROKE_START, AttributeType.STROKE_END]
    }
    override distance(pt: PointLike): number {
        let rx = 0.5 * this.size.width, ry = 0.5 * this.size.height, cx = this.origin.x + rx, cy = this.origin.y + ry, dx = pt.x - cx, dy = pt.y - cy, phi = Math.atan((dy * rx) / (dx * ry))
        if (dx < 0.0)
            phi = phi + Math.PI
        let ex = rx * Math.cos(phi), ey = ry * Math.sin(phi)
        if (this.getAttributeValue(AttributeType.FILL_RGBA)) {
            let d = Math.sqrt(dx * dx + dy * dy) - Math.sqrt(ex * ex + ey * ey)
            if (d < 0.0)
                return BoxShape.SHAPE_RANGE/4*3
            return d
        }
        dx -= ex
        dy -= ey
        return Math.sqrt(dx * dx + dy * dy)
    }

    override getPath(): Path {
        let path = new Path()
        path.appendCircle(this)
        return path
    }

    override updateSVG(path: AbstractPath, parentSVG: SVGElement, svg?: SVGElement): SVGElement {
        if (!svg)
            svg = document.createElementNS("http://www.w3.org/2000/svg", "path") 
        svg.setAttributeNS("", "d", (path as Path).toString())
        svg.setAttributeNS("", "stroke-width", String(this.getAttributeValue(AttributeType.STROKE_WIDTH) ?? 1))
        svg.setAttributeNS("", "stroke", rgbaToString(this.getAttributeValue(AttributeType.STROKE_RGBA)))
        svg.setAttributeNS("", "fill", rgbaToString(this.getAttributeValue(AttributeType.FILL_RGBA)))
        return svg
    }
}
