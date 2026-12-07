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

// port of TOAD's wordprocessor (HTML text layout and editing)
//
// offsets into the text are UTF-16 indices (JavaScript strings) instead of UTF-8 bytes.
// functions which change a position return the new position instead of taking a pointer.

import { PointLike } from "shared/geometry/Point"
import { Font, FontStyle } from "./Font"

export const CURSOR = 0
export const SELECTION_BGN = 1
export const SELECTION_END = 2

/** marks a fragment without text, same as string::npos */
export const NPOS = Number.MAX_SAFE_INTEGER

const SVG_NS = "http://www.w3.org/2000/svg"

export interface TextAttribute extends FontStyle {
    underline: boolean
}

export function defaultTextAttribute(): TextAttribute {
    return { face: "arial,helvetica,sans-serif", size: 12, bold: false, italic: false, underline: false }
}

export class TextFragment {
    origin: PointLike = { x: 0, y: 0 } // FIXME: origin.y is used for <sup> and should be part of TextAttribute?
    size = { width: 0, height: 0 }
    ascent = 0
    descent = 0

    offset = NPOS // absolute offset into the text
    length = 0 // length of the text fragment

    attr: TextAttribute

    constructor(from?: TextFragment) {
        this.attr = { ...(from?.attr ?? defaultTextAttribute()) }
        // the vertical offset of <sup> continues into the next fragment, so that </sup> can restore it
        this.origin.y = from?.origin.y ?? 0
    }
}

export class PreparedLine {
    origin: PointLike = { x: 0, y: 0 }
    size = { width: 0, height: 0 }
    ascent = 0
    descent = 0

    offset = 0 // == fragments[0].offset ?
    fragments: TextFragment[] = []
}

/**
 * marker for cursors and selections
 */
export interface Marker {
    pos: PointLike
    line?: PreparedLine
    fragment?: TextFragment
}

export class PreparedDocument {
    lines: PreparedLine[] = []
    marker: Marker[] = []

    clear() {
        this.lines = []
        this.marker = []
    }

    lineBefore(line: PreparedLine): PreparedLine | undefined {
        let before: PreparedLine | undefined
        for (const p of this.lines) {
            if (p === line)
                return before
            before = p
        }
        return undefined
    }

    lineAfter(line: PreparedLine | undefined): PreparedLine | undefined {
        if (!line)
            return undefined
        let before: PreparedLine | undefined
        for (const p of this.lines) {
            if (before === line)
                return p
            before = p
        }
        return undefined
    }
}

export class Tag {
    name = ""
    attribute = new Map<string, string>()
    open = false
    close = false

    str(): string {
        let s = "<"
        if (!this.open && this.close)
            s += "/"
        s += this.name
        for (const key of [...this.attribute.keys()].sort()) {
            const value = this.attribute.get(key)!
            s += value.includes('"') ? ` ${key}='${value}'` : ` ${key}="${value}"`
        }
        if (this.open && this.close)
            s += "/"
        return s + ">"
    }
}

function isHighSurrogate(code: number) {
    return code >= 0xd800 && code <= 0xdbff
}

function isLowSurrogate(code: number) {
    return code >= 0xdc00 && code <= 0xdfff
}

/** the position of the next character */
function inc(text: string, i: number): number {
    const code = text.codePointAt(i)
    return i + (code !== undefined && code > 0xffff ? 2 : 1)
}

/** the position of the previous character, i must be greater than 0 */
function dec(text: string, i: number): number {
    i -= 1
    if (i > 0 && isLowSurrogate(text.charCodeAt(i)) && isHighSurrogate(text.charCodeAt(i - 1)))
        i -= 1
    return i
}

/**
 * move 'cx' onto the next character the user sees within 'text'
 *
 * accept misformed tags but don't add misformed attributes to 'tag'
 */
export function taginc(text: string, cx: number, tag?: Tag): number {
    if (tag)
        tag.open = true
    let attribute = "", value = ""
    let state = 1
    cx += 1
    while (cx < text.length && state) {
        const c = text[cx]
        switch (state) {
            case 1: // <...
                switch (c) {
                    case "/":
                        if (tag) {
                            tag.close = true
                            tag.open = false
                        }
                        state = 2
                        break
                    case ">":
                        state = 0
                        break
                    case " ": case "\t": case "\n": case "\r":
                        state = 2
                        break
                    default:
                        if (tag)
                            tag.name += c
                        state = 2
                } break

            case 2: // <tag...
                switch (c) {
                    case "/":
                        state = 3
                        break
                    case ">":
                        state = 0
                        break
                    case " ": case "\t": case "\n": case "\r":
                        state = 5
                        break
                    default:
                        if (tag)
                            tag.name += c
                } break

            case 3: // <tag/...>
                switch (c) {
                    case ">":
                        if (tag)
                            tag.close = true
                        state = 0
                        break
                } break

            case 4: // <tag...>
                switch (c) {
                    case ">":
                        state = 0
                        break
                } break

            case 5: // <tag ...
                switch (c) {
                    case ">":
                        state = 0
                        break
                    case "/":
                        state = 3
                        break
                    case " ": case "\t": case "\n": case "\r":
                        break
                    default:
                        if (tag) {
                            attribute = ""
                            value = ""
                            attribute += c
                        }
                        state = 6
                } break

            case 6: // <tag attr...
                switch (c) {
                    case ">":
                        state = 0
                        break
                    case "/":
                        state = 3
                        break
                    case " ": case "\t": case "\n": case "\r":
                        state = 7
                        break
                    case "=":
                        state = 8
                        break
                    default:
                        if (tag)
                            attribute += c
                } break

            case 7: // <tag attr ...
                switch (c) {
                    case ">":
                        state = 0
                        break
                    case "/":
                        state = 3
                        break
                    case " ": case "\t": case "\n": case "\r":
                        break
                    case "=":
                        state = 8
                        break
                    default:
                        state = 4
                } break

            case 8: // tag attr = ?
                switch (c) {
                    case ">":
                        state = 0
                        break
                    case "/":
                        state = 3
                        break
                    case " ": case "\t": case "\n": case "\r":
                        break
                    case '"':
                        state = 9
                        break
                    case "'":
                        state = 10
                        break
                    default:
                        state = 4
                } break

            case 9: // <tag attr = "?
                switch (c) {
                    case '"':
                        state = 11
                        break
                    default:
                        if (tag)
                            value += c
                } break

            case 10: // <tag attr = '?
                switch (c) {
                    case "'":
                        state = 11
                        break
                    default:
                        if (tag)
                            value += c
                } break

            case 11: // <tag attr = "value"?
                switch (c) {
                    case ">":
                        if (tag)
                            tag.attribute.set(attribute, value)
                        state = 0
                        break
                    case "/":
                        if (tag)
                            tag.attribute.set(attribute, value)
                        state = 3
                        break
                    case " ": case "\t": case "\n": case "\r":
                        if (tag)
                            tag.attribute.set(attribute, value)
                        state = 5
                        break
                    default:
                        state = 4
                } break
        }
        cx = inc(text, cx)
    }
    return cx
}

