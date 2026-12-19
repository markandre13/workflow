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

import { Rectangle } from "shared/geometry/Rectangle"
import { PointLike } from "shared/geometry/Point"
import { Matrix } from "shared/geometry/Matrix"
import { mirrorPoint } from "shared/geometry"
import { AbstractPath, Path } from "../paths"
import { Shape } from "./Shape"
import { shape, StrokeEndType, AttributeType } from "shared/workflow"
import * as valuetype from "shared/workflow_valuetype"
import * as value from "shared/workflow_value"
import { arrow2path } from "client/view/pages/arrow2path"
import { parseColor, rgbaToString } from "client/utils/color"
const AnchorType = shape.AnchorType

export class PathShape extends Shape implements valuetype.shape.Path {
    types!: shape.AnchorType[]
    values!: number[]
    constructor(init?: Partial<PathShape>) {
        if (init instanceof Path) {
            super()
            value.shape.initPath(this)
        } else {
            super(init)
            value.shape.initPath(this, init)
        }
        this.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#000")!)
    }
    isClosed() {
        return this.types.includes(AnchorType.CLOSE)
    }

    clone(): PathShape {
        const path = new PathShape()
        path.types = [...this.types]
        path.values = [...this.values]
        return path
    }

    /**
     * number of numbers needed to encode segment number idxType
     */
    lengthOfSegment(idxType: number): number {
        return this.lengthOfType(this.types[idxType])
    }

    /**
     * number of numbers needed to encode segment of type type
     */
    public lengthOfType(type: shape.AnchorType) {
        switch (type) {
            case AnchorType.ANCHOR_EDGE:
                return 2
            case AnchorType.ANCHOR_EDGE_ANGLE:
            case AnchorType.ANCHOR_ANGLE_EDGE:
            case AnchorType.ANCHOR_SYMMETRIC:
                return 4
            case AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
            case AnchorType.ANCHOR_ANGLE_ANGLE:
                return 6
            case AnchorType.CLOSE:
                return 0
        }
    }

    /**
     * screen position of anchor with type at idxType and values at idxValue
     */
    getAnchorPos(idxType: number, idxValue: number): PointLike {
        switch (this.types[idxType]) {
            case AnchorType.ANCHOR_EDGE:
            case AnchorType.ANCHOR_EDGE_ANGLE:
                return { x: this.values[idxValue], y: this.values[idxValue + 1] }
            case AnchorType.ANCHOR_ANGLE_EDGE:
            case AnchorType.ANCHOR_SYMMETRIC:
            case AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
            case AnchorType.ANCHOR_ANGLE_ANGLE:
                return { x: this.values[idxValue + 2], y: this.values[idxValue + 3] }
            case AnchorType.CLOSE:
                throw Error(`anchor type CLOSE has no position to get`)
        }
    }

