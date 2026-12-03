import { expect } from "chai"

import { PointLike } from 'shared/geometry/Point'
import { Rectangle } from 'shared/geometry/Rectangle'
import { Matrix } from 'shared/geometry/Matrix'
import { Path } from 'client/paths'
import { Shape } from "client/shapes/Shape"
import { AttributeType } from "shared/workflow"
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
            expect(shape.getAttributeValue(AttributeType.STROKE_RGBA)).to.be.undefined
            shape.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#fff")!)
            expect(shape.getAttributeValue(AttributeType.STROKE_RGBA)).to.deep.equal({ r: 255, g: 255, b: 255, a: 255 })
            shape.clearAttribute(AttributeType.STROKE_RGBA)
            expect(shape.getAttributeValue(AttributeType.STROKE_RGBA)).to.be.undefined
        })

        it("strokeWidth", function() {
            const shape = new ShapeX()
            expect(shape.getAttributeValue(AttributeType.STROKE_WIDTH)).to.be.undefined
            shape.setAttributeValue(AttributeType.STROKE_WIDTH, 20)
            expect(shape.getAttributeValue(AttributeType.STROKE_WIDTH)).to.equal(20)
            shape.clearAttribute(AttributeType.STROKE_WIDTH)
            expect(shape.getAttributeValue(AttributeType.STROKE_WIDTH)).to.be.undefined
        })

        it("fill", function() {
            const shape = new ShapeX()
            expect(shape.getAttributeValue(AttributeType.FILL_RGBA)).to.be.undefined
            shape.setAttributeValue(AttributeType.FILL_RGBA, parseColor("#fff")!)
            expect(shape.getAttributeValue(AttributeType.FILL_RGBA)).to.deep.equal({ r: 255, g: 255, b: 255, a: 255 })
            shape.clearAttribute(AttributeType.FILL_RGBA)
            expect(shape.getAttributeValue(AttributeType.FILL_RGBA)).to.be.undefined
        })

        it("setAttributeValue reports whether the value changed", function() {
            const shape = new ShapeX()
            expect(shape.setAttributeValue(AttributeType.STROKE_WIDTH, 2)).to.be.true
            expect(shape.setAttributeValue(AttributeType.STROKE_WIDTH, 2)).to.be.false
        })
    })
})