export function tagdec(text: string, cx: number): number {
    let state = 1
    while (cx > 0 && state) {
        cx = dec(text, cx)
        switch (state) {
            case 1:
                switch (text[cx]) {
                    case "<":
                        state = 0
                        break
                    case '"':
                        state = 2
                        break
                } break
            case 2:
                switch (text[cx]) {
                    case '"':
                        state = 1
                        break
                } break
        }
    }
    return cx
}

export function entityinc(text: string, cx: number): number {
    while (cx < text.length && text[cx] !== ";") {
        cx = inc(text, cx)
    }
    return inc(text, cx)
}

export function entitydec(text: string, cx: number): number {
    const oldCX = cx
    while (cx > 0 && text[cx] !== "&") {
        cx = dec(text, cx)
        if (text[cx] === ";" || text[cx] === ">") { // another entity is closing or a tag -> not an entity
            return oldCX
        }
    }
    if (cx === 0 && text[0] !== "&") { // at head and still no opening '&' -> not an entity
        return oldCX
    }
    return cx
}

export function xmlinc(text: string, cx: number): number {
    const tag = new Tag()
    const oldCX = cx
    while (true) {
        if (cx >= text.length) {
            return oldCX
        }
        switch (text[cx]) {
            case "<":
                cx = taginc(text, cx, tag)
                // self-closing tags are treated like characters,
                if (tag.open && tag.close)
                    return cx
                break
            case "&":
                return entityinc(text, cx)
            default:
                return inc(text, cx)
        }
    }
}

export function xmldec(text: string, offset: number): number {
    if (offset === 0)
        return offset

    // one character back
    offset = dec(text, offset)
    if (offset === 0)
        return offset
    if (text[offset] === ";") {
        offset = entitydec(text, offset)
    } else
    if (text[offset] === ">") {
        offset = tagdec(text, offset)
    }

    // another character back and if it's also a character (or entity or open-close tag), return
    while (offset > 0) {
        let offset0 = dec(text, offset)
        if (text[offset0] === ";") {
            return offset
        } else
        if (text[offset0] !== ">") {
            return offset
        }

        offset0 = tagdec(text, offset0)
        const tag = new Tag()
        taginc(text, offset0, tag)
        if (tag.open && tag.close) {
            return offset
        }

        offset = offset0
    }
    return offset
}

/** the text which is displayed for the fragment, entities are decoded */
export function fragment2cstr(fragment: TextFragment, text: string): string {
    if (fragment.offset === NPOS)
        return ""

    const p = text.slice(fragment.offset, fragment.offset + fragment.length)
    if (p[0] === "&") {
        switch (p) {
            case "&gt;": return ">"
            case "&lt;": return "<"
            case "&amp;": return "&"
            case "&times;": return "×"
        }
    }
    return p
}

function pushFragment(line: PreparedLine, from: TextFragment | undefined): TextFragment {
    const fragment = new TextFragment(from)
    line.fragments.push(fragment)
    return fragment
}

function lastOf<T>(list: T[]): T {
    return list[list.length - 1]
}

/**
 * initialize PreparedDocument from HTML text
 *
 * @param text		HTML input
 * @param document	output
 */