    insertAnchorNear(pt: PointLike) {

        const path = this.getPath()
        const r = path.pointNear(pt)
        if (r === undefined) {
            return
        }
        if (r.segment === 0) {
            throw Error('yikes')
        }

        // convert Path's segment to PathShapes idxType and idxValue with 
        // 0 indicating the start of the segment and 1 the end of the segment
        const idxType0 = r.segment-1
        let idxValue0 = 0
        for(let i=0; i<idxType0; ++i) {
            idxValue0 += this.lengthOfType(this.types[i])
        }

        const idxType1 = r.segment
        const idxValue1 = idxValue0 + this.lengthOfType(idxType0)

        const type0 = this.types[idxType0]
        const type1 = this.types[idxType1]

        // when both sides of the segment are edges, the segment is a line
        // insert a single point
        if (
            (type0 === AnchorType.ANCHOR_EDGE || type0 == AnchorType.ANCHOR_ANGLE_EDGE)
            &&
            (type1 === AnchorType.ANCHOR_EDGE || type1 == AnchorType.ANCHOR_EDGE_ANGLE)
        ) {
            // FIXME: positions!!!
            this.types.splice(1, 0, AnchorType.ANCHOR_EDGE)
            this.values.splice(4, 0, r.point.x, r.point.y)
        }

        // extract the segment found in PathShape into a cubic bezier
        const bezier: PointLike[] = []
        switch (type0) {
            case AnchorType.ANCHOR_EDGE_ANGLE:
                bezier.push(
                    { x: this.values[idxValue0+0], y: this.values[idxValue0+1] },
                    { x: this.values[idxValue0+2], y: this.values[idxValue0+3] },
                )
                break
            default:
                throw Error(`yikes: get segment ${r.segment} 1st anchor has unsupported type ${AnchorType[this.types[r.segment]]}`)
        }
        switch (type1) {
            case AnchorType.ANCHOR_ANGLE_EDGE:
                bezier.push(
                    { x: this.values[idxValue1+0], y: this.values[idxValue1+1] },
                    { x: this.values[idxValue1+2], y: this.values[idxValue1+3] },
                )
                break
            default:
                throw Error(`yikes: get segment ${r.segment} 2nd anchor has unsupported type ${AnchorType[this.types[r.segment]]}`)
        }

        // divide bezier with De Casteljau's algorithm 3x to get new points
        const u = r.u
        const x0 = u * (bezier[1].x - bezier[0].x) + bezier[0].x
        const y0 = u * (bezier[1].y - bezier[0].y) + bezier[0].y
        const x1 = u * (bezier[2].x - bezier[1].x) + bezier[1].x
        const y1 = u * (bezier[2].y - bezier[1].y) + bezier[1].y
        const x2 = u * (bezier[3].x - bezier[2].x) + bezier[2].x
        const y2 = u * (bezier[3].y - bezier[2].y) + bezier[2].y

        const x3 = u * (x1 - x0) + x0
        const y3 = u * (y1 - y0) + y0
        const x4 = u * (x2 - x1) + x1
        const y4 = u * (y2 - y1) + y1

        const x5 = u * (x4 - x3) + x3
        const y5 = u * (y4 - y3) + y3

        // adjust path to new anchor
        switch (this.types[r.segment - 1]) {
            case AnchorType.ANCHOR_EDGE_ANGLE:
                this.values[idxValue0+2] = x0
                this.values[idxValue0+3] = y0
                break
            default:
                throw Error(`yikes: set segment ${r.segment} 1st anchor has unsupported type ${AnchorType[this.types[r.segment]]}`)
        }

        switch (this.types[r.segment]) {
            case AnchorType.ANCHOR_ANGLE_EDGE:
                this.values[idxValue1+0] = x2
                this.values[idxValue1+1] = y2
                break
            default:
                throw Error(`yikes: set segment ${r.segment} 2nd anchor has unsupported type ${AnchorType[this.types[r.segment]]}`)
        }

        this.types.splice(idxType1, 0, AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE)
        this.values.splice(idxValue1, 0, x3, y3, x5, y5, x4, y4)
    }

    //
    // Append Anchors (TODO: these seem to be only used by the tests? if so, move out?)
    //
    appendEdge(p0: PointLike) {
        this.types.push(shape.AnchorType.ANCHOR_EDGE)
        this.values.push(p0.x, p0.y)
    }
    appendEdgeAngle(p0: PointLike, p1: PointLike) {
        this.types.push(shape.AnchorType.ANCHOR_EDGE_ANGLE)
        this.values.push(p0.x, p0.y, p1.x, p1.y)
    }
    appendAngleEdge(p0: PointLike, p1: PointLike) {
        this.types.push(shape.AnchorType.ANCHOR_ANGLE_EDGE)
        this.values.push(p0.x, p0.y, p1.x, p1.y)
    }
    appendSymmetric(p0: PointLike, p1: PointLike) {
        this.types.push(shape.AnchorType.ANCHOR_SYMMETRIC)
        this.values.push(p0.x, p0.y, p1.x, p1.y)

    }
    appendSmoothAngleAngle(p0: PointLike, p1: PointLike, p2: PointLike) {
        this.types.push(shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE)
        this.values.push(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y)
    }
    appendAngleAngle(p0: PointLike, p1: PointLike, p2: PointLike) {
        this.types.push(shape.AnchorType.ANCHOR_ANGLE_ANGLE)
        this.values.push(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y)
    }
    appendClose() {
        this.types.push(shape.AnchorType.CLOSE)
    }

