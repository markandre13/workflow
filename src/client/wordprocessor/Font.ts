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

export interface FontStyle {
    face: string
    size: number
    bold: boolean
    italic: boolean
}

let measureContext: CanvasRenderingContext2D | undefined

function context(): CanvasRenderingContext2D {
    if (!measureContext) {
        measureContext = document.createElement("canvas").getContext("2d")!
    }
    return measureContext
}

/**
 * the font which is used to measure text in the browser
 *
 * like the font of TOAD's TFont, the font is the one of the last setFont() call
 */
export class Font {
    ascent = 0
    descent = 0
    height = 0
    private css = ""

    set(style: FontStyle) {
        this.css = `${style.italic ? "italic " : ""}${style.bold ? "bold " : ""}${style.size}px ${style.face}`
        const ctx = context()
        ctx.font = this.css
        const metrics = ctx.measureText("Ag")
        this.ascent = metrics.fontBoundingBoxAscent
        this.descent = metrics.fontBoundingBoxDescent
        this.height = this.ascent + this.descent
    }

    width(text: string): number {
        const ctx = context()
        ctx.font = this.css
        return ctx.measureText(text).width
    }
}
