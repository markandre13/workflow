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

import { linepoint } from "shared/geometry"
import { Rectangle } from "shared/geometry/Rectangle"
import { PointLike } from "shared/geometry/Point"
import { Matrix } from "shared/geometry/Matrix"
import { AbstractPath } from "./AbstractPath"
import { NearestPoint2Segment } from "shared/geometry/NearestPoint2Segment"
import { curveBounds } from "shared/geometry/curveBounds"
import { pointPlusSize } from "shared/geometry"
import { pointInPath } from "shared/geometry/pointInPath"
import { nearestPointOnCurve } from "shared/geometry/nearestPointOnCurve"
import { NearestPoint2Path } from "shared/geometry/NearestPoint2Path"

interface CloseSegment {
    type: 'Z'
    values: undefined
}

interface DrawSegment {
    type: 'M' | 'L' | 'C'
    values: number[]
}

type Segment = DrawSegment | CloseSegment

export class Path extends AbstractPath {
    data: Array<Segment>
    constructor()
    constructor(path: Path)
    constructor(path: Array<PointLike>)
    constructor(path?: Path | Array<PointLike>) {
        super()
        this.data = []
        if (path instanceof Array) {
            this.data.push({ type: 'M', values: [path[0].x, path[0].y] })
            for (let i = 1; i < path.length; ++i) {
                this.data.push({ type: 'L', values: [path[i].x, path[i].y] })
            }
            this.data.push({ type: 'Z', values: undefined })
        }
        else if (path instanceof Path) {
            for (let entry of path.data) {
                switch (entry.type) {
                    case "M":
                        this.data.push({ type: 'M', values: [entry.values![0], entry.values![1]] })
                        break
                    case "L":
                        this.data.push({ type: 'L', values: [entry.values[0], entry.values[1]] })
                        break
                    case "C":
                        this.data.push({ type: 'C', values: [entry.values[0], entry.values[1], entry.values[2], entry.values[3], entry.values[4], entry.values[5]] })
                        break
                    case "Z":
                        this.data.push({ type: 'Z', values: undefined })
                        break
                }
            }
        }
    }
    clone(): AbstractPath {
        return new Path(this)
    }
    override toString() {
        let text = ""
        for (let seg of this.data) {
            switch (seg.type) {
                case 'M':
                    text += `M ${seg.values[0]} ${seg.values[1]} `
                    break
                case 'L':
                    text += `L ${seg.values[0]} ${seg.values[1]} `
                    break
                case 'C':
                    text += `C ${seg.values[0]} ${seg.values[1]} ${seg.values[2]} ${seg.values[3]} ${seg.values[4]} ${seg.values[5]} `
                    break
                case 'Z':
                    text += `Z `
                    break
            }
        }
        return text.substring(0, text.length - 1)
    }

    clear(): Path {
        this.data = []
        return this
    }
    empty(): boolean {
        return this.data.length == 0
    }
    contains(point: PointLike): boolean {
        return pointInPath(this, point)
    }

    distance(point: PointLike) {
        const nearestPoint = this.pointNear(point)
        return nearestPoint ? nearestPoint.distance : Number.POSITIVE_INFINITY
    }
    pointNear(point: PointLike): NearestPoint2Path | undefined {
        // console.log(`Path.distance()`)
        let startPoint!: PointLike, p0!: PointLike, p1!: PointLike,
            nearestPoint: NearestPoint2Segment,
            minDist = Number.MAX_VALUE, minSegment: number | undefined, minNearestPoint: NearestPoint2Segment
        let segment = -1
        for (const entry of this.data) {
            ++segment
            // console.log(`  type = ${entry.type}`)
            switch (entry.type) {
                case "M":
                    startPoint = p1 = { x: entry.values[0], y: entry.values[1] }
                    break
                case "L":
                    p0 = p1
                    p1 = { x: entry.values[0], y: entry.values[1] }
                    nearestPoint = linepoint(point, p0, p1)
                    if (nearestPoint.distance < minDist) {
                        minNearestPoint = nearestPoint
                        minSegment = segment
                        minDist = nearestPoint.distance
                    }
                    break
                case "C":
                    p0 = p1
                    p1 = { x: entry.values[4], y: entry.values[5] }
                    nearestPoint = nearestPointOnCurve(
                        point, [
                        p0,
                        { x: entry.values[0], y: entry.values[1] },
                        { x: entry.values[2], y: entry.values[3] },
                        p1
                    ])
                    if (nearestPoint.distance < minDist) {
                        minNearestPoint = nearestPoint
                        minSegment = segment
                        minDist = nearestPoint.distance
                    }
                    break
                case "Z":
                    nearestPoint = linepoint(point, p1, startPoint)
                    if (nearestPoint.distance < minDist) {
                        minNearestPoint = nearestPoint
                        minSegment = segment
                        minDist = nearestPoint.distance
                    }
                    p1 = startPoint
                    break
            }
        }
        if (minSegment === undefined) {
            return undefined
        }
        return {
            segment: minSegment,
            ...minNearestPoint!
        }
    }