    //
    // the following methods seem only to be used by the PenCreateTool?
    //
    changeEdgeToSymmetric(backwardHandle: PointLike) {
        if (this.types.length === 0)
            throw Error(`shape.Path.changeEdgeToSymmetric(): shape is empty`)
        if (this.types[this.types.length - 1] !== shape.AnchorType.ANCHOR_EDGE) {
            throw Error(`shape.Path.changeEdgeToSymmetric(): last anchor is not an edge`)
        }
        this.types[this.types.length - 1] = shape.AnchorType.ANCHOR_SYMMETRIC
        const x = this.values[this.values.length - 2]
        const y = this.values[this.values.length - 1]
        this.values[this.values.length - 2] = backwardHandle.x
        this.values[this.values.length - 1] = backwardHandle.y
        this.values.push(x, y)
    }
    changeSymmetricToSmoothAngleAngle(forwardHandle: PointLike) {
        if (this.types.length === 0)
            throw Error(`shape.Path.changeSymmetricToSmoothAngleAngle(): shape is empty`)
        if (this.types[this.types.length - 1] !== shape.AnchorType.ANCHOR_SYMMETRIC) {
            throw Error(`shape.Path.changeSymmetricToSmoothAngleAngle(): last anchor is not symmetric`)
        }
        this.types[this.types.length - 1] = shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE
        this.values.push(forwardHandle.x, forwardHandle.y)
    }
    changeEdgeToSmoothAngleAngle(backwardHandle: PointLike, forwardHandle: PointLike) {
        if (this.types.length === 0)
            throw Error(`shape.Path.changeEdgeToSmoothAngleAngle(): shape is empty`)
        if (this.types[this.types.length - 1] !== shape.AnchorType.ANCHOR_EDGE) {
            throw Error(`shape.Path.changeEdgeToSmoothAngleAngle(): last anchor is not an edge`)
        }
        this.types[this.types.length - 1] = shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE
        const anchor = { x: this.values[this.values.length - 2], y: this.values[this.values.length - 1] }
        this.values[this.values.length - 2] = backwardHandle.x
        this.values[this.values.length - 1] = backwardHandle.y
        this.values.push(anchor.x, anchor.y, forwardHandle.x, forwardHandle.y)
    }
    changeSmoothAngleAngleToSymmetric() {
        if (this.types.length === 0)
            throw Error(`shape.Path.changeSmoothAngleAngleToSymmetric(): shape is empty`)
        if (this.types[this.types.length - 1] !== shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE) {
            throw Error(`shape.Path.changeSmoothAngleAngleToSymmetric(): unexpected last anchor type ${shape.AnchorType[this.types[this.types.length - 1]]}`)
        }
        this.types[this.types.length - 1] = shape.AnchorType.ANCHOR_SYMMETRIC
        const anchor = { x: this.values[this.values.length - 4], y: this.values[this.values.length - 3] }
        const forwardHandle = { x: this.values[this.values.length - 2], y: this.values[this.values.length - 1] }
        const backwardHandle = mirrorPoint(anchor, forwardHandle)
        this.values[this.values.length - 4] = backwardHandle.x
        this.values[this.values.length - 3] = backwardHandle.y
        this.values.length -= 2
    }
    // updateSmoothAngleAngle(backwardHandle: Point) {
    //     if (this.types.length === 0)
    //         throw Error(`shape.Path.changeEdgeToSymmetric(): shape is empty`)
    //     if (this.types[this.types.length - 1] !== shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE) {
    //         throw Error(`shape.Path.changeEdgeToSymmetric(): last anchor is not an edge`)
    //     }
    //     this.values[this.values.length-2] = backwardHandle.x
    //     this.values[this.values.length-1] = backwardHandle.y
    // }
    updateSymmetric(backwardHandle: PointLike) {
        if (this.types.length === 0)
            throw Error(`shape.Path.updateSymmetric(): shape is empty`)
        if (this.types[this.types.length - 1] !== shape.AnchorType.ANCHOR_SYMMETRIC) {
            throw Error(`shape.Path.updateSymmetric(): last anchor is not symmetric`)
        }
        this.values[this.values.length - 4] = backwardHandle.x
        this.values[this.values.length - 3] = backwardHandle.y
    }
    updateAngleEdge(index: number, backwardHandle: PointLike) {
        if (this.types.length === 0)
            throw Error(`shape.Path.updateAngleEdge(): shape is empty`)
        if (this.types[0] !== shape.AnchorType.ANCHOR_ANGLE_EDGE) {
            throw Error(`shape.Path.updateAngleEdge(): last anchor is not symmetric`)
        }
        this.values[0] = backwardHandle.x
        this.values[1] = backwardHandle.y
    }
    changeEdgeToEdgeAngle(p0: PointLike) {
        if (this.types.length === 0)
            throw Error(`shape.Path.changeEdgeToEdgeAngle(): shape is empty`)
        if (this.types[this.types.length - 1] !== shape.AnchorType.ANCHOR_EDGE) {
            throw Error(`shape.Path.changeEdgeToEdgeAngle(): last anchor is not an edge`)
        }
        this.types[this.types.length - 1] = shape.AnchorType.ANCHOR_EDGE_ANGLE
        this.values.push(p0.x, p0.y)
    }
    changeAngleEdgeToSymmetric() {
        if (this.types.length === 1) // FIXME: hack not reflected in method name
            return
        if (this.types.length === 0)
            throw Error(`shape.Path.changeAngleEdgeToSmooth(): shape is empty`)
        if (this.types[this.types.length - 1] !== shape.AnchorType.ANCHOR_ANGLE_EDGE) {
            // return
            throw Error(`shape.Path.changeAngleEdgeToSmooth(): last anchor is not an angle-edge ${shape.AnchorType[this.types[this.types.length - 1]]}`)
        }
        this.types[this.types.length - 1] = shape.AnchorType.ANCHOR_SYMMETRIC
    }
    changeEdgeAngleToSmooth(index: number, beforeAnchor: PointLike, afterAnchor: PointLike) {
        if (index !== 0) {
            throw Error("shape.Path.changeEdgeAngleToAngleAngle(): index !== 0 not implemented yet")
        }
        if (this.types.length === 0) {
            throw Error(`shape.Path.changeEdgeAngleToAngleAngle(): shape is empty`)
        }
        if (this.types[index] !== shape.AnchorType.ANCHOR_EDGE_ANGLE) {
            throw Error(`shape.Path.changeEdgeAngleToAngleAngle(): anchor is not edge-angle ${shape.AnchorType[this.types[index]]}`)
        }
        this.types[index] = shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE
        this.values = [beforeAnchor.x, beforeAnchor.y].concat(this.values)
        this.values[4] = afterAnchor.x
        this.values[5] = afterAnchor.y
    }
    updateSmooth(index: number, beforeAnchor: PointLike, afterAnchor: PointLike) {
        if (index !== 0) {
            throw Error("shape.Path.updateSmooth(): index !== 0 not implemented yet")
        }
        if (this.types.length === 0) {
            throw Error(`shape.Path.updateSmooth(): shape is empty`)
        }
        if (this.types[index] !== shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE) {
            throw Error(`shape.Path.updateSmooth(): anchor is not smooth angle-angle ${shape.AnchorType[this.types[index]]}`)
        }
        this.values[0] = beforeAnchor.x
        this.values[1] = beforeAnchor.y
        this.values[4] = afterAnchor.x
        this.values[5] = afterAnchor.y
    }
    changeEdgeToAngleEdge(index: number, p0: PointLike) {
        if (index !== 0) {
            throw Error("shape.Path.changeEdgeAngleToAngleAngle(): index !== 0 not implemented yet")
        }
        if (this.types.length === 0) {
            throw Error(`shape.Path.changeEdgeAngleToAngleAngle(): shape is empty`)
        }
        if (this.types[index] !== shape.AnchorType.ANCHOR_EDGE) {
            throw Error(`shape.Path.changeEdgeAngleToAngleAngle(): anchor is not edge ${shape.AnchorType[this.types[index]]}`)
        }
        this.types[index] = shape.AnchorType.ANCHOR_ANGLE_EDGE
        this.values = [p0.x, p0.y].concat(this.values)
    }
    changeEdgeAngleToAngleAngle(index: number, p0: PointLike) {
        if (index !== 0) {
            throw Error("shape.Path.changeEdgeAngleToAngleAngle(): index !== 0 not implemented yet")
        }
        if (this.types.length === 0) {
            throw Error(`shape.Path.changeEdgeAngleToAngleAngle(): shape is empty`)
        }
        if (this.types[index] !== shape.AnchorType.ANCHOR_EDGE_ANGLE) {
            throw Error(`shape.Path.changeEdgeAngleToAngleAngle(): anchor is not edge-angle ${shape.AnchorType[this.types[index]]}`)
        }
        this.types[index] = shape.AnchorType.ANCHOR_ANGLE_ANGLE
        this.values = [p0.x, p0.y].concat(this.values)
    }