export function prepareHTMLText(text: string, document: PreparedDocument) {
    document.clear()
    const font = new Font()
    font.set(defaultTextAttribute())

    let x = 0
    let x0 = 0, x1 = 0
    const eol = text.length
    let c = ""
    let w: number

    let line = new PreparedLine()
    document.lines.push(line)
    line.offset = 0
    line.ascent = 0
    line.descent = 0

    let fragment: TextFragment | undefined = undefined

    if (text.length === 0) {
        fragment = pushFragment(line, fragment)
        font.set(fragment.attr)
        fragment.origin = { x: 0, y: 0 }
        fragment.size.width = 0
        fragment.size.height = font.height
        fragment.offset = 0
        fragment.length = 0
        line.ascent = fragment.ascent = font.ascent
        line.descent = fragment.descent = font.descent
        line.size.height = line.ascent + line.descent
        line.size.width = 0
        return
    }

    while (x0 < eol) {
        x1 = x0
        while (x1 < eol) {
            c = text[x1]
            if (c === "<" || c === "&")
                break
            x1 = inc(text, x1)
        }
        if (x1 > x0) {
            line.ascent = Math.max(line.ascent, font.ascent)
            line.descent = Math.max(line.descent, font.descent)
            if (!fragment || fragment.offset !== NPOS) {
                fragment = pushFragment(line, fragment)
                font.set(fragment.attr)
            }
            fragment.offset = x0
            fragment.length = x1 - x0

            w = font.width(fragment2cstr(fragment, text))
            fragment.origin.x = x
            fragment.size.width = w
            fragment.size.height = font.height
            fragment.ascent = font.ascent
            fragment.descent = font.descent
            x += w
        }

        x0 = x1

        if (c === "<") {
            const tag = new Tag()
            x1 = taginc(text, x1, tag)

            if (tag.open && tag.name === "br") { // FIXME: the <br/> must be treated like a character
                if (!fragment) {
                    fragment = pushFragment(line, fragment)
                    font.set(fragment.attr)
                }
                if (fragment.offset === NPOS) {
                    fragment.offset = x0
                    fragment.length = 0
                    line.ascent = fragment.ascent = font.ascent
                    line.descent = fragment.descent = font.descent
                    fragment.size.height = font.height
                }
                line.size.width = x
                line.size.height = line.ascent + line.descent

                if (lastOf(line.fragments).length > 0 &&
                    text[lastOf(line.fragments).offset] === "&")
                {
                    fragment = pushFragment(line, fragment)
                    fragment.offset = x0
                    fragment.length = 0
                }

                const next = new PreparedLine()
                next.origin = { x: line.origin.x, y: line.origin.y + line.size.height }
                document.lines.push(next)
                line = next
                line.offset = x1
                line.ascent = 0
                line.descent = 0
                x = 0
            }

            // when a new line begins with a tag, insert an empty fragment so that
            // text can be inserted before the tag
            if (line.fragments.length === 1 && fragment?.offset === NPOS) {
                fragment = line.fragments[0]
                fragment.offset = x0
                fragment.length = 0
            }

            x0 = x1

            // FIXME: need an attr outside the line to cope with line wraps, by using a 'next fragment'
            if (line.fragments.length === 0 || lastOf(line.fragments).offset !== NPOS) {
                fragment = pushFragment(line, fragment)
                fragment.origin.x = x
            }

            fragment = lastOf(line.fragments)
            if (tag.name === "br") {
                // nothing to change
            } else
            if (tag.name === "sup") {
                if (tag.open) {
                    fragment.attr.size -= 2
                    fragment.origin.y -= 2
                    font.set(fragment.attr)
                }
                if (tag.close) {
                    fragment.attr.size += 2
                    fragment.origin.y += 2
                    font.set(fragment.attr)
                }
            } else
            if (tag.name === "i") {
                if (tag.open) {
                    fragment.attr.italic = true
                    font.set(fragment.attr)
                }
                if (tag.close) {
                    fragment.attr.italic = false
                    font.set(fragment.attr)
                }
            } else
            if (tag.name === "b") {
                if (tag.open) {
                    fragment.attr.bold = true
                    font.set(fragment.attr)
                }
                if (tag.close) {
                    fragment.attr.bold = false
                    font.set(fragment.attr)
                }
            } else
            if (tag.name === "u") {
                if (tag.open) {
                    fragment.attr.underline = true
                    font.set(fragment.attr)
                }
                if (tag.close) {
                    fragment.attr.underline = false
                    font.set(fragment.attr)
                }
            }
        } else
        if (c === "&") {
            x1 = entityinc(text, x1)

            if (!fragment || fragment.offset !== NPOS) {
                fragment = pushFragment(line, fragment)
                fragment.origin.x = x
            }
            fragment.offset = x0
            fragment.length = x1 - x0
            w = font.width(fragment2cstr(fragment, text))
            fragment.size.width += w
            fragment.size.height = font.height
            fragment.ascent = font.ascent
            fragment.descent = font.descent
            x += w
            x0 = x1
        }
    }

    if (fragment!.offset === NPOS) {
        fragment!.offset = x0
        fragment!.length = 0
        line.ascent = fragment!.ascent = font.ascent
        line.descent = fragment!.descent = font.descent
        fragment!.size.height = font.height
    }
    line.size.width = x
    line.size.height = line.ascent + line.descent

    if (lastOf(lastOf(document.lines).fragments).length > 0 &&
        text[lastOf(lastOf(document.lines).fragments).offset] === "&")
    {
        fragment = pushFragment(line, fragment)
        fragment.offset = text.length
        fragment.length = 0
        fragment.origin.x = x
        fragment.size.height = font.height
        fragment.ascent = font.ascent
        fragment.descent = font.descent
    }
}

/**
 * render the document into the SVG parent
 *
 * @param parent	the SVG element the elements are appended to
 * @param text		the HTML text
 * @param document	the prepared document of the text
 * @param xpos		cursor and selection positions
 * @param editing	when true, the selection and the cursor are rendered
 * @param offset	position of the document's origin
 * @param color		the color of the text
 */
export function renderPrepared(
    parent: SVGElement, text: string, document: PreparedDocument, xpos: number[],
    editing: boolean, offset: PointLike, color: string
) {
    for (let p = 0; p < document.lines.length; ++p) {
        const line = document.lines[p]
        const lineEnd = (p + 1 === document.lines.length) ? NPOS : document.lines[p + 1].offset

        if (editing && xpos[SELECTION_BGN] !== xpos[SELECTION_END]) {
            let s0 = 0, s1 = line.size.width
            let drawSelection = false
            // does the selection begin within this line?
            if (line.offset <= xpos[SELECTION_BGN] && xpos[SELECTION_BGN] < lineEnd) {
                drawSelection = true
                s0 = document.marker[SELECTION_BGN].pos.x
            }
            // does the selection end within this line?
            if (line.offset < xpos[SELECTION_END] && xpos[SELECTION_END] < lineEnd) {
                drawSelection = true
                s1 = document.marker[SELECTION_END].pos.x
            }
            if (!drawSelection && xpos[SELECTION_BGN] <= line.offset && lineEnd <= xpos[SELECTION_END]) {
                drawSelection = true
            }
            if (drawSelection) {
                const rect = window.document.createElementNS(SVG_NS, "rect")
                rect.setAttribute("x", String(offset.x + s0))
                rect.setAttribute("y", String(offset.y + line.origin.y))
                rect.setAttribute("width", String(s1 - s0))
                rect.setAttribute("height", String(line.size.height))
                rect.setAttribute("fill", "rgb(164,204,255)")
                parent.appendChild(rect)
            }
        }

        for (const fragment of line.fragments) {
            const str = fragment2cstr(fragment, text)
            if (str.length === 0)
                continue
            const baseline = offset.y + line.origin.y + fragment.origin.y + line.ascent
            const element = window.document.createElementNS(SVG_NS, "text")
            element.setAttribute("x", String(offset.x + fragment.origin.x))
            element.setAttribute("y", String(baseline))
            element.setAttribute("font-family", fragment.attr.face)
            element.setAttribute("font-size", `${fragment.attr.size}px`)
            element.setAttribute("font-weight", fragment.attr.bold ? "bold" : "normal")
            element.setAttribute("font-style", fragment.attr.italic ? "italic" : "normal")
            element.setAttribute("fill", color)
            element.setAttribute("style", "white-space: pre")
            if (fragment.attr.underline)
                element.setAttribute("text-decoration", "underline")
            element.textContent = str
            parent.appendChild(element)
        }
    }

    if (editing) {
        const marker = document.marker[CURSOR]
        const cy = offset.y + marker.pos.y + marker.line!.ascent - marker.fragment!.ascent
        const cursor = window.document.createElementNS(SVG_NS, "line")
        cursor.setAttribute("x1", String(offset.x + marker.pos.x))
        cursor.setAttribute("x2", String(offset.x + marker.pos.x))
        cursor.setAttribute("y1", String(cy))
        cursor.setAttribute("y2", String(cy + marker.fragment!.size.height))
        cursor.setAttribute("stroke", color)
        parent.appendChild(cursor)
    }
}

