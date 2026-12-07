/*
 *  workflow - A collaborative real-time white- and kanban board
 *  Copyright (C) 2018-2026 Mark-André Hopf <mhopf@mark13.org>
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
import { Size } from "shared/geometry/Size"
import { AbstractPath, Path } from "client/paths"
import { BoxShape } from "./BoxShape"
import * as valuetype from "shared/workflow_valuetype"
import * as value from "shared/workflow_value"

import { AttributeType } from "shared/workflow"
import { rgbaToString } from "client/utils/color"
import { WordProcessor, WordProcessorKey, WordProcessorPointer } from "client/wordprocessor/wordprocessor"

const SVG_NS = "http://www.w3.org/2000/svg"

/**
 * a box shape which renders HTML text, see client/wordprocessor
 */
export class HTMLShape extends BoxShape implements valuetype.shape.HTMLShape {
    private wp = new WordProcessor()
    /** true while the shape is edited, the cursor and selection are rendered */
    editing = false

    constructor(init?: Partial<HTMLShape>) {
        super(init)
        value.shape.initHTMLShape(this, init)
    }

    override unsupportedAttributes(): AttributeType[] {
        return [AttributeType.STROKE_START, AttributeType.STROKE_END]
    }

    get html(): string {
        return this.wp.text
    }
    set html(html: string) {
        this.wp.init(html)
        this.calcSize()
    }

    /**
     * the shape is at least as large as its text, an area drawn for the text keeps its size
     */
    private calcSize() {
        let width = 0, height = 0
        for (const line of this.wp.document.lines) {
            width = Math.max(width, line.size.width)
            height += line.size.height
        }
        this.size = new Size(Math.max(this.size.width, width), Math.max(this.size.height, height))
    }

    keyDown(event: WordProcessorKey): boolean {
        const handled = this.wp.keyDown(event)
        this.calcSize()
        return handled
    }

    mouseEvent(event: WordProcessorPointer): boolean {
        return this.wp.mouseEvent(event)
    }

    copySelection() {
        return this.wp.copySelection()
    }

    cutSelection() {
        const cut = this.wp.cutSelection()
        this.calcSize()
        return cut
    }

    pasteData(data: { plain?: string, html?: string }): boolean {
        const pasted = this.wp.pasteData(data)
        this.calcSize()
        return pasted
    }

    distance(pt: PointLike): number {
        const dx = Math.max(this.origin.x - pt.x, 0, pt.x - (this.origin.x + this.size.width))
        const dy = Math.max(this.origin.y - pt.y, 0, pt.y - (this.origin.y + this.size.height))
        if (dx === 0 && dy === 0) {
            return -1.0 // even closer than 0
        }
        return Math.hypot(dx, dy)
    }

    getPath(): Path {
        let path = new Path()
        path.appendRect(this)
        return path
    }

    override updateSVG(path: AbstractPath, parentSVG: SVGElement, svg?: SVGElement): SVGElement {
        if (!svg) {
            svg = document.createElementNS(SVG_NS, "g")
            svg.style.cursor = "inherit"
        }
        svg.replaceChildren()
        const stroke = this.getAttributeValue(AttributeType.STROKE_RGBA)
        this.wp.render(svg, this.origin, stroke ? rgbaToString(stroke) : "#000", this.editing)
        return svg
    }
}