    override getPath(): Path {
        const path = new Path()
        let prevType: shape.AnchorType | undefined
        let idxValue = 0
        for (let idxType = 0; idxType < this.types.length; ++idxType) {
            // console.log(`getPath(): type=${shape.AnchorType[this.types[idxType]]}, idxType=${idxType}, idxValue=${idxValue}`)

            let prevValue = idxValue
            let type = this.types[idxType]
            if (type === shape.AnchorType.CLOSE) {
                idxValue = 0
                type = this.types[0]
            }

            switch (type) {
                case shape.AnchorType.ANCHOR_EDGE:
                    switch (prevType) {
                        case undefined:
                            path.move(this.values[idxValue++], this.values[idxValue++])
                            break
                        case shape.AnchorType.ANCHOR_EDGE:
                        case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                            path.line(this.values[idxValue++], this.values[idxValue++])
                            break
                        case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                        case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                        case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
                            path.curve(
                                this.values[prevValue - 2], this.values[prevValue - 1],
                                this.values[idxValue], this.values[idxValue + 1],
                                this.values[idxValue], this.values[idxValue + 1]
                            )
                            idxValue += 2
                            break
                        case shape.AnchorType.ANCHOR_SYMMETRIC: {
                            const p0 = { x: this.values[prevValue - 4], y: this.values[prevValue - 3] }
                            const p1 = { x: this.values[prevValue - 2], y: this.values[prevValue - 1] }
                            const m = mirrorPoint(p1, p0)
                            path.curve(
                                m.x, m.y,
                                this.values[idxValue], this.values[idxValue + 1],
                                this.values[idxValue], this.values[idxValue + 1]
                            )
                            idxValue += 2
                        } break
                        default:
                            throw Error("yikes 0")
                    }
                    break
                case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                    switch (prevType) {
                        case undefined:
                            path.move(this.values[idxValue++], this.values[idxValue++])
                            idxValue += 2
                            break
                        case shape.AnchorType.ANCHOR_EDGE:
                        case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                            path.line(this.values[idxValue++], this.values[idxValue++])
                            idxValue += 2
                            break
                        case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                        case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                        case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE: {
                            path.curve(
                                this.values[prevValue - 2], this.values[prevValue - 1],
                                this.values[idxValue], this.values[idxValue + 1],
                                this.values[idxValue], this.values[idxValue + 1])
                            idxValue += 4
                        } break
                        case shape.AnchorType.ANCHOR_SYMMETRIC: {
                            const p0 = { x: this.values[prevValue - 4], y: this.values[prevValue - 3] }
                            const p1 = { x: this.values[prevValue - 2], y: this.values[prevValue - 1] }
                            const m = mirrorPoint(p1, p0)
                            path.curve(
                                m.x, m.y,
                                this.values[idxValue], this.values[idxValue + 1],
                                this.values[idxValue], this.values[idxValue + 1])
                            idxValue += 4
                        } break
                        default:
                            throw Error("yikes 1")
                    }
                    break
                case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                    switch (prevType) {
                        case undefined:
                            idxValue += 2
                            path.move(this.values[idxValue++], this.values[idxValue++])
                            break
                        case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                        case shape.AnchorType.ANCHOR_EDGE:
                        case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                        case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                        case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
                            path.curve(
                                this.values[prevValue - 2], this.values[prevValue - 1],
                                this.values[idxValue++], this.values[idxValue++],
                                this.values[idxValue++], this.values[idxValue++],
                            )
                            break
                        case shape.AnchorType.ANCHOR_SYMMETRIC: {
                            const p0 = { x: this.values[prevValue - 4], y: this.values[prevValue - 3] }
                            const p1 = { x: this.values[prevValue - 2], y: this.values[prevValue - 1] }
                            const m = mirrorPoint(p1, p0)
                            path.curve(
                                m.x, m.y,
                                this.values[idxValue++], this.values[idxValue++],
                                this.values[idxValue++], this.values[idxValue++]
                            )
                        } break
                        default:
                            throw Error(`yikes`)
                    }
                    break
                case shape.AnchorType.ANCHOR_SYMMETRIC:
                    // like svg:path's S: mirror the previous curves last handle on the previous curve's last anchor
                    switch (prevType) {
                        case undefined:
                            idxValue += 2
                            path.move(this.values[idxValue++], this.values[idxValue++])
                            break
                        case shape.AnchorType.ANCHOR_EDGE:
                        case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                        case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                        case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                        case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE: {
                            path.curve(
                                this.values[prevValue - 2], this.values[prevValue - 1],
                                this.values[idxValue++], this.values[idxValue++],
                                this.values[idxValue++], this.values[idxValue++],
                            )
                        } break
                        case shape.AnchorType.ANCHOR_SYMMETRIC: {
                            const p0 = { x: this.values[prevValue - 4], y: this.values[prevValue - 3] }
                            const p1 = { x: this.values[prevValue - 2], y: this.values[prevValue - 1] }
                            const m = mirrorPoint(p1, p0)
                            path.curve(
                                m.x, m.y,
                                this.values[idxValue++], this.values[idxValue++],
                                this.values[idxValue++], this.values[idxValue++]
                            )
                        } break
                        default:
                            throw Error(`yikes 3: ${shape.AnchorType[prevType!]} -> ANCHOR_SMOOTH in ${this.toInternalString()}`)
                    }
                    break
                case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
                    switch (prevType) {
                        case undefined:
                            idxValue += 2
                            path.move(this.values[idxValue++], this.values[idxValue++])
                            idxValue += 2
                            break
                        case shape.AnchorType.ANCHOR_EDGE:
                        case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                        case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                        case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                        case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE: {
                            path.curve(
                                this.values[prevValue - 2], this.values[prevValue - 1],
                                this.values[idxValue], this.values[idxValue + 1],
                                this.values[idxValue + 2], this.values[idxValue + 3]
                            )
                            idxValue += 6
                        } break
                        case shape.AnchorType.ANCHOR_SYMMETRIC: {
                            const p0 = { x: this.values[prevValue - 4], y: this.values[prevValue - 3] }
                            const p1 = { x: this.values[prevValue - 2], y: this.values[prevValue - 1] }
                            const m = mirrorPoint(p1, p0)
                            path.curve(
                                m.x, m.y,
                                this.values[idxValue], this.values[idxValue + 1],
                                this.values[idxValue + 2], this.values[idxValue + 3]
                            )
                            idxValue += 6
                        } break
                        default:
                            throw Error("yikes 4")
                    }
                    break
            }
            prevType = type
            if (this.types[idxType] === shape.AnchorType.CLOSE) {
                path.close()
            }
        }
        return path
    }
    override toString() {
        const path = this.getPath()
        if (this.matrix === undefined) {
            return `shape.Path(d="${path}")`
        } else {
            return `shape.Path(matrix=${this.matrix}, d="${path}")`
        }
    }
    override updateSVG(path: AbstractPath, parentSVG: SVGElement, svg?: SVGElement): SVGElement {
        let sGroup: SVGGElement | undefined,
            sPath: SVGPathElement | undefined,
            sStart: SVGPathElement | undefined,
            sEnd: SVGPathElement | undefined

        const stroke = rgbaToString(this.getAttributeValue(AttributeType.STROKE_RGBA))
        const fill = rgbaToString(this.getAttributeValue(AttributeType.FILL_RGBA))
        const strokeWidth = String(this.getAttributeValue(AttributeType.STROKE_WIDTH) ?? 1)
        let start = this.getAttributeValue(AttributeType.STROKE_START) ?? undefined
        let end = this.getAttributeValue(AttributeType.STROKE_END) ?? undefined

        const rawPath = (path as Path)
        const data = rawPath.data
        const isClosed = data.length > 0 && data[data.length - 1].type === "Z"
        if (isClosed) {
            start = end = undefined
        }

        if (start !== undefined || end !== undefined) {
            if (svg instanceof SVGGElement) {
                sGroup = svg
                sPath = sGroup.children[0] as SVGPathElement
            } else {
                sGroup = document.createElementNS("http://www.w3.org/2000/svg", "g")
                sPath = document.createElementNS("http://www.w3.org/2000/svg", "path")
                sGroup.appendChild(sPath)
            }
        } else {
            if (svg instanceof SVGPathElement) {
                sPath = svg
            }
        }
        if (!sPath) {
            sPath = document.createElementNS("http://www.w3.org/2000/svg", "path")
        }

        if (start && data.length > 1) {
            sStart = document.createElementNS("http://www.w3.org/2000/svg", "path")
            const d = arrow2path(start,
                { x: data[0].values![0], y: data[0].values![1] },
                { x: data[1].values![0], y: data[1].values![1] },
                10, 10
            )
            sStart.setAttributeNS(null, "d", d)
            sStart.setAttributeNS(null, "stroke-width", strokeWidth)
            sStart.setAttributeNS(null, "stroke", stroke)
            switch (start) {
                case StrokeEndType.SIMPLE:
                    sStart.setAttributeNS(null, "fill", "none")
                    break
                case StrokeEndType.FILLED:
                case StrokeEndType.FILLED_CONCAVE:
                case StrokeEndType.FILLED_CONVEX:
                    sStart.setAttributeNS(null, "fill", stroke)
                    break
                default:
                    sStart.setAttributeNS(null, "fill", fill)
            }
        }
        if (end && data.length > 1) {
            sEnd = document.createElementNS("http://www.w3.org/2000/svg", "path")
            let i = data.length - 1
            let d: string
            if (data[i].type === 'C') {
                d = arrow2path(end,
                    { x: data[i].values![4], y: data[i].values![5] },
                    { x: data[i].values![2], y: data[i].values![3] },
                    10, 10
                )
            } else {
                d = arrow2path(end,
                    { x: data[i].values![0], y: data[i].values![1] },
                    { x: data[i - 1].values![0], y: data[i - 1].values![1] },
                    10, 10
                )
            }
            sEnd.setAttributeNS(null, "d", d)
            sEnd.setAttributeNS(null, "stroke-width", strokeWidth)
            sEnd.setAttributeNS(null, "stroke", stroke)
            switch (end) {
                case StrokeEndType.SIMPLE:
                    sEnd.setAttributeNS(null, "fill", "none")
                    break
                case StrokeEndType.FILLED:
                case StrokeEndType.FILLED_CONCAVE:
                case StrokeEndType.FILLED_CONVEX:
                    sEnd.setAttributeNS(null, "fill", stroke)
                    break
                default:
                    sEnd.setAttributeNS(null, "fill", fill)
            }

        }
        sPath.setAttributeNS(null, "d", rawPath.toString())
        sPath.setAttributeNS(null, "stroke-width", strokeWidth)
        sPath.setAttributeNS(null, "stroke", stroke)

        if (isClosed) {
            sPath.setAttributeNS(null, "fill", fill)
        } else {
            sPath.setAttributeNS(null, "fill", "none")
        }

        if (sGroup) {
            sGroup.replaceChildren(...([sPath, sEnd, sStart].filter(it => it !== undefined)))
        }
        const result = sGroup ?? sPath
        // the element type changes when stroke ends are added or removed, so put the new element where the old one was
        if (svg !== undefined && svg !== result) {
            svg.replaceWith(result)
        }
        return result
    }