/**
 * update PreparedDocument after changes which wouldn't affect line and fragment count
 *
 * @param text		the text which had been modified
 * @param document	the prepared document data for text
 * @param offset	location in text where the modification took place
 * @param len		number of characters added/removed
 */
export function updatePrepared(text: string, document: PreparedDocument, offset: number, len: number) {
    let afterOffset = false
    let diffW = 0.0
    const font = new Font()

    for (let p = 0; p < document.lines.length; ++p) {
        const line = document.lines[p]
        if (afterOffset) {
            line.offset += len
            for (const fragment of line.fragments) {
                fragment.offset += len
            }
            continue
        }
        const textend = (p + 1 === document.lines.length) ? NPOS : document.lines[p + 1].offset
        if (line.offset <= offset && offset < textend) {
            for (const fragment of line.fragments) {
                if (afterOffset) {
                    fragment.offset += len
                    fragment.origin.x += diffW
                } else {
                    if (fragment.offset <= offset && offset <= fragment.offset + fragment.length) {
                        // entities are not edited, skip to the next fragment
                        if (fragment.length > 0 && text[fragment.offset] === "&")
                            continue
                        fragment.length += len
                        font.set(fragment.attr)
                        diffW = font.width(fragment2cstr(fragment, text)) - fragment.size.width
                        fragment.size.width += diffW
                        line.size.width += diffW
                        afterOffset = true
                    }
                }
            }
        }
    }
}

/**
 * convert the positions in xpos to document.marker
 */
export function updateMarker(text: string, document: PreparedDocument, xpos: number[]) {
    const font = new Font()
    document.marker = xpos.map(() => ({ pos: { x: 0, y: 0 } }))

    for (let pl = 0; pl < document.lines.length; ++pl) {
        const textend = (pl + 1 === document.lines.length) ? NPOS : document.lines[pl + 1].offset
        const line = document.lines[pl]

        for (let idx = 0; idx < xpos.length; ++idx) {
            const pos = xpos[idx]
            // if marker is within line
            if (line.offset <= pos && pos < textend) {
                let p = 1
                for (; p < line.fragments.length; ++p) {
                    if (pos <= line.fragments[p].offset) {
                        break
                    }
                }
                --p
                const fragment = line.fragments[p]
                font.set(fragment.attr)

                let str = fragment2cstr(fragment, text)
                if (str.length === fragment.length)
                    str = str.slice(0, pos - fragment.offset)
                document.marker[idx].pos = { x: fragment.origin.x + font.width(str), y: line.origin.y }
                document.marker[idx].line = line
                document.marker[idx].fragment = fragment
            }
        }
    }
}

/**
 * the offset of the character which is closest to x within the line
 */
export function lineToCursor(line: PreparedLine, text: string, x: number): number {
    const font = new Font()
    let offset = 0
    let found = false
    for (const fragment of line.fragments) {
        if (x < fragment.origin.x + fragment.size.width) {
            font.set(fragment.attr)
            const cstr = fragment2cstr(fragment, text)
            let i0 = 0
            let x0 = 0
            while (i0 < cstr.length) {
                const i1 = inc(cstr, i0)
                const x1 = font.width(cstr.slice(0, i1))
                const m = (x1 - x0) / 2 + x0
                if (x <= fragment.origin.x + m) {
                    offset = fragment.offset + i0
                    found = true
                    break
                }
                i0 = i1
                x0 = x1
            }
            if (found)
                break
        }
    }
    if (!found) {
        offset = lastOf(line.fragments).offset + lastOf(line.fragments).length
    }

    if (offset > 0) {
        let o0 = dec(text, offset)
        if (text[o0] === ">") {
            o0 = tagdec(text, o0)
            const tag = new Tag()
            taginc(text, o0, tag)
            if (tag.name !== "br")
                offset = o0
        }
    }

    return offset
}

/**
 * the offset of the position within the document
 */
export function positionToOffset(text: string, document: PreparedDocument, pos: PointLike): number {
    for (const line of document.lines) {
        if (line.origin.y <= pos.y && pos.y < line.origin.y + line.size.height) {
            return lineToCursor(line, text, pos.x)
        }
    }
    return 0
}

/**
 * helper function for tagtoggle
 *
 * @param text		text which would be modified
 * @param tag		style (ie. 'b' for bold) to be toggled within the selection
 * @param bgn		begin of the selection
 * @param end		end of the selection
 * @return          true when selection is not yet covered by tag
 */
