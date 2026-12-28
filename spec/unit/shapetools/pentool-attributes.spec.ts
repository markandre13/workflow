import { describe, it, expect } from "vitest"

import { ShapeEditorScene } from "../ShapeEditorScene"
import { ShapeAttributes } from "client/app/ShapeAttributes"
import { AttributeType, StrokeEndType } from "shared/workflow"

describe("PenTool new paths", () => {
    it("get stroke width, start and end from the shape attributes", () => {
        const attributes = new ShapeAttributes()
        attributes.strokeWidth.value = 4
        attributes.strokeStart.value = StrokeEndType.SIMPLE
        attributes.strokeEnd.value = StrokeEndType.FILLED
        const scene = new ShapeEditorScene()
        scene.shapeeditor.shapeAttributes = attributes
        scene.selectPenTool()

        scene.pointerDownAt({ x: 100, y: 100 })

        const shape = scene.penCreateTool._shape!
        expect(shape.getAttributeValue(AttributeType.STROKE_WIDTH)).to.equal(4)
        expect(shape.getAttributeValue(AttributeType.STROKE_START)).to.equal(StrokeEndType.SIMPLE)
        expect(shape.getAttributeValue(AttributeType.STROKE_END)).to.equal(StrokeEndType.FILLED)
    })

    it("default stroke attributes are not set on new paths", () => {
        const attributes = new ShapeAttributes()
        const scene = new ShapeEditorScene()
        scene.shapeeditor.shapeAttributes = attributes
        scene.selectPenTool()

        scene.pointerDownAt({ x: 100, y: 100 })

        const shape = scene.penCreateTool._shape!
        expect(shape.getAttributeValue(AttributeType.STROKE_WIDTH)).to.be.null
        expect(shape.getAttributeValue(AttributeType.STROKE_START)).to.be.null
        expect(shape.getAttributeValue(AttributeType.STROKE_END)).to.be.null
    })
})
