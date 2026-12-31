import { expect } from "chai"

import { PathShape } from "client/shapes/PathShape"
import { mirrorPoint } from "shared/geometry"
import { AttributeType, shape } from "shared/workflow"
import { PointLike } from "shared/geometry/Point"

// E EA AE AA S


// invalid if last
// EA
// AA
// S

// valid permutations with two anchors
// E E ✔
// E AE  ✔
// EA E  ✔
// EA AE  ✔

// valid permutations with three anchors

// valid last E AE S?

describe("shapes", function () {
    describe("PathShape", function () {
        describe("toPathString()", function () {
            const p0 = { x: 10, y: 20 }
            const p1 = { x: 30, y: 40 }
            const p2 = { x: 50, y: 60 }
            const p3 = { x: 70, y: 80 }
            const p4 = { x: 90, y: 100 }
            const p5 = { x: 110, y: 120 }
            const p6 = { x: 130, y: 140 }
            const p9 = { x: 210, y: 220 }
            describe("first anchor", function () {
                it("E ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    expect(path.toPathString()).to.equal("M 10 20")
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal("M 10 20 L 210 220")
                })
                it("AE ...", function () {
                    const path = new PathShape()
                    path.appendAngleEdge(p0, p1)
                    expect(path.toPathString()).to.equal("M 30 40")
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal("M 30 40 L 210 220")
                })
                it("EA ...", function () {
                    const path = new PathShape()
                    path.appendEdgeAngle(p0, p1)
                    expect(path.toPathString()).to.equal("M 10 20")
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal("M 10 20 C 30 40 210 220 210 220")
                })
                it("AA ...", function () {
                    const path = new PathShape()
                    path.appendAngleAngle(p0, p1, p2)
                    expect(path.toPathString()).to.equal("M 30 40")
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal("M 30 40 C 50 60 210 220 210 220")
                })
                it("S ...", function () {
                    const path = new PathShape()
                    path.appendSymmetric(p0, p1)
                    expect(path.toPathString()).to.equal("M 30 40")
                    path.appendEdge(p9)
                    const m = mirrorPoint(p1, p0)
                    expect(path.toPathString()).to.equal(`M 30 40 C ${m.x} ${m.y} 210 220 210 220`)
                })
            })

            describe("in between anchors", function () {

                it("... E E ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    path.appendEdge(p2)
                    expect(path.toPathString()).to.equal("M 10 20 L 30 40 L 50 60")
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal("M 10 20 L 30 40 L 50 60 L 210 220")
                })
                it("... EA E ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdgeAngle(p1, p2)
                    path.appendEdge(p3)
                    expect(path.toPathString()).to.equal("M 10 20 L 30 40 C 50 60 70 80 70 80")
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal("M 10 20 L 30 40 C 50 60 70 80 70 80 L 210 220")
                })
                it("... AE E ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleEdge(p1, p2)
                    path.appendEdge(p3)
                    expect(path.toPathString()).to.equal("M 10 20 C 10 20 30 40 50 60 L 70 80")
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal("M 10 20 C 10 20 30 40 50 60 L 70 80 L 210 220")
                })
                it("... AA E ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleAngle(p1, p2, p3)
                    path.appendEdge(p4)
                    expect(path.toPathString()).to.equal("M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 90 100")
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal("M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 90 100 L 210 220")
                })
                it("... S E ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendSymmetric(p1, p2)
                    path.appendEdge(p3)
                    const m = mirrorPoint(p2, p1)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m.x} ${m.y} 70 80 70 80`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m.x} ${m.y} 70 80 70 80 L 210 220`)
                })

                /////////////////////////////

                it("... E AE ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    path.appendAngleEdge(p2, p3)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 30 40 50 60 70 80`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 30 40 50 60 70 80 L 210 220`)
                })
                it("... EA AE ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdgeAngle(p1, p2)
                    path.appendAngleEdge(p3, p4)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 50 60 70 80 90 100`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 50 60 70 80 90 100 L 210 220`)
                })
                it("... AE AE ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleEdge(p1, p2)
                    path.appendAngleEdge(p3, p4)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 50 60 70 80 90 100`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 50 60 70 80 90 100 L 210 220`)
                })
                it("... AA AE ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleAngle(p1, p2, p3)
                    path.appendAngleEdge(p4, p5)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 110 120`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 110 120 L 210 220`)
                })
                it("... S AE ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendSymmetric(p1, p2)
                    path.appendAngleEdge(p3, p4)
                    const m = mirrorPoint(p2, p1)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m.x} ${m.y} 70 80 90 100`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m.x} ${m.y} 70 80 90 100 L 210 220`)
                })

                /////////////////////////////

                it("... E EA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    path.appendEdgeAngle(p2, p3)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 L 50 60`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 L 50 60 C 70 80 210 220 210 220`)
                })
                it("... EA EA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdgeAngle(p1, p2)
                    path.appendEdgeAngle(p3, p4)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 50 60 70 80 70 80`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 50 60 70 80 70 80 C 90 100 210 220 210 220`)
                })
                it("... AE EA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleEdge(p1, p2)
                    path.appendEdgeAngle(p3, p4)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 L 70 80`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 L 70 80 C 90 100 210 220 210 220`)
                })
                it("... AA EA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleAngle(p1, p2, p3)
                    path.appendEdgeAngle(p4, p5)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 90 100`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 90 100 C 110 120 210 220 210 220`)
                })
                it("... S EA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendSymmetric(p1, p2)
                    path.appendEdgeAngle(p3, p4)
                    const m = mirrorPoint(p2, p1)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m.x} ${m.y} 70 80 70 80`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m.x} ${m.y} 70 80 70 80 C 90 100 210 220 210 220`)
                })

                /////////////////////////////

                it("... E AA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    path.appendAngleAngle(p2, p3, p4)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 30 40 50 60 70 80`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 30 40 50 60 70 80 C 90 100 210 220 210 220`)
                })
                it("... EA AA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdgeAngle(p1, p2)
                    path.appendAngleAngle(p3, p4, p5)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 50 60 70 80 90 100`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 50 60 70 80 90 100 C 110 120 210 220 210 220`)
                })
                it("... AE AA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleEdge(p1, p2)
                    path.appendAngleAngle(p3, p4, p5)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 50 60 70 80 90 100`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 50 60 70 80 90 100 C 110 120 210 220 210 220`)
                })
                it("... AA AA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleAngle(p1, p2, p3)
                    path.appendAngleAngle(p4, p5, p6)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 110 120`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 110 120 C 130 140 210 220 210 220`)
                })
                it("... S AA ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendSymmetric(p1, p2)
                    path.appendAngleAngle(p3, p4, p5)
                    const m = mirrorPoint(p2, p1)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m.x} ${m.y} 70 80 90 100`)
                    path.appendEdge(p9)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m.x} ${m.y} 70 80 90 100 C 110 120 210 220 210 220`)
                })

                /////////////////////////////

                it("... E S ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    path.appendSymmetric(p2, p3)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 30 40 50 60 70 80`)
                    path.appendEdge(p9)
                    const m = mirrorPoint(p3, p2)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 30 40 50 60 70 80 C ${m.x} ${m.y} 210 220 210 220`)
                })
                it("... EA S ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdgeAngle(p1, p2)
                    path.appendSymmetric(p3, p4)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 50 60 70 80 90 100`)
                    path.appendEdge(p9)
                    const m = mirrorPoint(p4, p3)
                    expect(path.toPathString()).to.equal(`M 10 20 L 30 40 C 50 60 70 80 90 100 C ${m.x} ${m.y} 210 220 210 220`)
                })
                it("... AE S ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleEdge(p1, p2)
                    path.appendSymmetric(p3, p4)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 50 60 70 80 90 100`)
                    path.appendEdge(p9)
                    const m = mirrorPoint(p4, p3)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 50 60 70 80 90 100 C ${m.x} ${m.y} 210 220 210 220`)
                })
                it("... AA S ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendAngleAngle(p1, p2, p3)
                    path.appendSymmetric(p4, p5)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 110 120`)
                    path.appendEdge(p9)
                    // console.log(path.toInternalString())
                    const m = mirrorPoint(p5, p4)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C 70 80 90 100 110 120 C ${m.x} ${m.y} 210 220 210 220`)
                })
                it("... S S ...", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendSymmetric(p1, p2)
                    path.appendSymmetric(p3, p4)
                    const m0 = mirrorPoint(p2, p1)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m0.x} ${m0.y} 70 80 90 100`)
                    path.appendEdge(p9)
                    const m1 = mirrorPoint(p4, p3)
                    expect(path.toPathString()).to.equal(`M 10 20 C 10 20 30 40 50 60 C ${m0.x} ${m0.y} 70 80 90 100 C ${m1.x} ${m1.y} 210 220 210 220`)

                })
            })
            describe("close", function () {
                it("E ... E Z", function () {
                    const path = new PathShape()
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    path.appendEdge(p2)
                    path.appendClose()
                    expect(path.toPathString()).to.equal("M 10 20 L 30 40 L 50 60 L 10 20 Z")
                })
                it("AE ... EA Z", function () {
                    const path = new PathShape()
                    path.appendAngleEdge(p0, p1)
                    path.appendEdge(p2)
                    path.appendEdgeAngle(p3, p4)
                    path.appendClose()
                    expect(path.toPathString()).to.equal("M 30 40 L 50 60 L 70 80 C 90 100 10 20 30 40 Z")
                })
                // it("AE ... E Z", function () {
                //     const path = new Path()
                //     path.addAngleEdge(p0, p1)
                //     expect(path.toPathString()).to.equal("M 30 40")
                //     path.addEdge(p9)
                //     expect(path.toPathString()).to.equal("M 30 40 L 210 220")
                // })
                // it("EA ... E Z", function () {
                //     const path = new Path()
                //     path.addEdgeAngle(p0, p1)
                //     expect(path.toPathString()).to.equal("M 10 20")
                //     path.addEdge(p9)
                //     expect(path.toPathString()).to.equal("M 10 20 C 30 40 210 220 210 220")
                // })
                // it("AA ... E Z", function () {
                //     const path = new Path()
                //     path.addAngleAngle(p0, p1, p2)
                //     expect(path.toPathString()).to.equal("M 30 40")
                //     path.addEdge(p9)
                //     expect(path.toPathString()).to.equal("M 30 40 C 50 60 210 220 210 220")
                // })
                // it("S ... E Z", function () {
                //     const path = new Path()
                //     path.addSmooth(p0, p1)
                //     expect(path.toPathString()).to.equal("M 30 40")
                //     path.addEdge(p9)
                //     const m = mirrorPoint(p1, p0)
                //     expect(path.toPathString()).to.equal(`M 30 40 C ${m.x} ${m.y} 210 220 210 220`)
                // })
            })
        })
        describe("insertAnchorNear()", () => {
            it("EA AE", () => {
                const p0 = { x: 100, y: 700 }
                const p1 = { x: 100, y: 500 }
                const p2 = { x: 100, y: 300 }
                const p3 = { x: 400, y: 300 }
                const p4 = { x: 400, y: 500 }
                const path = new PathShape()
                path.appendEdge(p0)
                path.appendEdgeAngle(p1, p2)
                path.appendAngleEdge(p3, p4)

                const pt = { x: 200.5, y: 355.5 }
                path.insertAnchorNear(pt)

                expect(path.toInternalString()).to.equal("E 100 700 EA 100 500 100 422.11 SAA 145.5 374.55 201.07 357.33 288.17 330.34 AE 400 377.89 400 500")
            })
            it("E E (line)", () => {
                const path = new PathShape()
                path.appendEdge({ x: 0, y: 0 })
                path.appendEdge({ x: 100, y: 0 })

                path.insertAnchorNear({ x: 50, y: 10 })

                expect(path.toInternalString()).to.equal("E 0 0 E 50 0 E 100 0")
            })
            it("AE E (line)", () => {
                const path = new PathShape()
                path.appendEdge({ x: 0, y: 0 })
                path.appendAngleEdge({ x: 0, y: 0 }, { x: 100, y: 0 })
                path.appendEdge({ x: 100, y: 100 })

                path.insertAnchorNear({ x: 103, y: 50 })

                expect(path.toInternalString()).to.equal("E 0 0 AE 0 0 100 0 E 100 50 E 100 100")
            })
            it("E AE (curve)", () => {
                const path = new PathShape()
                path.appendEdge({ x: 0, y: 0 })
                path.appendAngleEdge({ x: 0, y: 100 }, { x: 100, y: 100 })

                path.insertAnchorNear({ x: 12.5, y: 50 })

                expect(path.toInternalString()).to.equal("EA 0 0 0 0 SAA 0 25 12.5 50 25 75 AE 50 100 100 100")
            })
            it("EA E (curve)", () => {
                const path = new PathShape()
                path.appendEdgeAngle({ x: 0, y: 0 }, { x: 0, y: 100 })
                path.appendEdge({ x: 100, y: 100 })

                path.insertAnchorNear({ x: 50, y: 87.5 })

                expect(path.toInternalString()).to.equal("EA 0 0 0 50 SAA 25 75 50 87.5 75 100 AE 100 100 100 100")
            })

            describe("every combination of anchor types around the segment", () => {
                const kinds = [
                    shape.AnchorType.ANCHOR_EDGE,
                    shape.AnchorType.ANCHOR_EDGE_ANGLE,
                    shape.AnchorType.ANCHOR_ANGLE_EDGE,
                    shape.AnchorType.ANCHOR_SYMMETRIC,
                    shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE,
                    shape.AnchorType.ANCHOR_ANGLE_ANGLE,
                ]
                const name = (type: shape.AnchorType) => shape.AnchorType[type]

                // anchor0 at (0,0) and anchor1 at (100,100) with handles at
                // (-20,-30)/(0,50) and (100,50)/(100,150)
                // symmetric anchors derive their forward handle from their backward handle
                // b0 is asymmetric so the closing curve does not share its midpoint with the opening curve
                const a0 = { x: 0, y: 0 }, b0 = { x: -20, y: -30 }, f0 = { x: 0, y: 50 }
                const a1 = { x: 100, y: 100 }, b1 = { x: 100, y: 50 }, f1 = { x: 100, y: 150 }

                const appendAnchor = (path: PathShape, type: shape.AnchorType, first: boolean) => {
                    const a = first ? a0 : a1
                    const b = first ? b0 : b1
                    const f = first ? f0 : f1
                    switch (type) {
                        case shape.AnchorType.ANCHOR_EDGE:
                            path.appendEdge(a)
                            break
                        case shape.AnchorType.ANCHOR_EDGE_ANGLE:
                            path.appendEdgeAngle(a, f)
                            break
                        case shape.AnchorType.ANCHOR_ANGLE_EDGE:
                            path.appendAngleEdge(b, a)
                            break
                        case shape.AnchorType.ANCHOR_SYMMETRIC:
                            path.appendSymmetric(b, a)
                            break
                        case shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE:
                            path.appendSmoothAngleAngle(b, a, f)
                            break
                        case shape.AnchorType.ANCHOR_ANGLE_ANGLE:
                            path.appendAngleAngle(b, a, f)
                            break
                    }
                }

                // point on segment `segment` of path at parameter u (line or cubic bezier)
                const pointAt = (path: PathShape, segment: number, u: number): PointLike => {
                    const data = path.getPath().data
                    const prev = data[segment - 1].values!
                    const p0 = { x: prev[prev.length - 2], y: prev[prev.length - 1] }
                    const entry = data[segment]
                    const v = entry.values!
                    if (entry.type === "L") {
                        return { x: p0.x + u * (v[0] - p0.x), y: p0.y + u * (v[1] - p0.y) }
                    }
                    const p1 = { x: v[0], y: v[1] }, p2 = { x: v[2], y: v[3] }, p3 = { x: v[4], y: v[5] }
                    const s = 1 - u
                    return {
                        x: s * s * s * p0.x + 3 * s * s * u * p1.x + 3 * s * u * u * p2.x + u * u * u * p3.x,
                        y: s * s * s * p0.y + 3 * s * s * u * p1.y + 3 * s * u * u * p2.y + u * u * u * p3.y,
                    }
                }

                // the segment under test runs from anchor0 to anchor1 when open,
                // and from anchor1 back to anchor0 when closed
                for (const closed of [false, true]) {
                    for (const type0 of kinds) {
                        for (const type1 of kinds) {
                            const segStart = closed ? type1 : type0
                            const segEnd = closed ? type0 : type1
                            const segment = closed ? 2 : 1
                            // two edges closing a path are the same line, see "CLOSE E E triangle" below
                            if (closed && type0 === shape.AnchorType.ANCHOR_EDGE && type1 === shape.AnchorType.ANCHOR_EDGE) {
                                continue
                            }

                            it(`${closed ? "CLOSE " : ""}${name(segStart)} ${name(segEnd)}`, () => {
                                const path = new PathShape()
                                appendAnchor(path, type0, true)
                                appendAnchor(path, type1, false)
                                if (closed) {
                                    path.appendClose()
                                }
                                const original = path.clone()

                                const pt = pointAt(path, segment, 0.3)
                                path.insertAnchorNear(pt)

                                const insertIdx = segment
                                expect(path.types.length).to.equal(original.types.length + 1)
                                const isLine =
                                    (segStart === shape.AnchorType.ANCHOR_EDGE || segStart === shape.AnchorType.ANCHOR_ANGLE_EDGE) &&
                                    (segEnd === shape.AnchorType.ANCHOR_EDGE || segEnd === shape.AnchorType.ANCHOR_EDGE_ANGLE)
                                expect(path.types[insertIdx]).to.equal(isLine ? shape.AnchorType.ANCHOR_EDGE : shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE)

                                let valueIdx = 0
                                for (let i = 0; i < insertIdx; ++i) {
                                    valueIdx += path.lengthOfSegment(i)
                                }
                                const inserted = path.getAnchorPos(insertIdx, valueIdx)
                                expect(inserted.x).to.be.closeTo(pt.x, 1e-6)
                                expect(inserted.y).to.be.closeTo(pt.y, 1e-6)

                                for (const u of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
                                    const p = pointAt(original, segment, u)
                                    expect(path.getPath().distance(p)).to.be.closeTo(0, 1e-3)
                                }
                            })
                        }
                    }
                }

                it("CLOSE E E in a triangle", () => {
                    const path = new PathShape()
                    path.appendEdge({ x: 0, y: 0 })
                    path.appendEdge({ x: 100, y: 0 })
                    path.appendEdge({ x: 100, y: 100 })
                    path.appendClose()

                    path.insertAnchorNear({ x: 50, y: 50 })

                    expect(path.toInternalString()).to.equal("E 0 0 E 100 0 E 100 100 E 50 50 Z")
                })

                // every point of the original path must still lie on the path after the insertion
                const expectSamePath = (original: PathShape, path: PathShape) => {
                    for (let segment = 1; segment < original.types.length; ++segment) {
                        for (const u of [0, 0.25, 0.5, 0.75, 1]) {
                            const p = pointAt(original, segment, u)
                            expect(path.getPath().distance(p)).to.be.closeTo(0, 1e-3)
                        }
                    }
                }

                it("point beyond the start of a closed path leaves it unchanged", () => {
                    const path = new PathShape()
                    path.appendEdge({ x: 0, y: 0 })
                    path.appendEdge({ x: 100, y: 0 })
                    path.appendEdge({ x: 100, y: 100 })
                    path.appendClose()

                    path.insertAnchorNear({ x: -10, y: -10 })

                    expect(path.toInternalString()).to.equal("E 0 0 E 100 0 E 100 100 Z")
                })

                it("point on an existing anchor leaves the path unchanged", () => {
                    const path = new PathShape()
                    path.appendEdge({ x: 0, y: 0 })
                    path.appendAngleEdge({ x: 0, y: 100 }, { x: 100, y: 100 })
                    const before = path.toInternalString()

                    path.insertAnchorNear({ x: 0, y: 0 })
                    path.insertAnchorNear({ x: 100, y: 100 })
                    path.insertAnchorNear({ x: 100 + 1e-6, y: 100 })

                    expect(path.toInternalString()).to.equal(before)
                })

                it("point off a curve inserts an anchor on the curve", () => {
                    const path = new PathShape()
                    path.appendEdge({ x: 0, y: 0 })
                    path.appendAngleEdge({ x: 0, y: 100 }, { x: 100, y: 100 })
                    const original = path.clone()
                    const pt = { x: 30, y: 30 }

                    path.insertAnchorNear(pt)

                    expect(path.types.length).to.equal(original.types.length + 1)
                    const inserted = path.getAnchorPos(1, path.lengthOfSegment(0))
                    expect(original.getPath().distance(inserted)).to.be.closeTo(0, 1e-3)
                    expect(path.getPath().distance(pt)).to.be.closeTo(original.getPath().distance(pt), 1e-3)
                    expectSamePath(original, path)
                })

                it("longer open path keeps its other anchors", () => {
                    const path = new PathShape()
                    path.appendEdge({ x: 0, y: 0 })
                    path.appendSymmetric({ x: 40, y: -40 }, { x: 100, y: 0 })
                    path.appendAngleAngle({ x: 150, y: 50 }, { x: 200, y: 0 }, { x: 250, y: 50 })
                    path.appendEdge({ x: 300, y: 0 })
                    const original = path.clone()

                    path.insertAnchorNear(pointAt(original, 2, 0.4))

                    expect(path.types.length).to.equal(original.types.length + 1)
                    expect(path.getAnchorPos(0, 0)).to.deep.equal({ x: 0, y: 0 })
                    expect(path.getAnchorPos(path.types.length - 1, path.values.length - 2)).to.deep.equal({ x: 300, y: 0 })
                    expectSamePath(original, path)
                })

                it("closed path whose first anchor is symmetric", () => {
                    const path = new PathShape()
                    path.appendSymmetric({ x: -20, y: -30 }, { x: 0, y: 0 })
                    path.appendSmoothAngleAngle({ x: 100, y: 50 }, { x: 100, y: 100 }, { x: 100, y: 150 })
                    path.appendEdge({ x: 0, y: 200 })
                    path.appendClose()
                    const original = path.clone()

                    path.insertAnchorNear(pointAt(original, 3, 0.3))

                    expect(path.types.length).to.equal(original.types.length + 1)
                    expect(path.types[3]).to.equal(shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE)
                    expect(path.types[0]).to.equal(shape.AnchorType.ANCHOR_SMOOTH_ANGLE_ANGLE)
                    expect(path.types[path.types.length - 1]).to.equal(shape.AnchorType.CLOSE)
                    expectSamePath(original, path)
                })
            })
        })
        describe("removeAnchor(idx: number)", () => {
            it("removes the given anchor", () => {
                const path = new PathShape()
                path.appendEdge({ x: 10, y: 20 })
                path.appendAngleAngle({ x: 30, y: 40 }, { x: 50, y: 60 }, { x: 70, y: 80 })
                path.appendAngleEdge({ x: 90, y: 100 }, { x: 110, y: 120 })
                path.appendEdge({ x: 210, y: 220 })
                expect(path.toInternalString()).to.equal(`E 10 20 AA 30 40 50 60 70 80 AE 90 100 110 120 E 210 220`)
                path.removeAnchor(2)
                expect(path.toInternalString()).to.equal(`E 10 20 AA 30 40 50 60 70 80 E 210 220`)
            })
        })
        it("revert()", () => {
            const p0 = { x: 10, y: 20 }
            const p1 = { x: 30, y: 40 }
            const p2 = { x: 50, y: 60 }
            const p3 = { x: 70, y: 80 }
            const p4 = { x: 90, y: 100 }
            const p5 = { x: 110, y: 120 }
            const p6 = { x: 130, y: 140 }
            const p6p5 = mirrorPoint(p6, p5)
            const p7 = { x: 210, y: 220 }
            const p8 = { x: 130, y: 310 }
            const p9 = { x: 170, y: 50 }
            const p10 = { x: 160, y: 60 }
            const p11 = { x: 150, y: 70 }
            const p12 = { x: 140, y: 80 }

            const path = new PathShape()

            path.appendEdge(p0)
            path.appendEdgeAngle(p1, p2)
            path.appendAngleEdge(p3, p4)
            path.appendSymmetric(p5, p6)
            path.appendSmoothAngleAngle(p7, p8, p9)
            path.appendAngleAngle(p10, p11, p12)

            path.revert()

            expect(path.toInternalString()).to.equal(`AA ${p(p12)} ${p(p11)} ${p(p10)} SAA ${p(p9)} ${p(p8)} ${p(p7)} S ${p(p6p5)} ${p(p6)} EA ${p(p4)} ${p(p3)} AE ${p(p2)} ${p(p1)} E ${p(p0)}`)
        })
    })
})

function p(point: PointLike) {
    return `${Math.round(point.x * 100) / 100} ${Math.round(point.y * 100) / 100}`
}