export function isadd(text: string, tag: string, bgn: number, end: number): boolean {
    let x0 = 0, x1 = 0
    const eol = text.length
    let c = ""
    let inside = false

    while (x0 < end) {
        x1 = x0
        while (x1 < eol) {
            c = text[x1]
            if (c === "<")
                break
            if (bgn <= x1 && !inside) {
                return true
            }
            x1 = (c === "&") ? entityinc(text, x1) : inc(text, x1)
        }
        x0 = x1
        if (c === "<") {
            const tag0 = new Tag()
            x1 = taginc(text, x1, tag0)
            if (tag0.close) {
                if (tag0.name === tag) {
                    inside = false
                }
            } else {
                if (tag0.name === tag) {
                    inside = true
                    if (bgn < x1 - 1 && !inside) {
                        return true
                    }
                }
            }
            x0 = x1
        }
    }
    return false
}

export interface TagRange {
    bgn: number
    end: number
}

/**
 * create a list of where tags open and close
 */
export function tagrange(text: string): TagRange[] {
    const result: TagRange[] = []
    const stack: number[] = []

    let cx = 0
    while (cx < text.length) {
        const x = cx
        if (text[cx] === "&") {
            cx = entityinc(text, cx)
        } else
        if (text[cx] === "<") {
            const tag = new Tag()
            cx = taginc(text, cx, tag)
            if (tag.open) {
                stack.push(result.length)
                result.push({ bgn: x, end: NPOS })
            }
            if (tag.close) {
                const top = stack.pop()
                if (top !== undefined)
                    result[top].end = x
            }
        } else {
            cx = inc(text, cx)
        }
    }
    return result
}

/**
 * expands the selection [sb, se) to the tag 'name' if the selection touches it
 */
export function expandselection(text: string, sb: number, se: number, name: string): { sb: number, se: number } {
    let cx = 0
    let insideSince = 0
    let head: "outside" | "inside" | "outside_unused" = "outside"
    let tail: "later" | "just_passed" | "passed" = "later"

    while (cx < text.length) {
        if (cx === sb) {
            if (head !== "outside") {
                sb = insideSince
            }
        }
        if (cx === se) {
            tail = "just_passed"
        }
        const x = cx
        if (text[cx] === "<") {
            const tag = new Tag()
            cx = taginc(text, cx, tag)
            if (tag.open) {
                if (tag.name === name) {
                    if (head === "outside") {
                        insideSince = x
                    }
                    head = "inside"
                } else {
                    if (tail === "just_passed")
                        tail = "passed"
                }
            }
            if (tag.close) {
                if (tag.name === name) {
                    head = "outside_unused"
                }
            }
        } else {
            if (head === "outside_unused") {
                head = "outside"
            }
            if (head === "outside" && tail === "just_passed") {
                se = x
                tail = "passed"
            }

            if (text[cx] === "&") {
                cx = entityinc(text, cx)
            } else {
                cx = inc(text, cx)
            }
        }
    }
    if (tail === "just_passed") {
        se = cx
    }
    return { sb, se }
}

/**
 * toggles the tag 'tag' within the selection xpos[SELECTION_BGN]..xpos[SELECTION_END]
 *
 * @returns the new text, xpos is updated to the new positions
 */
export function tagtoggle(text: string, xpos: number[], tag: string): string {
    let x0 = 0
    const eol = text.length
    let c = ""

    let inside = 0 // how deep we are inside the tag to be added

    let sb = xpos[SELECTION_BGN], se = xpos[SELECTION_END]

    const add = isadd(text, tag, sb, se)

    // the algoritm following later is good at removing the onoff related tags
    // when the selection encloses the largest possible area to be within tag.
    // so the following function expands sb and se
    if (add) {
        ({ sb, se } = expandselection(text, sb, se, tag))
    }

    // to handle the onoff related tags we need to know where start tags and
    // their respective end tags are
    const tagranges = tagrange(text)

    let out = ""
    const pos = xpos.slice()

    while (x0 < eol) {

        for (let i = 0; i < xpos.length; ++i) {
            if (xpos[i] === x0) {
                if (pos[i] !== out.length) {
                    pos[i] = out.length
                }
            }
        }

        c = text[x0]
        if (sb === x0) {
            if (add) {
                if (!inside) {
                    out += `<${tag}>`
                }
                ++inside
            } else {
                --inside
                if (!inside) {
                    out += `</${tag}>`
                }
            }
        }

        if (se === x0) {
            if (add) {
                --inside
                if (!inside) {
                    out += `</${tag}>`
                }
            } else {
                if (!inside) {
                    if (c === "<") {
                        const tag1 = new Tag()
                        const tmp = taginc(text, x0, tag1)
                        if (tag1.close && tag1.name === tag) {
                            // the tag to be removed ended at end of selection, don't reopen it and skip close
                            x0 = tmp
                            continue
                        }
                    }
                    out += `<${tag}>`
                }
                ++inside
            }
        }

        // copy entity
        if (c === "&") {
            const x2 = entityinc(text, x0)
            out += text.slice(x0, x2)
            x0 = x2
            continue
        }

        // copy single character
        if (c !== "<") {
            const x2 = inc(text, x0)
            out += text.slice(x0, x2)
            x0 = x2
            continue
        }

        // handle tag
        const insideSel = sb <= x0 && x0 < se
        const tag0 = new Tag()
        const x1 = taginc(text, x0, tag0)

        let onoff = false
        if (add && insideSel) {
            if (tag0.open && !tag0.close && tag0.name !== tag) {
                for (const a of tagranges) {
                    if (a.bgn === x0) {
                        if (a.end > se) {
                            onoff = true
                        }
                    }
                }
            }
            if (!tag0.open && tag0.close && tag0.name !== tag) {
                for (const a of tagranges) {
                    if (a.end === x0) {
                        if (a.bgn < sb) {
                            onoff = true
                        }
                    }
                }
            }
        }

        if (!add && !insideSel) {
            if (tag0.open && !tag0.close && tag0.name !== tag) {
                for (const a of tagranges) {
                    if (a.bgn === x0) {
                        if (a.end > sb && a.bgn < se) {
                            onoff = true
                        }
                        break
                    }
                }
            }
            if (!tag0.open && tag0.close && tag0.name !== tag) {
                for (const a of tagranges) {
                    if (a.end === x0) {
                        if (a.bgn < se && a.end > sb) {
                            onoff = true
                        }
                        break
                    }
                }
            }
        }

        if (onoff && inside) {
            out += `</${tag}>`
        }

        // outside selection
        if (!tag0.open && tag0.close && tag0.name === tag) {
            --inside
            if (!inside) {
                out += tag0.str()
            }
        } else
        if (tag0.open && !tag0.close && tag0.name === tag) {
            if (!inside) {
                out += tag0.str()
            }
            ++inside
        } else {
            out += tag0.str()
        }

        if (onoff && inside) {
            out += `<${tag}>`
        }

        x0 = x1
    }

    // still inside? don't
    if (inside === 1) {
        out += `</${tag}>`
    }

    for (let i = 0; i < xpos.length; ++i) {
        if (xpos[i] === text.length) {
            pos[i] = out.length
        }
    }

    for (let i = 0; i < xpos.length; ++i) {
        xpos[i] = pos[i]
    }

    return out
}

