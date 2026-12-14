import { expect } from "chai"

import { PointLike } from 'shared/geometry/Point'
import { Rectangle } from 'shared/geometry/Rectangle'
import { Matrix } from 'shared/geometry/Matrix'
import { Path } from 'client/paths'
import { Shape } from "client/shapes/Shape"
import { CircleShape } from "client/shapes/CircleShape";
import { GroupShape } from "client/shapes/GroupShape";
import { RectangleShape } from "client/shapes/RectangleShape";
import { TextShape } from "client/shapes/TextShape";
import { PathShape as ShapePath } from "client/shapes/PathShape"
import { AttributeType, StrokeEndType } from "shared/workflow"
import { parseColor } from "client/utils/color"

class ShapeX extends Shape {
    constructor() {
        super()
    }
    transform(transform: Matrix): boolean {
        throw Error("not yet implemented")
    }
    distance(pt: PointLike): number {
        throw Error("not yet implemented")
    }
    bounds(): Rectangle {
        throw Error("not yet implemented")
    }
    getHandlePosition(i: number): PointLike | undefined {
        throw Error("not yet implemented")
    }
    setHandlePosition(handle: number, pt: PointLike): void {
        throw Error("not yet implemented")
    }
    getPath(): Path {
        throw Error("nope")
    }
}


describe("shapes", function () {
    describe("Shape", function () {
        it("stroke", function() {
            const shape = new ShapeX()
            expect(shape.getAttributeValue(AttributeType.STROKE_RGBA)).to.be.null
            shape.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#fff")!)
            expect(shape.getAttributeValue(AttributeType.STROKE_RGBA)).to.deep.equal({ r: 255, g: 255, b: 255, a: 255 })
            shape.clearAttribute(AttributeType.STROKE_RGBA)
            expect(shape.getAttributeValue(AttributeType.STROKE_RGBA)).to.be.null
        })

        it("strokeWidth", function() {
            const shape = new ShapeX()
            expect(shape.getAttributeValue(AttributeType.STROKE_WIDTH)).to.be.null
            shape.setAttributeValue(AttributeType.STROKE_WIDTH, 20)
            expect(shape.getAttributeValue(AttributeType.STROKE_WIDTH)).to.equal(20)
            shape.clearAttribute(AttributeType.STROKE_WIDTH)
            expect(shape.getAttributeValue(AttributeType.STROKE_WIDTH)).to.be.null
        })

        it("fill", function() {
            const shape = new ShapeX()
            expect(shape.getAttributeValue(AttributeType.FILL_RGBA)).to.be.null
            shape.setAttributeValue(AttributeType.FILL_RGBA, parseColor("#fff")!)
            expect(shape.getAttributeValue(AttributeType.FILL_RGBA)).to.deep.equal({ r: 255, g: 255, b: 255, a: 255 })
            shape.clearAttribute(AttributeType.FILL_RGBA)
            expect(shape.getAttributeValue(AttributeType.FILL_RGBA)).to.be.null
        })

        it("setAttributeValue reports whether the value changed", function() {
            const shape = new ShapeX()
            expect(shape.setAttributeValue(AttributeType.STROKE_WIDTH, 2)).to.be.true
            expect(shape.setAttributeValue(AttributeType.STROKE_WIDTH, 2)).to.be.false
        })
    })

    describe("unsupported attributes", function () {
        const black = parseColor("#000")!

        it("Circle accepts stroke and fill but not stroke ends", function() {
            const shape = new CircleShape()
            expect(shape.setAttributeValue(AttributeType.STROKE_RGBA, black)).to.be.true
            expect(shape.setAttributeValue(AttributeType.FILL_RGBA, black)).to.be.true
            expect(shape.getAttributeValue(AttributeType.STROKE_RGBA)).to.deep.equal(black)
            expect(shape.getAttributeValue(AttributeType.FILL_RGBA)).to.deep.equal(black)

            expect(shape.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.SIMPLE)).to.be.false
            expect(shape.setAttributeValue(AttributeType.STROKE_END, StrokeEndType.SIMPLE)).to.be.false
            expect(shape.getAttribute(AttributeType.STROKE_START)).to.be.undefined
            expect(shape.getAttribute(AttributeType.STROKE_END)).to.be.undefined
        })

        it("Rectangle accepts stroke and fill but not stroke ends", function() {
            const shape = new RectangleShape()
            expect(shape.setAttributeValue(AttributeType.STROKE_RGBA, black)).to.be.true
            expect(shape.setAttributeValue(AttributeType.FILL_RGBA, black)).to.be.true
            expect(shape.getAttributeValue(AttributeType.STROKE_RGBA)).to.deep.equal(black)
            expect(shape.getAttributeValue(AttributeType.FILL_RGBA)).to.deep.equal(black)

            expect(shape.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.SIMPLE)).to.be.false
            expect(shape.setAttributeValue(AttributeType.STROKE_END, StrokeEndType.SIMPLE)).to.be.false
            expect(shape.getAttribute(AttributeType.STROKE_END)).to.be.undefined
        })

        it("Text keeps the fill set by its constructor but not stroke ends", function() {
            const shape = new TextShape()
            expect(shape.getAttributeValue(AttributeType.FILL_RGBA)).to.deep.equal(black)
            expect(shape.setAttributeValue(AttributeType.STROKE_RGBA, black)).to.be.true
            expect(shape.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.SIMPLE)).to.be.false
            expect(shape.getAttribute(AttributeType.STROKE_END)).to.be.undefined
        })

        it("Group rejects all styling attributes", function() {
            const shape = new GroupShape()
            expect(shape.setAttributeValue(AttributeType.STROKE_RGBA, black)).to.be.false
            expect(shape.setAttributeValue(AttributeType.FILL_RGBA, black)).to.be.false
            expect(shape.setAttributeValue(AttributeType.STROKE_WIDTH, 2)).to.be.false
            expect(shape.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.SIMPLE)).to.be.false
            expect(shape.setAttributeValue(AttributeType.STROKE_END, StrokeEndType.SIMPLE)).to.be.false
            expect(shape.getAttribute(AttributeType.FILL_RGBA)).to.be.undefined
        })

        it("Path supports stroke ends", function() {
            const shape = new ShapePath()
            expect(shape.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.SIMPLE)).to.be.true
            expect(shape.getAttributeValue(AttributeType.STROKE_START)).to.equal(StrokeEndType.SIMPLE)
        })

        it("an attribute a shape supports but has not set is null", function() {
            const shape = new RectangleShape()
            expect(shape.getAttribute(AttributeType.STROKE_WIDTH)).to.be.null
        })
    })
})
