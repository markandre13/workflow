import { describe, it, expect } from "vitest"

import { ShapeEditorScene } from "../ShapeEditorScene"
import { ShapeAttributes } from "client/app/ShapeAttributes"
import { ShapeTool } from "client/shapetools/ShapeTool"
import { RectangleShape } from "client/shapes/RectangleShape";
import { AttributeType } from "shared/workflow"

describe("ShapeTool new shapes", () => {
    it("get stroke width from the shape attributes", () => {
        const attributes = new ShapeAttributes()
        attributes.strokeWidth.value = 4
        const scene = new ShapeEditorScene()
        scene.shapeeditor.shapeAttributes = attributes
        const tool = new ShapeTool(RectangleShape)
        scene.shapeeditor.setTool(tool)

        scene.pointerDownAt({ x: 100, y: 100 })

        expect(tool.shape!.getAttributeValue(AttributeType.STROKE_WIDTH)).to.equal(4)
    })

    it("default stroke width is not set on new shapes", () => {
        const attributes = new ShapeAttributes()
        const scene = new ShapeEditorScene()
        scene.shapeeditor.shapeAttributes = attributes
        const tool = new ShapeTool(RectangleShape)
        scene.shapeeditor.setTool(tool)

        scene.pointerDownAt({ x: 100, y: 100 })

        expect(tool.shape!.getAttributeValue(AttributeType.STROKE_WIDTH)).to.be.null
    })
})