function insertAt(text: string, pos: number, str: string): string {
    return text.slice(0, pos) + str + text.slice(pos)
}

/**
 * insert str at cursor and move the cursor forward
 *
 * @returns the new text
 */
export function textInsert(text: string, document: PreparedDocument, xpos: number[], str: string): string {
    let pos = xpos[CURSOR]
    if (pos > text.length) {
        pos = text.length
    } else
    if (pos === 0 && text.length > 0) {
        const line = document.marker[CURSOR].line!
        if (line.fragments[0].length === 0) {
            // insert at head, and head is an empty fragment (tag)
            if (line.fragments.length === 1) {
                // just empty text: test case "<br/>Hi"
                pos = line.fragments[0].offset
            } else {
                // a tag, skip it: test cae "<b>Hi</b>"
                pos = line.fragments[1].offset
            }
        } else {
            // text: test case "Hi"
            pos = line.fragments[0].offset
        }
    }

    // when inserting between entities, we need a new fragment
    if (pos < text.length && text[pos] === "&") {
        text = insertAt(text, pos, str)
        prepareHTMLText(text, document)
        xpos[CURSOR] = xmlinc(text, xpos[CURSOR])
        updateMarker(text, document, xpos)
        return text
    }

    text = insertAt(text, pos, str)
    updatePrepared(text, document, pos, str.length)
    xpos[CURSOR] = xmlinc(text, xpos[CURSOR])
    updateMarker(text, document, xpos)
    return text
}

/**
 * delete the character at cursor
 *
 * @returns the new text
 */
export function textDelete(text: string, document: PreparedDocument, xpos: number[]): string {
    // FIXME: selection

    let pos = xpos[CURSOR]
    if (pos >= text.length)
        return text

    let fragmentChanged = false

    const tag = new Tag()
    while (text[pos] === "<") {
        const oldPos = pos
        pos = taginc(text, pos, tag)
        if (tag.open && tag.close) {
            pos = oldPos
            fragmentChanged = true
            break
        }
    }
    if (pos >= text.length)
        return text

    if (text[pos] === "&")
        fragmentChanged = true

    const p = xmlinc(text, pos)
    const len = p - pos
    text = text.slice(0, pos) + text.slice(p)

    while (pos >= 2 && pos + 1 < text.length &&
        text[pos - 2] !== "/" &&
        text[pos - 1] === ">" &&
        text[pos] === "<" && text[pos + 1] === "/")
    {
        const bgn0 = tagdec(text, pos - 1)
        if (text[bgn0 + 1] === "/")
            break

        const end = taginc(text, pos)
        text = text.slice(0, bgn0) + text.slice(end)

        pos = bgn0
        fragmentChanged = true
    }
    if (text[pos] === "&")
        fragmentChanged = true

    if (fragmentChanged) {
        prepareHTMLText(text, document)
    } else {
        updatePrepared(text, document, pos, -len)
    }
    updateMarker(text, document, xpos)
    return text
}

const ENTITIES: Record<string, string> = {
    "&gt;": ">", "&lt;": "<", "&amp;": "&", "&times;": "×", "&quot;": "\"", "&nbsp;": "\u00a0"
}

