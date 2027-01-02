
import { ShapeEditorScene } from "../ShapeEditorScene"

import { initializeCORBAValueTypes } from "client/workflow"
import { mirrorPoint, mirrorPointRotated, pointMinusPoint, rotatePointAroundPointBy } from 'shared/geometry'
import { Point, PointLike } from 'shared/geometry/Point'
import { PathShape } from "client/shapes/PathShape"
import { PenCreateTool, State } from "client/shapetools/pentool/PenCreateTool"
import { Logger } from "toad.js/util/logger/Logger"
import { PenTool } from "client/shapetools/pentool/PenTool"
import { LogLevel } from "toad.js/util/logger/LogLevel"
import { PenAnchorTool } from "client/shapetools/pentool/PenAnchorTool"
import { Tool } from "client/shapetools/Tool"
import { fdescribe, fit, xit } from "../util/spec"
import { AttributeType } from "shared/workflow"
import { ShapeEditor } from "client/shapeeditor/ShapeEditor"

describe("PenTool", () => {
    beforeAll(async () => {
        initializeCORBAValueTypes()
        await loadScript("polyfill/path-data-polyfill.js")
        // Logger.setLogLevel(ShapeEditor, LogLevel.DEBUG)
        // Logger.setLogLevel(PenTool, LogLevel.DEBUG)
        // Logger.setLogLevel(PenAnchorTool, LogLevel.DEBUG)
        // Logger.setLogLevel(PenCreateTool, LogLevel.DEBUG)
    })

    describe("activating PenTool", () => {
        it("when no path is selected, enters create mode with state READY", () => {
            const scene = new ShapeEditorScene()
            scene.selectPenTool()
            expect(scene.penTool.output).to.equal(scene.penTool.createTool)
            expect(scene.penCreateTool.state).to.equal(State.READY)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
        })
        it("when at least one path is selected, enters anchor mode", () => {
            const scene = new ShapeEditorScene()

            const path = new PathShape()
            path.appendEdge({ x: 10, y: 50 })
            path.appendEdge({ x: 90, y: 50 })
            scene.addShape(path)
            scene.selectShape()

            scene.selectPenTool()
            expect(scene.penTool.output).to.equal(scene.penTool.anchorTool)
        })
        it("switches from anchor mode to create mode when no selected path is clicked", () => {
            // TODO: i can simplify this test....
            const scene = new ShapeEditorScene()
            const p0 = { x: 10, y: 50 }
            const p1 = { x: 190, y: 150 }
            const p2 = { x: 270, y: 75 }
            const p3 = { x: 320, y: 175 }
            const data = scene.shapeeditor.selectedLayer?.data!

            scene.selectPenTool()
            scene.pointerClickAt(p0)
            scene.pointerClickAt(p1)

            scene.selectArrangeTool()
            expect(data).to.have.length(1)
            expect((data[0] as PathShape).toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
            expect(Tool.selection.has(data[0])).to.be.true

            scene.selectPenTool()
            expect(Tool.selection.has(data[0])).to.be.true
            expect(scene.penTool.output).toStrictEqual(scene.penTool.anchorTool)

            scene.pointerClickAt(p2)
            expect(scene.penTool.output).toStrictEqual(scene.penTool.createTool)
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p2)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p2)}`)
            expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")

            scene.pointerClickAt(p3)
            expect(data).to.have.length(2)
            expect((data[0] as PathShape).toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
            expect((data[1] as PathShape).toInternalString()).to.equal(`E ${p(p2)} E ${p(p3)}`)

            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p2)} E ${p(p3)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p2)} E ${p(p3)}`)

            expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
        })
        it.for([
            "Escape", // similar to Affinity Designer
            "Enter"   // similar to Adobe Illustrator which uses Shift+Return
        ])("switches from create mode to anchor mode on %s key", () => {
            const scene = new ShapeEditorScene()
            const data = scene.shapeeditor.selectedLayer?.data!
            const p0 = { x: 10, y: 50 }
            const p1 = { x: 190, y: 150 }
            const p2 = { x: 270, y: 75 }
            const p3 = { x: 320, y: 175 }
            scene.selectPenTool()

            scene.pointerClickAt(p0)
            scene.pointerClickAt(p1)
            expect(data).to.have.length(1)
            expect((data[0] as PathShape).toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
            expect(Tool.selection.has(data[0])).to.be.true

            scene.keydown("Escape")

            scene.pointerClickAt(p2)
            scene.pointerClickAt(p3)
            expect(data).to.have.length(2)
            expect((data[0] as PathShape).toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
            expect((data[1] as PathShape).toInternalString()).to.equal(`E ${p(p2)} E ${p(p3)}`)
            expect(Tool.selection.has(data[1])).to.be.true
        })
    })
    describe("create mode state transitions", () => {
        it("READY --down--> DOWN_ADD_FIRST_ANCHOR", () => {
            const scene = new ShapeEditorScene()
            const p0 = { x: 10, y: 50 }
            scene.selectPenTool()

            expect(scene.penCreateTool.state).to.equal(State.READY)
            scene.pointerDownAt(p0)

            expect(scene.penCreateTool.state).to.equal(State.DOWN_ADD_FIRST_ANCHOR)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([1, 0])
        })
        describe("create path", () => {
            it("DOWN_ADD_FIRST_ANCHOR --up--> ACTIVE", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 10, y: 50 }
                scene.selectPenTool()
                scene.pointerDownAt(p0)

                expect(scene.penCreateTool.state).to.equal(State.DOWN_ADD_FIRST_ANCHOR)
                scene.pointerUp()

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)}`)
                expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([1, 0])
            })
            it("DOWN_ADD_FIRST_ANCHOR --move--> DOWN_DRAG_FIRST_ANCHOR", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                scene.selectPenTool()
                scene.pointerDownAt(p0)

                expect(scene.penCreateTool.state).to.equal(State.DOWN_ADD_FIRST_ANCHOR)
                scene.pointerMoveTo(p1)

                expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_FIRST_ANCHOR)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)}`)
                expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleMirroredAt(p0, p1)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([1, 2])
            })
            it("DOWN_DRAG_FIRST_ANCHOR --up--> ACTIVE", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                scene.selectPenTool()
                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p1)

                expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_FIRST_ANCHOR)
                scene.pointerUp()

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)}`)
                expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleMirroredAt(p0, p1)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([1, 2])
            })
        })
        describe("continue path", () => {
            it("ACTIVE --down--> DOWN_ADD_ANCHOR", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 130, y: 60 }
                scene.selectPenTool()
                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p1)
                scene.pointerUp()

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                scene.pointerDownAt(p2)

                expect(scene.penCreateTool.state).to.equal(State.DOWN_ADD_ANCHOR)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)}`)
                expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
            })
            describe("drag S: move,up", () => {
                it("DOWN_ADD_ANCHOR --move--> DOWN_DRAG_ANCHOR_S", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }
                    const p2p3 = mirrorPoint(p2, p3)
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()
                    scene.pointerDownAt(p2)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_ADD_ANCHOR)
                    scene.pointerMoveTo(p3)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_S)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p3)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
                })
                it("DOWN_DRAG_ANCHOR_S --up--> ACTIVE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }
                    const p2p3 = mirrorPoint(p2, p3)
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()
                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_S)
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)

                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p3)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
                })
            })
            describe("drag SAA: down,move,alt", () => {
                it("DOWN_DRAG_ANCHOR_S --alt down--> DOWN_DRAG_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }
                    const p2p3 = mirrorPoint(p2, p3)
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()
                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_S)
                    scene.keydown("AltLeft")

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p3)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
                })
                it("DOWN_DRAG_EDGE --alt down, move--> DOWN_DRAG_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }
                    const p2p3 = mirrorPoint(p2, p3)
                    const p4 = { x: 220, y: 50 }
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()
                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)
                    scene.keydown("AltLeft")

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
                    scene.pointerMoveTo(p4)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    // note: p4 is not in the outline because it's for the upcoming segment
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    // note: p4 is in the handle
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
                })
                it("DOWN_DRAG_EDGE --alt down, move,up--> ACTIVE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }
                    const p2p3 = mirrorPoint(p2, p3)
                    const p4 = { x: 220, y: 50 }
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()
                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)
                    scene.keydown("AltLeft")
                    scene.pointerMoveTo(p4)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
                })
                // THIS ONE DOES NOT LOOK/FEEL RIGHT...
                // the order in which we release the alt key/pointer should not matter
                // at the moment, releasing the alt key immediatly switched back from SAA to S
                // instead release alt key, move more than Shape.DRAG_START_DISTANCE, and only then switch from SAA to S
                it("DOWN_DRAG_EDGE (S) --down, move, alt down, move, alt up, move, up--> DOWN_DRAG_ANCHOR_S", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }
                    const p4 = { x: 220, y: 50 }
                    const p5 = { x: 240, y: 50 }

                    const p2p5 = mirrorPoint(p2, p5)
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()

                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)
                    scene.keydown("AltLeft")
                    scene.pointerMoveTo(p4)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
                    scene.keyup("AltLeft")
                    // move more than Shape.DRAG_START_DISTANCE
                    scene.pointerMoveTo(p5)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_S)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p5)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p5)).to.be.true
                    expect(scene.hasHandleAt(p2, p5)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

                    scene.pointerUp()
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p5)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p5)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p5)).to.be.true
                    expect(scene.hasHandleAt(p2, p5)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
                })
                it("DOWN_DRAG_EDGE (S) --down, move, alt down, move, alt up, up--> ACTIVE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }
                    const p4 = { x: 220, y: 50 }
                    const p2p3 = mirrorPoint(p2, p3)
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()

                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)
                    scene.keydown("AltLeft")
                    scene.pointerMoveTo(p4)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
                    scene.keyup("AltLeft")

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    // note: p4 is not in the outline because it's for the upcoming segment
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    // note: p4 is in the handle
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

                    scene.pointerUp()
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
                })
                it("DOWN_DRAG_EDGE (S) --down, move, alt down, move, up, alt up--> DOWN_DRAG_ANCHOR_S", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }
                    const p4 = { x: 220, y: 50 }
                    const p2p3 = mirrorPoint(p2, p3)

                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()

                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)
                    scene.keydown("AltLeft")
                    scene.pointerMoveTo(p4)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

                    scene.keyup("AltLeft")
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
                })
                // TODO: we need to test that the next segments do use p4
            })

            describe("drag EA: down,alt,move", () => {
                it("DOWN_ADD_ANCHOR --Alt down & move--> DOWN_DRAG_ANCHOR_EA", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }
                    const p2p3 = mirrorPoint(p2, p3)
                    scene.selectPenTool()
                    scene.pointerClickAt(p0)

                    scene.pointerDownAt(p1)
                    expect(scene.penCreateTool.state).to.equal(State.DOWN_ADD_ANCHOR)
                    scene.keydown("AltLeft") // this could be a state too
                    expect(scene.penCreateTool.state).to.equal(State.DOWN_ADD_ANCHOR)
                    scene.pointerMoveTo(p2)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_EA)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasHandleAt(p1, p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("DOWN_DRAG_ANCHOR_EA --move--> DOWN_DRAG_ANCHOR_EA", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }

                    scene.selectPenTool()
                    scene.pointerClickAt(p0)
                    scene.pointerDownAt(p1)
                    scene.keydown("AltLeft")
                    scene.pointerMoveTo(p2)

                    scene.pointerMoveTo(p3)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_EA)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasHandleAt(p1, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("DOWN_DRAG_ANCHOR_EA --up--> DOWN_DRAG_ANCHOR (EA)", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 120, y: 70 }
                    const p2 = { x: 130, y: 60 }
                    const p3 = { x: 200, y: 110 }

                    scene.selectPenTool()
                    scene.pointerClickAt(p0)
                    scene.pointerDownAt(p1)
                    scene.keydown("AltLeft")
                    scene.pointerMoveTo(p2)
                    scene.pointerMoveTo(p3)

                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasHandleAt(p1, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
            })
        })
        describe("close path", () => {
            describe("down on edge", () => {
                it("ACTIVE --down edge--> DOWN_CLOSE_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 150 }
                    const p1 = { x: 100, y: 50 }
                    const p2 = { x: 180, y: 120 }
                    scene.selectPenTool()
                    scene.pointerClickAt(p0)
                    scene.pointerClickAt(p1)
                    scene.pointerClickAt(p2)
                    scene.pointerDownAt(p0)
                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])
                })
                it("DOWN_CLOSE_EDGE --up--> READY", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 150 }
                    const p1 = { x: 100, y: 50 }
                    const p2 = { x: 180, y: 120 }
                    scene.selectPenTool()
                    scene.pointerClickAt(p0)
                    scene.pointerClickAt(p1)
                    scene.pointerClickAt(p2)
                    scene.pointerDownAt(p0)
                    scene.pointerUp()
                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])
                })
                it("DOWN_CLOSE_EDGE --move--> DRAG_CLOSE_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 150 }
                    const p1 = { x: 100, y: 50 }
                    const p2 = { x: 180, y: 120 }
                    const p3 = { x: 0, y: 80 }
                    const p0p3 = mirrorPoint(p0, p3)
                    scene.selectPenTool()
                    scene.pointerClickAt(p0)
                    scene.pointerClickAt(p1)
                    scene.pointerClickAt(p2)
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p3)
                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`AE ${p(p0p3)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p0, p0p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
                })
                it("DRAG_CLOSE_EDGE --up--> READY", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 10, y: 150 }
                    const p1 = { x: 100, y: 50 }
                    const p2 = { x: 180, y: 120 }
                    const p3 = { x: 0, y: 80 }
                    const p0p3 = mirrorPoint(p0, p3)
                    scene.selectPenTool()
                    scene.pointerClickAt(p0)
                    scene.pointerClickAt(p1)
                    scene.pointerClickAt(p2)
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p3)
                    scene.pointerUp()
                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`AE ${p(p0p3)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`AE ${p(p0p3)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p0, p0p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
                })
            })
            describe("down on curve", () => {
                it("ACTIVE --down edge--> DOWN_CLOSE_CURVE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 20, y: 150 }
                    const p1 = { x: 10, y: 100 }
                    const p2 = { x: 100, y: 50 }
                    const p3 = { x: 180, y: 120 }
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()
                    scene.pointerClickAt(p2)
                    scene.pointerClickAt(p3)
                    scene.pointerDownAt(p0)
                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_CURVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)} E ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
                })
                it("DOWN_CLOSE_CURVE --up--> READY", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 20, y: 150 }
                    const p1 = { x: 10, y: 100 }
                    const p2 = { x: 100, y: 50 }
                    const p3 = { x: 180, y: 120 }
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()
                    scene.pointerClickAt(p2)
                    scene.pointerClickAt(p3)
                    scene.pointerDownAt(p0)
                    scene.pointerUp()
                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
                })
                it("DOWN_CLOSE_CURVE (curve+line+line) --move--> DRAG_CLOSE_CURVE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 20, y: 150 }
                    const p1 = { x: 10, y: 100 }
                    const p2 = { x: 100, y: 50 }
                    const p3 = { x: 180, y: 120 }
                    const p4 = { x: 5, y: 90 }
                    const p0p4 = mirrorPoint(p0, p4)
                    const p1r = { x: 7.63, y: 100.53 }
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()
                    scene.pointerClickAt(p2)
                    scene.pointerClickAt(p3)
                    scene.pointerDownAt(p0)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_CURVE)
                    scene.pointerMoveTo(p4)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_CURVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`SAA ${p(p0p4)} ${p(p0)} ${p(p1r)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)} E ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleMirroredAt(p0, p4)).to.be.true
                    expect(scene.hasHandleAt(p0, p1r)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 2])
                })
                it("DOWN_CLOSE_CURVE (curve+curve) --move--> DRAG_CLOSE_CURVE", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 20, y: 150 }
                    const p1 = { x: 10, y: 100 }
                    const p2 = { x: 100, y: 150 }
                    const p3 = { x: 110, y: 210 }
                    const p4 = { x: 30, y: 110 }
                    const p1r = { x: 32.37, y: 100.53 }
                    const p2p3 = mirrorPoint(p2, p3)
                    const p0p4 = mirrorPoint(p0, p4)

                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()

                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)
                    scene.pointerUp()

                    scene.pointerDownAt(p0)
                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_CURVE)
                    scene.pointerMoveTo(p4)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_CURVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`SAA ${p(p0p4)} ${p(p0)} ${p(p1r)} S ${p(p2p3)} ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)

                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasHandleAt(p0, p1r)).to.be.true
                    expect(scene.hasHandleMirroredAt(p0, p4)).to.be.true

                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                    expect(scene.hasHandleAt(p2, p3)).to.be.true

                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 4])
                })
                it("DRAG_CLOSE_CURVE --up--> READY", () => {
                    const scene = new ShapeEditorScene()
                    const p0 = { x: 20, y: 150 }
                    const p1 = { x: 10, y: 100 }
                    const p2 = { x: 100, y: 50 }
                    const p3 = { x: 180, y: 120 }
                    const p4 = { x: 5, y: 90 }
                    const p0p4 = mirrorPoint(p0, p4)
                    const p1r = { x: 7.63, y: 100.53 }
                    scene.selectPenTool()
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p1)
                    scene.pointerUp()
                    scene.pointerClickAt(p2)
                    scene.pointerClickAt(p3)
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p4)
                    scene.pointerUp()
                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`SAA ${p(p0p4)} ${p(p0)} ${p(p1r)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`SAA ${p(p0p4)} ${p(p0)} ${p(p1r)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleMirroredAt(p0, p4)).to.be.true
                    expect(scene.hasHandleAt(p0, p1r)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 2])
                })
            })
        })
    })
    describe("continueShape(...)", () => {
        it("continue E", () => {
            const scene = new ShapeEditorScene()
            const p0 = { x: 20, y: 150 }
            const p1 = { x: 10, y: 100 }
            const p2 = { x: 100, y: 50 }

            // GIVEN we draw a line
            scene.selectPenTool()
            scene.pointerClickAt(p0)
            scene.pointerClickAt(p1)

            // WHEN outline and decorations looks a follows
            function expectPenCreateState() {
                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p1)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 0])
            }
            expectPenCreateState()

            // WHEN we switch to another tool and back and click on the end of the line
            scene.selectArrangeTool()
            scene.selectPenTool()
            scene.pointerClickAt(p1)

            // THEN outline an decorations look the same
            expectPenCreateState()

            // THEN we can continue drawing
            scene.pointerClickAt(p2)
            scene.pointerClickAt(p0)
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
        })
        // we might only need to handle state that return to ACTIVE?
        it("variant of DOWN_DRAG_ANCHOR_S --up--> ACTIVE", () => {
            const scene = new ShapeEditorScene()
            const p0 = { x: 10, y: 50 }
            const p1 = { x: 120, y: 70 }
            const p2 = { x: 130, y: 60 }
            const p3 = { x: 200, y: 110 }
            const p2p3 = mirrorPoint(p2, p3)

            scene.selectPenTool()

            scene.pointerDownAt(p0)
            scene.pointerMoveTo(p1)
            scene.pointerUp()

            scene.pointerDownAt(p2)
            scene.pointerMoveTo(p3)
            scene.pointerUp()

            // TODO: here we also need to check which type of handle we have!!!

            expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasHandleAt(p0, p1)).to.be.true
            expect(scene.hasAnchorAt(p2)).to.be.true
            expect(scene.hasHandleAt(p2, p3)).to.be.true
            expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

            // WHEN we switch to another tool and back and click on the end of the line
            scene.selectArrangeTool()
            scene.selectPenTool()
            // a click on the end will continue without an anchor
            scene.pointerClickAt(p2)

            expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} AE ${p(p2p3)} ${p(p2)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} AE ${p(p2p3)} ${p(p2)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasHandleAt(p0, p1)).to.be.true
            expect(scene.hasAnchorAt(p2)).to.be.true
            // expect(scene.hasHandleAt(p2, p3)).to.be.true
            expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
        })

        it("variant of DOWN_DRAG_EDGE --alt down, move,up--> ACTIVE", () => {
            const scene = new ShapeEditorScene()
            const p0 = { x: 10, y: 50 }
            const p1 = { x: 120, y: 70 }
            const p2 = { x: 130, y: 60 }
            const p3 = { x: 200, y: 110 }
            const p2p3 = mirrorPoint(p2, p3)
            const p4 = { x: 220, y: 50 }
            scene.selectPenTool()
            scene.pointerDownAt(p0)
            scene.pointerMoveTo(p1)
            scene.pointerUp()
            scene.pointerDownAt(p2)
            scene.pointerMoveTo(p3)
            scene.keydown("AltLeft")
            scene.pointerMoveTo(p4)

            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
            scene.pointerUp()

            function expectPenCreateState() {
                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p3)} ${p(p2)} ${p(p4)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                expect(scene.hasHandleAt(p2, p4)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
            }
            expectPenCreateState()

            // WHEN we switch to another tool and back and click on the end of the line
            scene.selectArrangeTool()
            scene.selectPenTool()
            scene.pointerClickAt(p2)

            // click on the end drops the forward handle
            expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} AE ${p(p2p3)} ${p(p2)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} AE ${p(p2p3)} ${p(p2)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasHandleAt(p0, p1)).to.be.true
            expect(scene.hasAnchorAt(p2)).to.be.true
            expect(scene.hasHandleAt(p2, p2p3)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
        })
        describe("next to last", () => {
            it("ANCHOR_EDGE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendEdge(p1)
                path.appendEdge(p2)
                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p2)
                scene.selectPenTool()
                scene.pointerClickAt(p2)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])
            })
            it("ANCHOR_EDGE_ANGLE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }
                const p3 = { x: 280, y: 150 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendEdgeAngle(p1, p2)
                path.appendEdge(p3)
                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p3)
                scene.selectPenTool()
                scene.pointerClickAt(p3)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p1)).to.be.true
                expect(scene.hasHandleAt(p1, p2)).to.be.true
                expect(scene.hasAnchorAt(p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
            })
            it("ANCHOR_ANGLE_EDGE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 130, y: 60 }
                const p3 = { x: 200, y: 110 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendAngleEdge(p1, p2)
                path.appendEdge(p3)
                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p2)
                scene.selectPenTool()
                scene.pointerClickAt(p3)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasAnchorAt(p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])
            })
            it("ANCHOR_SYMMETRIC", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }
                const p3 = mirrorPoint(p2, p1)
                const p4 = { x: 140, y: 150 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendSymmetric(p1, p2)
                path.appendEdge(p4)
                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p2)
                scene.selectPenTool()
                scene.pointerClickAt(p4)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p2, p3)).to.be.true
                expect(scene.hasAnchorAt(p4)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
            })
            it("ANCHOR_SMOOTH_ANGLE_ANGLE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }
                const p3 = { x: 220, y: 50 }
                const p4 = { x: 140, y: 150 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendSmoothAngleAngle(p1, p2, p3)
                path.appendEdge(p4)
                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p2)
                scene.selectPenTool()
                scene.pointerClickAt(p4)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p2, p3)).to.be.true
                expect(scene.hasAnchorAt(p4)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
            })
            it("ANCHOR_ANGLE_ANGLE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }
                const p3 = { x: 220, y: 50 }
                const p4 = { x: 140, y: 150 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendAngleAngle(p1, p2, p3)
                path.appendEdge(p4)
                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p2)
                scene.selectPenTool()
                scene.pointerClickAt(p4)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p2, p3)).to.be.true
                expect(scene.hasAnchorAt(p4)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
            })

        })
        describe("last", () => {
            it("ANCHOR_EDGE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendEdge(p1)
                path.appendEdge(p2)
                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p2)
                scene.selectPenTool()
                scene.pointerClickAt(p2)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])
            })
            it("ANCHOR_EDGE_ANGLE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }
                const p3 = { x: 280, y: 150 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendEdge(p1)
                path.appendEdgeAngle(p2, p3)

                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p2)
                scene.selectPenTool()
                scene.pointerClickAt(p2)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p1)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p2, p3)).to.be.false
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)}`)
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])
            })
            it("ANCHOR_ANGLE_EDGE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 130, y: 60 }
                const p3 = { x: 200, y: 110 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendEdge(p1)
                path.appendAngleEdge(p2, p3)

                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p3)
                scene.selectPenTool()
                scene.pointerClickAt(p3)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p1)).to.be.true
                expect(scene.hasAnchorAt(p3)).to.be.true
                expect(scene.hasHandleAt(p3, p2)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
            })
            it("ANCHOR_SYMMETRIC", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }
                const p3 = { x: 140, y: 150 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendEdge(p1)
                path.appendSymmetric(p2, p3)

                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p3)
                scene.selectPenTool()
                scene.pointerClickAt(p3)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p1)).to.be.true
                expect(scene.hasAnchorAt(p3)).to.be.true
                expect(scene.hasHandleAt(p3, p2)).to.be.true
                // NOTE:continue path actually changes a symmetric anchor into an AE anchor
                // expect(scene.hasHandleMirroredAt(p3, p2)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
            })
            it("ANCHOR_SMOOTH_ANGLE_ANGLE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }
                const p3 = { x: 220, y: 50 }
                const p4 = { x: 140, y: 150 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendEdge(p1)
                path.appendSmoothAngleAngle(p2, p3, p4)
                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p3)
                scene.selectPenTool()
                scene.pointerClickAt(p3)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p1)).to.be.true
                expect(scene.hasAnchorAt(p3)).to.be.true
                expect(scene.hasHandleAt(p3, p2)).to.be.true
                expect(scene.hasHandleAt(p3, p4)).to.be.false
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} AE ${p(p2)} ${p(p3)}`)
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
            })
            it("ANCHOR_ANGLE_ANGLE", () => {
                const scene = new ShapeEditorScene()

                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 200, y: 110 }
                const p3 = { x: 220, y: 50 }
                const p4 = { x: 140, y: 150 }

                const path = new PathShape()

                path.appendEdge(p0)
                path.appendEdge(p1)
                path.appendAngleAngle(p2, p3, p4)
                scene.addShape(path)

                scene.selectArrangeTool()
                scene.pointerClickAt(p3)
                scene.selectPenTool()
                scene.pointerClickAt(p3)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p1)).to.be.true
                expect(scene.hasAnchorAt(p3)).to.be.true
                expect(scene.hasHandleAt(p3, p2)).to.be.true
                expect(scene.hasHandleAt(p3, p4)).to.be.false
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} AE ${p(p2)} ${p(p3)}`)
                expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
            })
        })
        describe("continue at start of path by reversing path", () => {
            it("use case", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 20, y: 150 }
                const p1 = { x: 10, y: 100 }
                const p2 = { x: 100, y: 50 }

                // GIVEN we draw a line
                scene.selectPenTool()
                scene.pointerClickAt(p0)
                scene.pointerClickAt(p1)

                // WHEN we switch to another tool and back and click on the end of the line
                scene.selectArrangeTool()
                scene.selectPenTool()
                scene.pointerClickAt(p0)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p1)} E ${p(p0)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p1)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 0])

                // THEN we can continue drawing
                scene.pointerClickAt(p2)
                scene.pointerClickAt(p1)

                expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p1)} E ${p(p0)} E ${p(p2)} Z`)
            })
            it("regression: draw angle, draw angle, switch tool to arrange and back, continue at start -> failure", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 130, y: 60 }
                const p3 = { x: 200, y: 110 }
                const p2p3 = mirrorPoint(p2, p3)
                scene.selectPenTool()

                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p1)
                scene.pointerUp()

                scene.pointerDownAt(p2)
                scene.pointerMoveTo(p3)
                scene.pointerUp()

                // WHEN we switch to another tool and back and click on the end of the line
                scene.selectArrangeTool()
                scene.selectPenTool()
                scene.pointerClickAt(p0)

                scene.pointerClickAt(p2)
            })
            it("regression: case as above, but then drag on 2nd point to close", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 10, y: 50 }
                const p1 = { x: 120, y: 70 }
                const p2 = { x: 130, y: 60 }
                const p3 = { x: 200, y: 110 }
                const p2p3 = mirrorPoint(p2, p3)

                const p4 = { x: 150, y: 40 }
                const p2p4 = mirrorPoint(p2, p4)
                const p2r = mirrorPointRotated(p2p3, p2, p2p4)

                scene.selectPenTool()

                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p1)
                scene.pointerUp()

                scene.pointerDownAt(p2)
                scene.pointerMoveTo(p3)
                scene.pointerUp()

                // WHEN we switch to another tool and back and click on the end of the line
                scene.selectArrangeTool()
                scene.selectPenTool()
                scene.pointerClickAt(p0)

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} AE ${p(p1)} ${p(p0)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} AE ${p(p1)} ${p(p0)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleAt(p2, p2p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                scene.pointerDownAt(p2)

                expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_CURVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p2)} ${p(p2p3)} AE ${p(p1)} ${p(p0)} Z`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} AE ${p(p1)} ${p(p0)}`)

                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleAt(p2, p2p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                scene.pointerMoveTo(p4)

                expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_CURVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p2p4)} ${p(p2)} ${p(p2r)} AE ${p(p1)} ${p(p0)} Z`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} AE ${p(p1)} ${p(p0)}`)

                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleAt(p2, p2r)).to.be.true
                expect(scene.hasHandleMirroredAt(p2, p4)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

                scene.pointerUp()

                expect(scene.penCreateTool.state).to.equal(State.READY)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p2p4)} ${p(p2)} ${p(p2r)} AE ${p(p1)} ${p(p0)} Z`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`SAA ${p(p2p4)} ${p(p2)} ${p(p2r)} AE ${p(p1)} ${p(p0)} Z`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleAt(p2, p2r)).to.be.true
                expect(scene.hasHandleMirroredAt(p2, p4)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
            })
            // TODO: split the above test into multiple ones? or: write unit tests where have all edge type in the beginning?
            // feature?: when we click to continue, should we be able to drag?
        })
        describe("drag", () => {
            it("continue and drag at END of path", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 10, y: 50 }
                const p1 = { x: 30, y: 70 }
                const p2 = { x: 70, y: 50 }
                const p3 = { x: 60, y: 40 }
                const p2p3 = mirrorPoint(p2, p3)

                const p4 = { x: 90, y: 30 }
                const p2p4 = { x: 60, y: 60 }

                scene.selectPenTool()

                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p1)
                scene.pointerUp()

                scene.pointerDownAt(p2)
                scene.pointerMoveTo(p3)
                scene.pointerUp()

                // WHEN we switch to another tool and back and click on the end of the line
                scene.selectArrangeTool()
                scene.selectPenTool()

                scene.pointerDownAt(p2)

                // expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleAt(p2, p2p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                // moving no more than Shape.DRAG_START_DISTANCE should not change the path yet
                scene.pointerMoveTo({ x: p2.x - 0.5, y: p2.y + 0.5 })

                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleAt(p2, p2p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                scene.pointerMoveTo(p4)

                // expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p4)} ${p(p2)} ${p(p4)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} S ${p(p2p3)} ${p(p2)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleAt(p2, p2p4)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

                scene.pointerUp()

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p4)} ${p(p2)} ${p(p4)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} SAA ${p(p2p4)} ${p(p2)} ${p(p4)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleAt(p2, p2p4)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
            })
            it("continue and drag at START of path", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 10, y: 50 }
                const p1 = { x: 30, y: 70 }
                const p2 = { x: 70, y: 50 }
                const p3 = { x: 60, y: 40 }

                const p4 = { x: 20, y: 40 }
                const p0p4 = { x: -10, y: 70 }

                const p5 = { x: 0, y: 40 }
                const p0p5 = p1

                scene.selectPenTool()

                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p1)
                scene.pointerUp()

                scene.pointerDownAt(p2)
                scene.pointerMoveTo(p3)
                scene.pointerUp()

                // WHEN we switch to another tool and back and click on the end of the line
                scene.selectArrangeTool()
                scene.selectPenTool()

                scene.pointerDownAt(p0)

                // expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} AE ${p(p1)} ${p(p0)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} AE ${p(p1)} ${p(p0)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                // moving no more than Shape.DRAG_START_DISTANCE should not change the path yet
                scene.pointerMoveTo({ x: p0.x - 0.5, y: p0.y + 0.5 })

                // expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} AE ${p(p1)} ${p(p0)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} AE ${p(p1)} ${p(p0)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p1)).to.be.true
                expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                scene.pointerMoveTo(p4)

                // expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} SAA ${p(p0p4)} ${p(p0)} ${p(p4)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} AE ${p(p1)} ${p(p0)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p4)).to.be.true
                expect(scene.hasHandleAt(p0, p0p4)).to.be.true
                expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

                scene.pointerUp()

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} SAA ${p(p0p4)} ${p(p0)} ${p(p4)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} SAA ${p(p0p4)} ${p(p0)} ${p(p4)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p4)).to.be.true
                expect(scene.hasHandleAt(p0, p0p4)).to.be.true
                expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

                // REGRESSION:
                scene.selectArrangeTool()
                scene.selectPenTool()

                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p5)

                // expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} SAA ${p(p0p5)} ${p(p0)} ${p(p5)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} SAA ${p(p0p4)} ${p(p0)} ${p(p4)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p0p5)).to.be.true
                expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

                scene.pointerUp()

                expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} SAA ${p(p0p5)} ${p(p0)} ${p(p5)}`)
                expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p3)} ${p(p2)} SAA ${p(p0p5)} ${p(p0)} ${p(p5)}`)
                expect(scene.hasAnchorAt(p0)).to.be.true
                expect(scene.hasAnchorAt(p2)).to.be.true
                expect(scene.hasHandleAt(p0, p0p5)).to.be.true
                expect(scene.hasHandleMirroredAt(p2, p3)).to.be.true
                expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])
            })

            it("regression: create edge-symmetric path, continue and drag at start, then click both ends", () => {
                const scene = new ShapeEditorScene()
                const p0 = { x: 10, y: 50 }
                const p1 = { x: 30, y: 70 }
                const p2 = { x: 70, y: 50 }
                const p3 = { x: 60, y: 40 }
                const p4 = { x: 20, y: 40 }
                const p5 = { x: 0, y: 40 }
                const p0p4 = { x: -10, y: 70 }
                const p2p3 = { x: 80, y: 60 }

                scene.selectPenTool()

                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p1)
                scene.pointerUp()

                scene.pointerDownAt(p2)
                scene.pointerMoveTo(p3)
                scene.pointerUp()

                scene.selectArrangeTool()
                scene.selectPenTool()

                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p4)
                scene.pointerUp()

                scene.selectArrangeTool()
                scene.selectPenTool()

                scene.pointerDownAt(p2)
                scene.pointerUp()

                scene.pointerDownAt(p0)
                scene.pointerMoveTo(p5)
                scene.pointerUp()

                expect(scene.penCreateTool.state).to.equal(State.READY)
                // THIS IS NOT THE EXPECTED SHAPE
                // I WILL NEED TO CREATE UNIT TESTS WHICH COVER ALL ANCHOR VARIANTS WHEN CLOSING A PATH FOR BOTH CLICK AND DRAG
                // expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`SAA ${p(p5)} ${p(p0)} ${p(p0p5)} AE ${p(p2p3)} ${p(p2)} Z`)
            })
        })
        describe("anchor state coverage", () => {
            describe("continue click", () => {
                it("ANCHOR_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    scene.addShape(path)

                    scene.pointerClickAt(p1)
                    scene.selectPenTool()

                    scene.pointerDownAt(p1)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 0])

                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 0])
                })
                it("ANCHOR_EDGE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 600, y: 470 }
                    path.appendEdge(p0)
                    path.appendEdgeAngle(p1, p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p1)
                    scene.selectPenTool()

                    scene.pointerDownAt(p1)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 0])

                    scene.pointerUp()

                    // THEN click drops forward anchor
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 0])
                })
                it("ANCHOR_ANGLE_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 600, y: 470 }
                    path.appendEdge(p0)
                    path.appendAngleEdge(p1, p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()

                    scene.pointerDownAt(p2)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("ANCHOR_SYMMETRIC", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 320, y: 470 }
                    path.appendEdge(p0)
                    path.appendSymmetric(p1, p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()

                    scene.pointerDownAt(p2)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} S ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} S ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    scene.pointerUp()

                    // THEN click drops forward anchor
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("ANCHOR_SMOOTH_ANGLE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 600, y: 470 }
                    const p3 = mirrorPoint(p2, p1)
                    path.appendEdge(p0)
                    path.appendSmoothAngleAngle(p1, p2, p3)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()

                    scene.pointerDownAt(p2)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1)} ${p(p2)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1)} ${p(p2)} ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    scene.pointerUp()

                    // THEN click drops forward anchor
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("ANCHOR_ANGLE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 600, y: 470 }
                    const p3 = mirrorPoint(p2, p1)
                    path.appendEdge(p0)
                    path.appendAngleAngle(p1, p2, p3)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()

                    scene.pointerDownAt(p2)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} AA ${p(p1)} ${p(p2)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} AA ${p(p1)} ${p(p2)} ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    scene.pointerUp()

                    // THEN click drops forward anchor
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
            })
            describe("continue drag", () => {
                it("ANCHOR_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 320, y: 200 }
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    scene.addShape(path)

                    scene.pointerClickAt(p1)
                    scene.selectPenTool()

                    scene.pointerDownAt(p1)
                    scene.pointerMoveTo(p2)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasHandleAt(p1, p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p2)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasHandleAt(p1, p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("ANCHOR_EDGE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 600, y: 470 }
                    const p3 = { x: 320, y: 240 }
                    path.appendEdge(p0)
                    path.appendEdgeAngle(p1, p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p1)
                    scene.selectPenTool()

                    scene.pointerDownAt(p1)
                    scene.pointerMoveTo(p3)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasHandleAt(p1, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    scene.pointerUp()

                    // THEN click drops forward anchor
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} EA ${p(p1)} ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasHandleAt(p1, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("ANCHOR_ANGLE_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 600, y: 470 }

                    const p3 = { x: 320, y: 240 }
                    const p1r = mirrorPointRotated(p1, p2, p3)

                    path.appendEdge(p0)
                    path.appendAngleEdge(p1, p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()

                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)

                    // before:  p1 p2 x
                    // after : p1r p2 p3

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} AE ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1r)).to.be.true
                    expect(scene.hasHandleAt(p2, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1r)).to.be.true
                    expect(scene.hasHandleAt(p2, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
                })
                it("ANCHOR_SYMMETRIC", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 320, y: 470 }

                    const p3 = { x: 320, y: 240 }
                    const p1r = mirrorPointRotated(p1, p2, p3)

                    path.appendEdge(p0)
                    path.appendSymmetric(p1, p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()

                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p3)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} S ${p(p1)} ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1r)).to.be.true
                    expect(scene.hasHandleAt(p2, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                    scene.pointerUp()

                    // THEN click drops forward anchor
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p3)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1r)).to.be.true
                    expect(scene.hasHandleAt(p2, p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
                })
                it("ANCHOR_SMOOTH_ANGLE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 600, y: 470 }
                    const p3 = mirrorPoint(p2, p1)

                    const p4 = { x: 320, y: 240 }
                    const p1r = mirrorPointRotated(p1, p2, p4)

                    path.appendEdge(p0)
                    path.appendSmoothAngleAngle(p1, p2, p3)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()

                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p4)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p4)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1)} ${p(p2)} ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1r)).to.be.true
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                    scene.pointerUp()

                    // THEN click drops forward anchor
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p4)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p4)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1r)).to.be.true
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
                })
                it("ANCHOR_ANGLE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 620, y: 460 }
                    const p2 = { x: 600, y: 470 }
                    const p3 = { x: 550, y: 150 }
                    const p4 = { x: 320, y: 240 }
                    const p1r = mirrorPointRotated(p1, p2, p4)

                    path.appendEdge(p0)
                    path.appendAngleAngle(p1, p2, p3)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()

                    scene.pointerDownAt(p2)
                    scene.pointerMoveTo(p4)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CONTINUE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p4)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} AA ${p(p1)} ${p(p2)} ${p(p3)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1r)).to.be.true
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                    scene.pointerUp()

                    // THEN click drops forward anchor
                    expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p4)}`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(p1r)} ${p(p2)} ${p(p4)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p2, p1r)).to.be.true
                    expect(scene.hasHandleAt(p2, p4)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
                })
            })
            // TODO: continue drag and alt key
            describe("close click", () => {
                it("ANCHOR_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 320, y: 460 }
                    const p2 = { x: 620, y: 460 }
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    path.appendEdge(p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()
                    scene.pointerClickAt(p2)

                    // CLOSE DOWN
                    scene.pointerDownAt(p0)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])
                })
                it("ANCHOR_EDGE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 320, y: 460 }
                    const p2 = { x: 620, y: 460 }
                    path.appendEdgeAngle(p0, p1)
                    path.appendEdge(p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()
                    scene.pointerClickAt(p2)

                    // CLOSE DOWN
                    scene.pointerDownAt(p0)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_CURVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p0, p1)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("ANCHOR_ANGLE_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 10, y: 460 }
                    const p1 = { x: 10, y: 50 }
                    const p2 = { x: 320, y: 460 }
                    const p3 = { x: 620, y: 460 }
                    path.appendAngleEdge(p0, p1)
                    path.appendEdge(p2)
                    path.appendEdge(p3)
                    scene.addShape(path)

                    scene.pointerClickAt(p3)
                    scene.selectPenTool()
                    scene.pointerClickAt(p3)

                    // CLOSE DOWN
                    scene.pointerDownAt(p1)

                    expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`AE ${p(p0)} ${p(p1)} E ${p(p2)} E ${p(p3)}`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`E ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])
                })
                it("ANCHOR_SYMMETRIC", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 10, y: 260 }
                    const p1p0 = mirrorPoint(p1, p0)
                    const p2 = { x: 620, y: 60 }
                    path.appendSymmetric(p0, p1)
                    path.appendEdge(p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()
                    scene.pointerClickAt(p2)

                    // CLOSE DOWN
                    scene.pointerDownAt(p1)

                    // expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p1)} ${p(p1p0)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p0)} ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p1, p1p0)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p1)} ${p(p1p0)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p1)} ${p(p1p0)} E ${p(p2)} Z`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p1, p1p0)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("ANCHOR_SMOOTH_ANGLE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 10, y: 260 }
                    const p2 = mirrorPoint(p1, p0)
                    const p3 = { x: 620, y: 60 }
                    path.appendSmoothAngleAngle(p0, p1, p2)
                    path.appendEdge(p3)

                    scene.addShape(path)

                    scene.pointerClickAt(p3)
                    scene.selectPenTool()
                    scene.pointerClickAt(p3)

                    // CLOSE DOWN
                    scene.pointerDownAt(p1)

                    // expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p1)} ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`SAA ${p(p0)} ${p(p1)} ${p(p2)} E ${p(p3)}`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p1)} ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p1)} ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
                it("ANCHOR_ANGLE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 10, y: 260 }
                    const p2 = mirrorPoint(p1, p0)
                    const p3 = { x: 620, y: 60 }
                    path.appendAngleAngle(p0, p1, p2)
                    path.appendEdge(p3)
                    scene.addShape(path)

                    scene.pointerClickAt(p3)
                    scene.selectPenTool()
                    scene.pointerClickAt(p3)

                    // CLOSE DOWN
                    scene.pointerDownAt(p1)

                    // expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p1)} ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`AA ${p(p0)} ${p(p1)} ${p(p2)} E ${p(p3)}`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`EA ${p(p1)} ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p1)} ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p2)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])
                })
            })
            describe("close drag", () => {
                it("ANCHOR_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 320, y: 460 }
                    const p2 = { x: 620, y: 460 }
                    const p3 = { x: 40, y: 30 }
                    path.appendEdge(p0)
                    path.appendEdge(p1)
                    path.appendEdge(p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()
                    scene.pointerClickAt(p2)

                    // CLOSE DOWN
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p3)

                    // we began with: X p0 X
                    // and change to: p3m p0 X
                    const p3m = mirrorPoint(p0, p3)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`AE ${p(p3m)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p0, p3m)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`AE ${p(p3m)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`AE ${p(p3m)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p0, p3m)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
                })
                it("ANCHOR_EDGE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 20, y: 20 }
                    const p1 = { x: 320, y: 460 }
                    const p2 = { x: 620, y: 460 }
                    const p3 = { x: 40, y: 30 }
                    path.appendEdgeAngle(p0, p1)
                    path.appendEdge(p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()
                    scene.pointerClickAt(p2)

                    // CLOSE DOWN
                    scene.pointerDownAt(p0)
                    scene.pointerMoveTo(p3)

                    // we began with: X p0 p1
                    // and change to: p3m p0 p1r
                    const p3m = mirrorPoint(p0, p3)
                    const p1r = mirrorPointRotated(p1, p0, p3m)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_CURVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p3m)} ${p(p0)} ${p(p1r)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p0, p3m)).to.be.true
                    expect(scene.hasHandleAt(p0, p1r)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p3m)} ${p(p0)} ${p(p1r)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`SAA ${p(p3m)} ${p(p0)} ${p(p1r)} E ${p(p2)} Z`)
                    expect(scene.hasAnchorAt(p0)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p0, p3m)).to.be.true
                    expect(scene.hasHandleAt(p0, p1r)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
                })
                it("ANCHOR_ANGLE_EDGE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 10, y: 460 }
                    const p1 = { x: 10, y: 50 }
                    const p2 = { x: 320, y: 460 }
                    const p3 = { x: 620, y: 460 }

                    const p4 = { x: 30, y: 60 }

                    path.appendAngleEdge(p0, p1)
                    path.appendEdge(p2)
                    path.appendEdge(p3)
                    scene.addShape(path)

                    scene.pointerClickAt(p3)
                    scene.selectPenTool()
                    scene.pointerClickAt(p3)

                    // CLOSE DOWN
                    scene.pointerDownAt(p1)
                    scene.pointerMoveTo(p4)

                    // we began with: p0  p1 X
                    // and change to: p4m p1 X
                    const p4m = mirrorPoint(p1, p4)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_EDGE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`AE ${p(p4m)} ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`AE ${p(p0)} ${p(p1)} E ${p(p2)} E ${p(p3)}`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p4m)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`AE ${p(p4m)} ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`AE ${p(p4m)} ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p4m)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])
                })
                it("ANCHOR_SYMMETRIC", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 10, y: 260 }
                    const p2 = { x: 620, y: 60 }

                    const p3 = { x: 30, y: 40 }

                    path.appendSymmetric(p0, p1)
                    path.appendEdge(p2)
                    scene.addShape(path)

                    scene.pointerClickAt(p2)
                    scene.selectPenTool()
                    scene.pointerClickAt(p2)

                    // CLOSE DOWN
                    scene.pointerDownAt(p1)
                    scene.pointerMoveTo(p3)

                    // we began with: p0 p1 p0m
                    const p0m = mirrorPoint(p1, p0)
                    // and change to: p3m p1 p0mr
                    const p3m = mirrorPoint(p1, p3)
                    const p0mr = mirrorPointRotated(p0m, p1, p3m)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_CURVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p3m)} ${p(p1)} ${p(p0mr)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`S ${p(p0)} ${p(p1)} E ${p(p2)}`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p1, p3m)).to.be.true
                    expect(scene.hasHandleAt(p1, p0mr)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p3m)} ${p(p1)} ${p(p0mr)} E ${p(p2)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`SAA ${p(p3m)} ${p(p1)} ${p(p0mr)} E ${p(p2)} Z`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p2)).to.be.true
                    expect(scene.hasHandleAt(p1, p3m)).to.be.true
                    expect(scene.hasHandleAt(p1, p0mr)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
                })
                it("ANCHOR_SMOOTH_ANGLE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 10, y: 260 }
                    const p2 = mirrorPoint(p1, p0)
                    const p3 = { x: 620, y: 60 }

                    const p4 = { x: 30, y: 60 }

                    path.appendSmoothAngleAngle(p0, p1, p2)
                    path.appendEdge(p3)

                    scene.addShape(path)

                    scene.pointerClickAt(p3)
                    scene.selectPenTool()
                    scene.pointerClickAt(p3)

                    // CLOSE DOWN
                    scene.pointerDownAt(p1)
                    scene.pointerMoveTo(p4)

                    // we began with: p0 p1 p2
                    // and change to: p4m p1 p2r
                    const p4m = mirrorPoint(p1, p4)
                    const p2r = mirrorPointRotated(p2, p1, p4m)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_CURVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p4m)} ${p(p1)} ${p(p2r)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`SAA ${p(p0)} ${p(p1)} ${p(p2)} E ${p(p3)}`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p2r)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p4m)} ${p(p1)} ${p(p2r)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`SAA ${p(p4m)} ${p(p1)} ${p(p2r)} E ${p(p3)} Z`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p2r)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
                })
                it("ANCHOR_ANGLE_ANGLE", () => {
                    const scene = new ShapeEditorScene()
                    const path = new PathShape()
                    const p0 = { x: 10, y: 50 }
                    const p1 = { x: 10, y: 260 }
                    const p2 = mirrorPoint(p1, p0)
                    const p3 = { x: 620, y: 60 }

                    const p4 = { x: 30, y: 60 }

                    path.appendAngleAngle(p0, p1, p2)
                    path.appendEdge(p3)

                    scene.addShape(path)

                    console.log(path.toInternalString())
                    expect(path.toInternalString()).to.equal(`AA ${p(p0)} ${p(p1)} ${p(p2)} E ${p(p3)}`)

                    scene.pointerClickAt(p3)
                    scene.selectPenTool()
                    scene.pointerClickAt(p3)

                    // CLOSE DOWN
                    scene.pointerDownAt(p1)
                    scene.pointerMoveTo(p4)

                    // we began with: p0 p1 p2
                    // and change to: p4m p1 p2r
                    const p4m = mirrorPoint(p1, p4)
                    const p2r = mirrorPointRotated(p2, p1, p4m)

                    expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_CURVE)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p4m)} ${p(p1)} ${p(p2r)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`AA ${p(p0)} ${p(p1)} ${p(p2)} E ${p(p3)}`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p2r)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])

                    // CLOSE
                    scene.pointerUp()

                    expect(scene.penCreateTool.state).to.equal(State.READY)
                    expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
                    expect(scene.penCreateTool._outline?.toInternalString()).to.equal(`SAA ${p(p4m)} ${p(p1)} ${p(p2r)} E ${p(p3)} Z`)
                    expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`SAA ${p(p4m)} ${p(p1)} ${p(p2r)} E ${p(p3)} Z`)
                    expect(scene.hasAnchorAt(p1)).to.be.true
                    expect(scene.hasAnchorAt(p3)).to.be.true
                    expect(scene.hasHandleAt(p1, p2r)).to.be.true
                    expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
                })
            })
            // TODO: close drag & alt key...
        })
    })
    it("mirrorPointRotated()", () => {
        const p0 = { x: 20, y: 20 }
        const p1 = { x: 50, y: 50 }
        const p2 = { x: 40, y: 60 }
        expect(p(mirrorPointRotated(p0, p1, p2))).to.equal(p({ x: 80, y: 20 }))
    })
})

function p(point: PointLike) {
    return `${Math.round(point.x * 100) / 100} ${Math.round(point.y * 100) / 100}`
}

function loadScript(filename: string) {
    const pathDataPolyfill = document.createElement("script")
    pathDataPolyfill.src = filename
    const promise = new Promise((resolve, reject) => {
        pathDataPolyfill.onload = resolve
        pathDataPolyfill.onerror = (error) => reject(new Error(`loadScript('${filename}') failed`))
    })
    document.head.appendChild(pathDataPolyfill)
    return promise
}