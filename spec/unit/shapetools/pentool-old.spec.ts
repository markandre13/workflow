import { expect } from "chai"

import { ShapeEditorScene } from "../ShapeEditorScene"

import { initializeCORBAValueTypes } from "client/workflow"
import { Point, mirrorPoint } from 'shared/geometry'
import { PointLike } from 'shared/geometry/Point'
import { PathShape } from "client/shapes/PathShape"
import { Tool } from "client/shapetools/Tool"
import { State } from "client/shapetools/pentool/PenCreateTool"

describe("PenTool", () => {
    beforeAll(async () => {
        initializeCORBAValueTypes()
        await loadScript("polyfill/path-data-polyfill.js")
    })

    describe("attribute handling", () => {
        it("a new path takes it's attributes from ShapeAttributes")
        it("changing ShapeAttributes affects a path during creation")
    })

    describe("draw curves one segment at a time", () => {

        it("ready to start a new path", function () {
            const scene = new ShapeEditorScene()
            scene.selectPenTool()

            expect(scene.penCreateTool.state).to.equal(State.READY)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
        })

        // TODO
        it("create a sequence of lines")
        it("mix curves and lines")

        it("create a sequence of curves", function () {
            const scene = new ShapeEditorScene()

            const p0 = { x: 100, y: 100 }
            const p1 = { x: 120, y: 70 }
            const p2 = { x: 130, y: 60 }
            const p3 = { x: 200, y: 110 }
            const p4 = { x: 220, y: 50 }
            const p5 = { x: 230, y: 40 }

            // WHEN we activate the pen tool
            scene.selectPenTool()
            // THEN it is in state READY
            expect(scene.penCreateTool.state).to.equal(State.READY)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")

            // WHEN we press the button
            scene.pointerDownAt(p0)
            // THEN we add an anchor point without handles where the pointer is
            expect(scene.penCreateTool.state).to.equal(State.DOWN_ADD_FIRST_ANCHOR)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([1, 0])

            // WHEN we begin to drag the pointer
            scene.pointerMoveTo(p1)
            // THEN draw a handle from the anchor and it has a symmetrical mirror
            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_FIRST_ANCHOR)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasHandleAt(p0, p1)).to.be.true
            expect(scene.hasHandleAt(p0, mirrorPoint(p0, p1))).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([1, 2])

            // WHEN we continue to draw the pointer, the handles follow
            scene.pointerMoveTo(p2)
            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_FIRST_ANCHOR)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasHandleAt(p0, p2)).to.be.true
            expect(scene.hasHandleAt(p0, mirrorPoint(p0, p2))).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([1, 2])

            // WHEN we release the pointer
            scene.pointerUp()
            // THEN the anchor and handles stay in place and the state changes to ACTIVE
            expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p2)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasHandleAt(p0, p2)).to.be.true
            expect(scene.hasHandleAt(p0, mirrorPoint(p0, p2))).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([1, 2])

            // WHEN we click on another point
            scene.pointerDownAt(p3)
            // THEN the start point mirror handle disappears and edge anchor is added
            expect(scene.penCreateTool.state).to.equal(State.DOWN_ADD_ANCHOR)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p2)} E ${p(p3)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p3)).to.be.true
            expect(scene.hasHandleAt(p0, p2)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 1])

            // WHEN we drag away
            scene.pointerMoveTo(p4)
            // THEN the new edge anchor becomes a smooth anchor
            const m4 = mirrorPoint(p3, p4)
            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_S)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p2)} S ${p(m4)} ${p(p3)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p3)).to.be.true
            expect(scene.hasHandleAt(p0, p2)).to.be.true
            expect(scene.hasHandleAt(p3, p4)).to.be.true
            expect(scene.hasHandleAt(p3, m4)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

            // WHEN we continue to drag
            scene.pointerMoveTo(p5)
            // THEN the handle follows
            const m5 = mirrorPoint(p3, p5)
            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_S)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p2)} S ${p(m5)} ${p(p3)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p3)).to.be.true
            expect(scene.hasHandleAt(p0, p2)).to.be.true
            expect(scene.hasHandleAt(p3, p5)).to.be.true
            expect(scene.hasHandleAt(p3, m5)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

            // WHEN we release the pointer
            scene.pointerUp()
            // THEN the handles stay in place
            expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-active.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p2)} S ${p(m5)} ${p(p3)}`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p3)).to.be.true
            expect(scene.hasHandleAt(p0, p2)).to.be.true
            expect(scene.hasHandleAt(p3, p5)).to.be.true
            expect(scene.hasHandleAt(p3, m5)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 3])

            expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`EA ${p(p0)} ${p(p2)} S ${p(m5)} ${p(p3)}`)
        })

        it("drag close on edge", function () {
            const scene = new ShapeEditorScene()
            scene.selectPenTool()

            const p0 = { x: 100, y: 100 }
            const p1 = { x: 150, y: 10 }
            const p2 = { x: 200, y: 120 }
            const p3 = { x: 80, y: 60 }
            const p4 = { x: 50, y: 40 }

            scene.pointerDownAt(p0)
            scene.pointerUp()

            scene.pointerDownAt(p1)
            scene.pointerUp()

            scene.pointerDownAt(p2)
            scene.pointerUp()

            scene.pointerDownAt(p0)
            expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_EDGE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([3, 0])

            scene.pointerMoveTo(p3)
            expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_EDGE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            const m2 = mirrorPoint(p0, p3)
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`AE ${p(m2)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p0, m2)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])

            scene.pointerMoveTo(p4)
            expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_EDGE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            const m3 = mirrorPoint(p0, p4)
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`AE ${p(m3)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p0, m3)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])

            scene.pointerUp()
            expect(scene.penCreateTool.state).to.equal(State.READY)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`AE ${p(m3)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p0, m3)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])

            expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`AE ${p(m3)} ${p(p0)} E ${p(p1)} E ${p(p2)} Z`)
        })

        it("drag close on curve", function () {
            const scene = new ShapeEditorScene()
            scene.selectPenTool()

            const p0 = { x: 100, y: 100 }
            const p1 = { x: 110, y: 90 }
            const p2 = { x: 150, y: 10 }
            const p3 = { x: 200, y: 120 }
            const p4 = { x: 80, y: 60 }
            const p5 = { x: 50, y: 40 }

            scene.pointerDownAt(p0)
            scene.pointerMoveTo(p1)
            scene.pointerUp()

            scene.pointerDownAt(p2)
            scene.pointerUp()

            scene.pointerDownAt(p3)
            scene.pointerUp()

            scene.pointerDownAt(p0)
            expect(scene.penCreateTool.state).to.equal(State.DOWN_CLOSE_CURVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`EA ${p(p0)} ${p(p1)} E ${p(p2)} E ${p(p3)} Z`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p2)).to.be.true
            expect(scene.hasAnchorAt(p3)).to.be.true
            expect(scene.hasHandleAt(p0, p1)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([3, 1])

            scene.pointerMoveTo(p4)
            expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_CURVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            const m4 = mirrorPoint(p0, p4)
            let m1 = new Point(93.67544467966324, 87.35088935932649)
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`SAA ${p(m4)} ${p(p0)} ${p(m1)} E ${p(p2)} E ${p(p3)} Z`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p2)).to.be.true
            expect(scene.hasAnchorAt(p3)).to.be.true
            expect(scene.hasHandleAt(p0, m4)).to.be.true
            expect(scene.hasHandleAt(p0, m1)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([3, 2])

            scene.pointerMoveTo(p5)
            expect(scene.penCreateTool.state).to.equal(State.DRAG_CLOSE_CURVE)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            const m5 = mirrorPoint(p0, p5)
            m1 = new Point(90.94642539574815, 89.13571047489778)
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`SAA ${p(m5)} ${p(p0)} ${p(m1)} E ${p(p2)} E ${p(p3)} Z`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p2)).to.be.true
            expect(scene.hasAnchorAt(p3)).to.be.true
            expect(scene.hasHandleAt(p0, m5)).to.be.true
            expect(scene.hasHandleAt(p0, m1)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([3, 2])

            scene.pointerUp()
            expect(scene.penCreateTool.state).to.equal(State.READY)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("pen-ready.svg")
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`SAA ${p(m5)} ${p(p0)} ${p(m1)} E ${p(p2)} E ${p(p3)} Z`)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p2)).to.be.true
            expect(scene.hasAnchorAt(p3)).to.be.true
            expect(scene.hasHandleAt(p0, m5)).to.be.true
            expect(scene.hasHandleAt(p0, m1)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([3, 2])

            expect(scene.penCreateTool._shape?.toInternalString()).to.equal(`SAA ${p(m5)} ${p(p0)} ${p(m1)} E ${p(p2)} E ${p(p3)} Z`)
        })

        it("drag edge", function () {
            const scene = new ShapeEditorScene()
            scene.selectPenTool()

            const p0 = { x: 100, y: 100 }
            const p1 = { x: 150, y: 50 }
            const p2 = { x: 170, y: 30 }
            const p3 = { x: 170, y: 70 }
            scene.pointerDownAt(p0)
            scene.pointerUp()

            scene.pointerDownAt(p1)
            scene.pointerMoveTo(p2)

            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_S)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p1, p2)).to.be.true
            expect(scene.hasHandleAt(p1, mirrorPoint(p1, p2))).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} S ${p(mirrorPoint(p1, p2))} ${p(p1)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)

            // alt will just switch the mode
            scene.keydown("AltLeft")
            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} S ${p(mirrorPoint(p1, p2))} ${p(p1)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)

            // with alt, the outline stays the same but the forward handle can be moved freely
            scene.pointerMoveTo(p3)
            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p1, mirrorPoint(p1, p2))).to.be.true
            expect(scene.hasHandleAt(p1, p3)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} S ${p(mirrorPoint(p1, p2))} ${p(p1)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)

            // when the mouse is released:
            // * we update the outline (but this won't be visible yet as the forward handle is not associated with the outline yet)
            // * update the shape, as usually on mouse up
            scene.pointerUp()
            expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p1, mirrorPoint(p1, p2))).to.be.true
            expect(scene.hasHandleAt(p1, p3)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(mirrorPoint(p1, p2))} ${p(p1)} ${p(p3)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} SAA ${p(mirrorPoint(p1, p2))} ${p(p1)} ${p(p3)}`)
        })

        it("drag edge but switch back to symmetric", function () {
            const scene = new ShapeEditorScene()
            scene.selectPenTool()

            const p0 = { x: 100, y: 100 }
            const p1 = { x: 150, y: 50 }
            const p2 = { x: 170, y: 30 }
            const p3 = { x: 175, y: 70 }
            const p4 = { x: 175, y: 75 }
            scene.pointerDownAt(p0)
            scene.pointerUp()

            scene.pointerDownAt(p1)
            scene.pointerMoveTo(p2)

            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_S)
            expect(scene.shapeeditor.svg.style.cursor).to.contain("edit-cursor.svg")
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p1, p2)).to.be.true
            expect(scene.hasHandleAt(p1, mirrorPoint(p1, p2))).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} S ${p(mirrorPoint(p1, p2))} ${p(p1)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)

            // alt will just switch the mode
            scene.keydown("AltLeft")
            scene.pointerMoveTo(p3)
            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_EDGE)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p1, mirrorPoint(p1, p2))).to.be.true
            expect(scene.hasHandleAt(p1, p3)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} S ${p(mirrorPoint(p1, p2))} ${p(p1)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)

            // releasing alt only switches the mode after the pointer moves beyond DRAG_START_DISTANCE
            scene.keyup("AltLeft")
            scene.pointerMoveTo(p4)
            expect(scene.penCreateTool.state).to.equal(State.DOWN_DRAG_ANCHOR_S)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p1, mirrorPoint(p1, p4))).to.be.true
            expect(scene.hasHandleAt(p1, p4)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} S ${p(mirrorPoint(p1, p4))} ${p(p1)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} E ${p(p1)}`)

            scene.pointerUp()
            expect(scene.penCreateTool.state).to.equal(State.ACTIVE)
            expect(scene.hasAnchorAt(p0)).to.be.true
            expect(scene.hasAnchorAt(p1)).to.be.true
            expect(scene.hasHandleAt(p1, mirrorPoint(p1, p4))).to.be.true
            expect(scene.hasHandleAt(p1, p4)).to.be.true
            expect(scene.getAnchorHandleCount()).to.deep.equal([2, 2])
            expect(scene.penCreateTool._outline!.toInternalString()).to.equal(`E ${p(p0)} S ${p(mirrorPoint(p1, p4))} ${p(p1)}`)
            expect(scene.penCreateTool._shape!.toInternalString()).to.equal(`E ${p(p0)} S ${p(mirrorPoint(p1, p4))} ${p(p1)}`)
        })
    })

    describe("edit an existing path", () => {
        it.skip("do it", () => {
            const scene = new ShapeEditorScene(false)
            const graph = `
            30      p2        p3--------p4--------o
                     |
            40       |
                     |
            50      p1

            60

            70                     p6--------p5

                0   10   20   30   40   50   60   70   80   90  100  110  120  130
            `
            const p0 = { x: 10, y: 70 }
            const p1 = { x: 10, y: 50 }
            const p2 = { x: 10, y: 30 }
            const p3 = { x: 30, y: 30 }
            const p4 = { x: 50, y: 30 }
            const p5 = { x: 70, y: 70 }
            const p6 = { x: 50, y: 70 }
            const path = new PathShape()
            path.appendEdgeAngle(p1, p2)
            path.appendSymmetric(p3, p4)
            path.appendAngleEdge(p5, p6)
            // path.addClose()
            scene.addShape(path)

            // GIVEN a selected path
            scene.selectEditTool()
            scene.pointerClickAt({ x: 10, y: 40 })
            expect(Tool.selection.has(path)).to.be.true

            // WHEN we swicth to the pen tool
            scene.selectPenTool()
            // THEN the path is still selected
            expect(Tool.selection.has(path), "previously selected path stays selected after switching to pen tool").to.be.true
            console.log(scene.penCreateTool._outline!.toInternalString())
        })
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