    /**
     * direction (not normalized) of the path at factor u on segment
     */
    tangentAt(segmentIndex: number, u: number): PointLike {
        let startPoint!: PointLike, p1!: PointLike
        for (let i = 0; i <= segmentIndex; ++i) {
            const entry = this.data[i]
            const p0 = p1
            switch (entry.type) {
                case "M":
                    startPoint = p1 = { x: entry.values[0], y: entry.values[1] }
                    break
                case "L":
                    p1 = { x: entry.values[0], y: entry.values[1] }
                    if (i === segmentIndex)
                        return { x: p1.x - p0.x, y: p1.y - p0.y }
                    break
                case "C": {
                    const c1 = { x: entry.values[0], y: entry.values[1] }
                    const c2 = { x: entry.values[2], y: entry.values[3] }
                    p1 = { x: entry.values[4], y: entry.values[5] }
                    if (i === segmentIndex) {
                        const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u
                        return {
                            x: a * (c1.x - p0.x) + b * (c2.x - c1.x) + c * (p1.x - c2.x),
                            y: a * (c1.y - p0.y) + b * (c2.y - c1.y) + c * (p1.y - c2.y)
                        }
                    }
                } break
                case "Z":
                    if (i === segmentIndex)
                        return { x: startPoint.x - p1.x, y: startPoint.y - p1.y }
                    p1 = startPoint
                    break
            }
        }
        return { x: 0, y: 0 }
    }