    // TODO: why have a distance method when the RawPath can be used for that?
    override distance(pt: PointLike): number {
        const path = this.getPath() // FIXME: slow, cache?
        // TODO: consider range/scale, or is pt already in shape coordinates?
        if (this.isClosed() && this.getAttributeValue(AttributeType.FILL_RGBA) && path.contains(pt)) {
            return Shape.SHAPE_RANGE / 4 * 3 // TODO: path.distance() is in shape coordinates, this one should be in screen coordinates
        }
        return path.distance(pt)
    }

    // TODO: why have a distance method when the RawPath can be used for that?
    bounds(): Rectangle {
        const path = this.getPath() // FIXME: slow
        return path.bounds()
    }

    transform(transform: Matrix): boolean {
        if (transform.isIdentity()) // FIXME: this should never happen
            return true
        if (!transform.isOnlyTranslateAndScale())
            return false
        let idx = 0
        while (idx < this.values.length) {
            [this.values[idx], this.values[idx + 1]] = transform.transformArrayPoint([this.values[idx], this.values[idx + 1]])
            idx += 2
        }
        return true
    }

    getHandlePosition(i: number): PointLike | undefined {
        return undefined
    }

    setHandlePosition(handle: number, pt: PointLike): void {
    }

    toInternalString() {
        let d = ""
        let idxValue = 0

        const n = () => {
            return Math.round(this.values[idxValue++]*100)/100
        }

        for (let idxType = 0; idxType < this.types.length; ++idxType) {
            switch (this.types[idxType]) {
                case shape.AnchorType.ANCHOR_EDGE:
                    d += `E ${n()} ${n()} `
                    break
                case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                    d += `EA ${n()} ${n()} ${n()} ${n()} `
                    break
                case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                    d += `AE ${n()} ${n()} ${n()} ${n()} `
                    break
                case shape.AnchorType.ANCHOR_SYMMETRIC:
                    d += `S ${n()} ${n()} ${n()} ${n()} `
                    break
                case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
                    d += `SAA ${n()} ${n()} ${n()} ${n()} ${n()} ${n()} `
                    break
                case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                    d += `AA ${n()} ${n()} ${n()} ${n()} ${n()} ${n()} `
                    break
                case shape.AnchorType.CLOSE:
                    d += `Z `
            }
        }
        return d.trimEnd()
    }

    toPathString() {
        return this.getPath().toString()
    }
}