function escapeText(text: string): string {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** the tag names which are open at position cx */
export function openTagsAt(text: string, cx: number): string[] {
    const stack: string[] = []
    let i = 0
    while (i < cx) {
        if (text[i] === "<") {
            const tag = new Tag()
            i = taginc(text, i, tag)
            applyTag(stack, tag)
        } else
        if (text[i] === "&") {
            i = entityinc(text, i)
        } else {
            i = inc(text, i)
        }
    }
    return stack
}

function applyTag(stack: string[], tag: Tag) {
    if (tag.open && tag.close)
        return // self-closing
    if (tag.open) {
        stack.push(tag.name)
    } else
    if (tag.close) {
        const idx = stack.lastIndexOf(tag.name)
        if (idx >= 0)
            stack.splice(idx, 1)
    }
}

/**
 * the HTML of the selection [sb, se) which is valid on its own: tags which are open at sb
 * are opened and tags which are still open at se are closed
 */
export function selectedHTML(text: string, sb: number, se: number): string {
    const stack = openTagsAt(text, sb)
    let out = stack.map((name) => `<${name}>`).join("")
    let i = sb
    while (i < se) {
        if (text[i] === "<") {
            const tag = new Tag()
            const next = taginc(text, i, tag)
            out += text.slice(i, next)
            applyTag(stack, tag)
            i = next
        } else {
            const next = text[i] === "&" ? entityinc(text, i) : inc(text, i)
            out += text.slice(i, next)
            i = next
        }
    }
    for (let k = stack.length - 1; k >= 0; --k) {
        out += `</${stack[k]}>`
    }
    return out
}

/** the visible text of the selection [sb, se) with line breaks as '\n' */
export function selectedPlainText(text: string, sb: number, se: number): string {
    let out = ""
    let i = sb
    while (i < se) {
        if (text[i] === "<") {
            const tag = new Tag()
            i = taginc(text, i, tag)
            if (tag.name === "br")
                out += "\n"
        } else
        if (text[i] === "&") {
            const next = entityinc(text, i)
            const entity = text.slice(i, next)
            out += ENTITIES[entity] ?? entity
            i = next
        } else {
            const next = inc(text, i)
            out += text.slice(i, next)
            i = next
        }
    }
    return out
}

/**
 * removes the visible characters of the selection [sb, se) and keeps the tags
 */
export function deleteSelection(text: string, sb: number, se: number): string {
    let out = ""
    let i = 0
    while (i < text.length) {
        const next = text[i] === "<" ? taginc(text, i)
            : text[i] === "&" ? entityinc(text, i)
            : inc(text, i)
        if (text[i] === "<" || i < sb || i >= se)
            out += text.slice(i, next)
        i = next
    }
    return out
}

/**
 * the markup for plain text: characters are escaped and line breaks become <br/>
 */
export function plainToMarkup(plain: string): string {
    return escapeText(plain).replace(/\r\n?|\n/g, "<br/>")
}

const FORMAT_TAGS: Record<string, string> = { b: "b", strong: "b", i: "i", em: "i", u: "u", sup: "sup" }
const BLOCK_TAGS = new Set(["p", "div", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "tr"])

/**
 * the markup for HTML from the clipboard, only the tags of the word processor are kept
 */
export function htmlToMarkup(html: string): string {
    const doc = new DOMParser().parseFromString(html, "text/html")
    let out = ""
    const lineBreak = () => {
        if (out.length > 0 && !out.endsWith("<br/>"))
            out += "<br/>"
    }
    const walk = (node: Node) => {
        for (const child of Array.from(node.childNodes)) {
            if (child.nodeType === Node.TEXT_NODE) {
                out += escapeText(child.textContent ?? "").replace(/\s+/g, " ")
            } else
            if (child.nodeType === Node.ELEMENT_NODE) {
                const name = (child as Element).tagName.toLowerCase()
                if (name === "script" || name === "style")
                    continue
                if (name === "br") {
                    out += "<br/>"
                } else
                if (FORMAT_TAGS[name]) {
                    out += `<${FORMAT_TAGS[name]}>`
                    walk(child)
                    out += `</${FORMAT_TAGS[name]}>`
                } else
                if (BLOCK_TAGS.has(name)) {
                    lineBreak()
                    walk(child)
                    lineBreak()
                } else {
                    walk(child)
                }
            }
        }
    }
    walk(doc.body)
    return out.replace(/(<br\/>)+$/, "")
}

export interface WordProcessorKey {
    key: string
    shift?: boolean
    control?: boolean
}

export interface WordProcessorPointer {
    type: "down" | "move" | "up"
    pos: PointLike
    leftButton: boolean
}

/**
 * the text, its prepared document and the cursor and selection positions
 */
export class WordProcessor {
    text = ""
    xpos: number[] = [0, 0, 0]
    document = new PreparedDocument()

    updown = false // 'true' when moving the cursor up and down
    updownX = 0 // the x position while moving up and down

    init(text: string) {
        this.text = text
        this.xpos = [0, 0, 0]
        prepareHTMLText(this.text, this.document)
        updateMarker(this.text, this.document, this.xpos)
    }

    render(parent: SVGElement, offset: PointLike, color: string, editing = false) {
        renderPrepared(parent, this.text, this.document, this.xpos, editing, offset, color)
    }

    keyDown(event: WordProcessorKey): boolean {
        const { key } = event

        // return on deadkeys
        if (key === "Shift" || key === "Control")
            return false

        if (event.control) {
            switch (key.toLowerCase()) {
                case "b":
                    this.toggle("b")
                    break
                case "u":
                    this.toggle("u")
                    break
                case "i":
                    this.toggle("i")
                    break
                default:
                    return false
            }
            return true
        }

        const str = key.length === 1 ? key : ""
        let move = false
        const oldcursor = this.xpos[CURSOR]
        let sb = this.xpos[SELECTION_BGN]
        let se = this.xpos[SELECTION_END]

        if (event.shift) {
            if (sb === se) {
                // start a new selection
                sb = se = oldcursor
            }
        } else {
            // clear an old selection
            this.xpos[SELECTION_BGN] = this.xpos[SELECTION_END] = 0
        }

        // FIXME?: we might want to set updown to false in more cases
        switch (key) {
            case "ArrowRight": {
                move = true
                this.updown = false
                const oldpos = this.xpos[CURSOR]
                if (this.xpos[CURSOR] < this.text.length)
                    this.xpos[CURSOR] = xmlinc(this.text, this.xpos[CURSOR])
                if (this.xpos[CURSOR] > this.text.length)
                    this.xpos[CURSOR] = oldpos
            } break
            case "ArrowLeft":
                this.updown = false
                move = true
                if (this.xpos[CURSOR] > 0)
                    this.xpos[CURSOR] = xmldec(this.text, this.xpos[CURSOR])
                break
            case "ArrowDown": {
                if (!this.updown) {
                    this.updown = true
                    this.updownX = this.document.marker[CURSOR].pos.x
                }
                const line = this.document.lineAfter(this.document.marker[CURSOR].line)
                if (!line)
                    return false
                this.xpos[CURSOR] = lineToCursor(line, this.text, this.updownX)
                move = true
            } break
            case "ArrowUp": {
                if (!this.updown) {
                    this.updown = true
                    this.updownX = this.document.marker[CURSOR].pos.x
                }
                const line = this.document.lineBefore(this.document.marker[CURSOR].line!)
                if (!line)
                    return false
                this.xpos[CURSOR] = lineToCursor(line, this.text, this.updownX)
                move = true
            } break
            case "Backspace":
                if (this.xpos[CURSOR] <= 0)
                    return false
                this.xpos[CURSOR] = xmldec(this.text, this.xpos[CURSOR])
            // falls through to delete the character at the cursor
            case "Delete": {
                if (this.xpos[CURSOR] >= this.text.length)
                    return false
                this.text = textDelete(this.text, this.document, this.xpos)
                return true
            }
            case "Enter": {
                this.text = insertAt(this.text, this.xpos[CURSOR], "<br/>")
                this.xpos[CURSOR] = xmlinc(this.text, this.xpos[CURSOR])
                prepareHTMLText(this.text, this.document)
                updateMarker(this.text, this.document, this.xpos)
                return true
            }
            case "Home":
                this.xpos[CURSOR] = this.document.marker[CURSOR].line!.offset
                move = true
                break
            case "End": {
                const fragments = this.document.marker[CURSOR].line!.fragments
                let f = lastOf(fragments)
                this.xpos[CURSOR] = f.offset + f.length
                if (this.xpos[CURSOR] === this.text.length &&
                    f.length === 0 &&
                    fragments.length > 1)
                {
                    f = fragments[fragments.length - 2]
                    this.xpos[CURSOR] = f.offset + f.length
                }
                move = true
            } break
            default:
                if (str === "")
                    return false
                this.updown = false
        }

        if (!move) {
            if (str === "&") {
                this.text = insertAt(this.text, this.xpos[CURSOR], "&amp;")
                this.xpos[CURSOR] = xmlinc(this.text, this.xpos[CURSOR])
                prepareHTMLText(this.text, this.document)
                updateMarker(this.text, this.document, this.xpos)
                return true
            } else
            if (str === "<") {
                this.text = insertAt(this.text, this.xpos[CURSOR], "&lt;")
                this.xpos[CURSOR] = xmlinc(this.text, this.xpos[CURSOR])
                prepareHTMLText(this.text, this.document)
                updateMarker(this.text, this.document, this.xpos)
                return true
            } else
            if (str === ">") {
                this.text = insertAt(this.text, this.xpos[CURSOR], "&gt;")
                this.xpos[CURSOR] = xmlinc(this.text, this.xpos[CURSOR])
                prepareHTMLText(this.text, this.document)
                updateMarker(this.text, this.document, this.xpos)
                return true
            }
            this.text = textInsert(this.text, this.document, this.xpos, str)
            return true
        }

        if (event.shift && move) {
            // adjust selection
            if (sb === oldcursor)
                sb = this.xpos[CURSOR]
            else
                se = this.xpos[CURSOR]
            if (sb > se) {
                [sb, se] = [se, sb]
            }
            this.xpos[SELECTION_BGN] = sb
            this.xpos[SELECTION_END] = se
        }

        updateMarker(this.text, this.document, this.xpos)
        return true
    }

    mouseEvent(event: WordProcessorPointer): boolean {
        switch (event.type) {
            case "down":
                this.xpos[CURSOR] = this.xpos[SELECTION_BGN] = this.xpos[SELECTION_END] =
                    positionToOffset(this.text, this.document, event.pos)
                break
            case "move":
                if (event.leftButton) {
                    let sb = this.xpos[CURSOR]
                    let se = positionToOffset(this.text, this.document, event.pos)
                    if (sb > se) {
                        [sb, se] = [se, sb]
                    }
                    this.xpos[SELECTION_BGN] = sb
                    this.xpos[SELECTION_END] = se
                }
                break
            case "up":
                break
            default:
                return false
        }
        updateMarker(this.text, this.document, this.xpos)
        return true
    }

    hasSelection(): boolean {
        return this.xpos[SELECTION_BGN] !== this.xpos[SELECTION_END]
    }

    copySelection(): { plain: string, html: string } | undefined {
        if (!this.hasSelection())
            return undefined
        const sb = Math.min(this.xpos[SELECTION_BGN], this.xpos[SELECTION_END])
        const se = Math.max(this.xpos[SELECTION_BGN], this.xpos[SELECTION_END])
        return { plain: selectedPlainText(this.text, sb, se), html: selectedHTML(this.text, sb, se) }
    }

    cutSelection(): { plain: string, html: string } | undefined {
        const copied = this.copySelection()
        if (copied === undefined)
            return undefined
        this.deleteSelectionText()
        updateMarker(this.text, this.document, this.xpos)
        return copied
    }

    /**
     * inserts the HTML from the clipboard, or the plain text when there is no HTML
     *
     * @returns false when there was nothing to insert
     */
    pasteData(data: { plain?: string, html?: string }): boolean {
        const markup = data.html ? htmlToMarkup(data.html) : ""
        if (markup.length > 0) {
            this.insertMarkup(markup)
            return true
        }
        if (data.plain) {
            this.insertMarkup(plainToMarkup(data.plain))
            return true
        }
        return false
    }

    private deleteSelectionText() {
        const sb = Math.min(this.xpos[SELECTION_BGN], this.xpos[SELECTION_END])
        const se = Math.max(this.xpos[SELECTION_BGN], this.xpos[SELECTION_END])
        this.text = deleteSelection(this.text, sb, se)
        this.xpos[CURSOR] = this.xpos[SELECTION_BGN] = this.xpos[SELECTION_END] = sb
        prepareHTMLText(this.text, this.document)
    }

    // the markup may add line breaks and fragments, so the document is prepared from scratch
    private insertMarkup(markup: string) {
        if (this.hasSelection())
            this.deleteSelectionText()
        const pos = this.xpos[CURSOR]
        this.text = insertAt(this.text, pos, markup)
        this.xpos[CURSOR] = this.xpos[SELECTION_BGN] = this.xpos[SELECTION_END] = pos + markup.length
        prepareHTMLText(this.text, this.document)
        updateMarker(this.text, this.document, this.xpos)
    }

    private toggle(tag: string) {
        this.text = tagtoggle(this.text, this.xpos, tag)
        prepareHTMLText(this.text, this.document)
        updateMarker(this.text, this.document, this.xpos)
    }
}