    // relativeMove
    // relativeLine
    // relativeCurve
    // append(path)
    transform(matrix: Matrix): Path {
        for (let segment of this.data) {
            switch (segment.type) {
                case 'M':
                case 'L':
                    segment.values = matrix.transformArrayPoint(segment.values as [number, number])
                    break
                case 'C': {
                    let pt = matrix.transformArrayPoint([segment.values[0], segment.values[1]])
                    segment.values[0] = pt[0]
                    segment.values[1] = pt[1]
                    pt = matrix.transformArrayPoint([segment.values[2], segment.values[3]])
                    segment.values[2] = pt[0]
                    segment.values[3] = pt[1]
                    pt = matrix.transformArrayPoint([segment.values[4], segment.values[5]])
                    segment.values[4] = pt[0]
                    segment.values[5] = pt[1]
                } break
            }
        }
        return this
    }
    move(point: PointLike): Path
    move(x: number, y: number): Path
    move(pointOrX: PointLike | number, Y?: number): Path {
        if (typeof pointOrX === "object")
            this.data.push({ type: 'M', values: [pointOrX.x, pointOrX.y] })
        else
            this.data.push({ type: 'M', values: [pointOrX, Y!] })
        return this
    }
    line(point: PointLike): Path
    line(x: number, y: number): Path
    line(pointOrX: PointLike | number, Y?: number): Path {
        if (typeof pointOrX === "object")
            this.data.push({ type: 'L', values: [pointOrX.x, pointOrX.y] })
        else
            this.data.push({ type: 'L', values: [pointOrX, Y!] })
        return this
    }
    curve(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): Path
    curve(p0: PointLike, p1: PointLike, p2: PointLike): Path
    curve(p0OrX0: PointLike | number, p1OrY0: PointLike | number, p2OrX1: PointLike | number, Y1?: number, X2?: number, Y2?: number): Path {
        if (typeof p0OrX0 === "object" &&
            typeof p1OrY0 === "object" &&
            typeof p2OrX1 === "object") {
            this.data.push({
                type: 'C', values: [p0OrX0.x, p0OrX0.y,
                p1OrY0.x, p1OrY0.y,
                p2OrX1.x, p2OrX1.y]
            })
        }
        else if (
            typeof p0OrX0 === "number" &&
            typeof p1OrY0 === "number" &&
            typeof p2OrX1 === "number") {
            this.data.push({ type: 'C', values: [p0OrX0, p1OrY0, p2OrX1, Y1!, X2!, Y2!] })
        } else {
            throw Error(`yikes: curve(${p0OrX0}, ${p1OrY0},${p2OrX1}, ${Y1}, ${X2}, ${Y2})`)
        }
        return this
    }
    close(): Path {
        this.data.push({ type: 'Z', values: undefined })
        return this
    }
    appendRect(rectangle: any): Path {
        this.move(rectangle.origin)
        this.line(rectangle.origin.x + rectangle.size.width, rectangle.origin.y)
        this.line(rectangle.origin.x + rectangle.size.width, rectangle.origin.y + rectangle.size.height)
        this.line(rectangle.origin.x, rectangle.origin.y + rectangle.size.height)
        this.close()
        return this
    }
    appendCircle(rectangle: any): Path {
        // Michael Goldapp, "Approximation of circular arcs by cubic polynomials", Computer Aided Geometric Design (#8 1991 pp.227-238) Tor Dokken
        // Morten Daehlen, "Good Approximations of circles by curvature-continuous Bezier curves" Computer Aided Geometric Design (#7 1990 pp. 33-41).
        // error is about 0.0273% of the circles radius
        // n := 4 segments, f := (4/3)*tan(pi/(2n))
        let f = 0.552284749831
        let rx = 0.5 * rectangle.size.width, ry = 0.5 * rectangle.size.height, cx = rectangle.origin.x + rx, cy = rectangle.origin.y + ry
        this.move({ x: cx, y: cy - ry })
        this.curve({ x: cx + rx * f, y: cy - ry }, { x: cx + rx, y: cy - ry * f }, { x: cx + rx, y: cy })
        this.curve({ x: cx + rx, y: cy + ry * f }, { x: cx + rx * f, y: cy + ry }, { x: cx, y: cy + ry })
        this.curve({ x: cx - rx * f, y: cy + ry }, { x: cx - rx, y: cy + ry * f }, { x: cx - rx, y: cy })
        this.curve({ x: cx - rx, y: cy - ry * f }, { x: cx - rx * f, y: cy - ry }, { x: cx, y: cy - ry })
        this.close()
        return this
    }
    override bounds(): Rectangle {
        let isFirstPoint = true
        let previousPoint!: PointLike
        let rectangle = new Rectangle()
        for (let segment of this.data) {
            switch (segment.type) {
                case 'M':
                    previousPoint = { x: segment.values[0], y: segment.values[1] }
                    if (isFirstPoint) {
                        rectangle.origin.x = segment.values[0]
                        rectangle.origin.y = segment.values[1]
                        isFirstPoint = false
                    } else {
                        rectangle.expandByPoint(previousPoint)
                    }
                    break
                case 'L':
                    previousPoint = { x: segment.values[0], y: segment.values[1] }
                    rectangle.expandByPoint(previousPoint)
                    break
                case 'C': {
                    const nextPoint = { x: segment.values[4], y: segment.values[5] }
                    const bounds = curveBounds([
                        previousPoint,
                        { x: segment.values[0], y: segment.values[1] },
                        { x: segment.values[2], y: segment.values[3] },
                        nextPoint
                    ])
                    rectangle.expandByPoint(bounds.origin)
                    rectangle.expandByPoint(pointPlusSize(bounds.origin, bounds.size))
                    previousPoint = nextPoint
                } break
            }
        }
        return rectangle
    }

    createSVG(stroke = "#000", strokeWidth = 1, fill = "none"): SVGPathElement {
        let svg = document.createElementNS("http://www.w3.org/2000/svg", "path")
        svg.setAttributeNS("", "d", this.toString())
        svg.setAttributeNS("", "stroke-width", String(strokeWidth))
        svg.setAttributeNS("", "stroke", stroke)
        svg.setAttributeNS("", "fill", fill)
        return svg
    }

    updateSVG(svg?: SVGPathElement): SVGPathElement {
        if (!svg)
            svg = document.createElementNS("http://www.w3.org/2000/svg", "path")
        // let svgPath = svg as SVGPathElement
        // svgPath.setPathData(this.data)
        svg.setAttributeNS("", "d", this.toString())
        return svg
    }
}
