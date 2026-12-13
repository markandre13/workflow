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
import { AbstractPath, Path } from "client/paths"
import { BoxShape } from "./BoxShape"
import * as valuetype from "shared/workflow_valuetype"
import * as value from "shared/workflow_value"

import { AttributeType } from "shared/workflow"
import { parseColor } from "client/utils/color"
import { WordWrap } from "client/wordwrap/wordwrap"
import { TextSource } from "client/wordwrap/TextSource"

export class TextShape extends BoxShape implements valuetype.shape.Text {
    textSource!: TextSource
    constructor(init?: Partial<TextShape>) {
        super(init)
        this.setAttributeValue(AttributeType.FILL_RGBA, parseColor("#000")!)
        value.shape.initText(this, init)
    }
    override unsupportedAttributes(): AttributeType[] {
        return [AttributeType.STROKE_START, AttributeType.STROKE_END]
    }

    get text(): string {
        return this.textSource.toString()
    }
    set text(value: string) {
        this.textSource = new TextSource(value)
    }

    distance(pt: PointLike): number {
        // FIXME: not final: RANGE and fill="none" need to be considered
        if (this.origin.x <= pt.x && pt.x < this.origin.x + this.size.width &&
            this.origin.y <= pt.y && pt.y < this.origin.y + this.size.height) {
            return -1.0 // even closer than 0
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
            // console.trace(`Text.updateSVG(): create new SVG group for the text`)
            // console.log(this)
            svg = document.createElementNS("http://www.w3.org/2000/svg", "g")
            svg.style.cursor = "inherit"
            parentSVG.appendChild(svg) // add to parent to that the calculation works

            this.textSource.initializeWordBoxes(svg)
            let wordwrap = new WordWrap(path as Path)
            wordwrap.placeWordBoxes(this.textSource)
            this.textSource.updateSVG()
            // this.cursor = new TextEditor(this, svg, this.textSource)
            parentSVG.removeChild(svg) // FIXME: change API so that shapes add themselves to the parent
        } else {
            this.textSource.reset()
            this.textSource.initializeWordBoxes(svg)
            let wordwrap = new WordWrap(path as Path)
            wordwrap.placeWordBoxes(this.textSource)
            this.textSource.updateSVG()
            // this.cursor.updateCursor()
        }
        return svg
    }
}
