import { describe, it, expect } from "vitest"

import { AttributeType, StrokeEndType } from "shared/workflow"
import { RectangleShape } from "client/shapes/RectangleShape";
import { PathShape } from "client/shapes/PathShape"
import { ShapeAttributes } from "client/app/ShapeAttributes"
import { ShapeEditor } from "client/shapeeditor/ShapeEditor";
import { Layer } from "client/shapeeditor/Layer";
import { LocalDrawingModel } from "client/shapeeditor/LocalDrawingModel"
import { Tool } from "client/shapetools/Tool";
import { parseColor } from "client/utils/color"

let nextId = 1000

function rectangle(): RectangleShape {
    return new RectangleShape({ id: nextId++, origin: { x: 0, y: 0 }, size: { width: 10, height: 10 } })
}

describe("ShapeAttributes.updateFromShapes", () => {
    it("takes the value the shapes have in common", () => {
        const attributes = new ShapeAttributes()
        const a = rectangle(), b = rectangle()
        a.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#f00")!)
        b.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#f00")!)
        a.setAttributeValue(AttributeType.STROKE_WIDTH, 4)
        b.setAttributeValue(AttributeType.STROKE_WIDTH, 4)
        const p = new PathShape(), q = new PathShape()
        p.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.SIMPLE)
        q.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.SIMPLE)
        attributes.updateFromShapes([a, b])
        expect(attributes.stroke.value).to.deep.equal({ r: 255, g: 0, b: 0, a: 255 })
        expect(attributes.strokeWidth.value).to.equal(4)
        attributes.updateFromShapes([p, q])
        expect(attributes.strokeStart.value).to.equal(StrokeEndType.SIMPLE)
    })

    it("sets a model to VALUE_UNKNOWN when the shapes differ", () => {
        const attributes = new ShapeAttributes()
        const a = rectangle(), b = rectangle()
        a.setAttributeValue(AttributeType.FILL_RGBA, parseColor("#f00")!)
        b.setAttributeValue(AttributeType.FILL_RGBA, parseColor("#0f0")!)
        a.setAttributeValue(AttributeType.STROKE_WIDTH, 2)
        b.setAttributeValue(AttributeType.STROKE_WIDTH, 3)
        attributes.updateFromShapes([a, b])
        expect(attributes.fill.isUnknown()).to.be.true
        expect(attributes.strokeWidth.isUnknown()).to.be.true
    })

    it("a missing attribute is removed (undefined) when all shapes lack it", () => {
        const attributes = new ShapeAttributes()
        attributes.updateFromShapes([rectangle(), rectangle()])
        expect(attributes.stroke.value).to.be.undefined
        expect(attributes.stroke.isUnknown()).to.be.false
        expect(attributes.strokeStart.value).to.equal(StrokeEndType.NONE)
        expect(attributes.strokeWidth.value).to.equal(1)
    })

    it("a missing attribute on only some shapes makes the model VALUE_UNKNOWN", () => {
        const attributes = new ShapeAttributes()
        const a = rectangle(), b = rectangle()
        a.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#f00")!)
        attributes.updateFromShapes([a, b])
        expect(attributes.stroke.isUnknown()).to.be.true
        expect(attributes.stroke.value).to.be.undefined
    })
})

describe("selecting two rectangles through the editor", () => {
    it("same stroke, different fills: stroke is red, fill is VALUE_UNKNOWN", () => {
        const attributes = new ShapeAttributes()
        const editor = new ShapeEditor({ attributes })
        const model = new LocalDrawingModel()
        model.layers.push(new Layer())
        editor.setModel(model)

        const a = rectangle(), b = rectangle()
        a.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#f00")!)
        b.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#f00")!)
        a.setAttributeValue(AttributeType.FILL_RGBA, parseColor("#00f")!)
        b.setAttributeValue(AttributeType.FILL_RGBA, parseColor("#ff0")!)
        editor.addShape(a)
        editor.addShape(b)

        Tool.selection.set(a)
        Tool.selection.add(b)

        expect(attributes.stroke.value).to.deep.equal({ r: 255, g: 0, b: 0, a: 255 })
        expect(attributes.fill.isUnknown()).to.be.true
    })
})
