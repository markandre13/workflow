import { describe, it, expect, beforeEach } from "vitest"

import { RectangleShape } from "client/shapes/RectangleShape";
import { Layer } from "client/shapeeditor/Layer";
import { ShapeEditor } from "client/shapeeditor/ShapeEditor";
import { LocalDrawingModel } from "client/shapeeditor/LocalDrawingModel"
import { Tool } from "client/shapetools/Tool";
import { ShapeSelectionModel } from "client/shapeeditor/ShapeSelectionModel"
import { ShapeAttributes } from "client/app/ShapeAttributes"
import { AttributeType } from "shared/workflow"

let nextId = 1

function rectangle(): RectangleShape {
    return new RectangleShape({ id: nextId++, origin: { x: 0, y: 0 }, size: { width: 10, height: 10 } })
}

describe("stroke width follows the selection", () => {
    beforeEach(() => {
        // a new selection drops the listeners of the editors created by earlier tests
        Tool.selection = new ShapeSelectionModel()
    })

    it("changing the stroke width sets it on the selected shapes", () => {
        const attributes = new ShapeAttributes()
        const { strokeWidth } = attributes
        const editor = new ShapeEditor({ attributes })
        const model = new LocalDrawingModel()
        model.layers.push(new Layer())
        editor.setModel(model)

        const first = rectangle()
        const second = rectangle()
        editor.addShape(first)
        editor.addShape(second)
        Tool.selection.set(first)
        Tool.selection.add(second)

        strokeWidth.value = 4

        expect(first.getAttributeValue(AttributeType.STROKE_WIDTH)).to.equal(4)
        expect(second.getAttributeValue(AttributeType.STROKE_WIDTH)).to.equal(4)
    })

    it("selecting a single shape sets the stroke width model to its width", () => {
        const attributes = new ShapeAttributes()
        const { strokeWidth } = attributes
        const editor = new ShapeEditor({ attributes })
        const model = new LocalDrawingModel()
        model.layers.push(new Layer())
        editor.setModel(model)

        const shape = rectangle()
        shape.setAttributeValue(AttributeType.STROKE_WIDTH, 6)
        editor.addShape(shape)

        Tool.selection.set(shape)

        expect(strokeWidth.value).to.equal(6)
    })

    it("a shape keeps its width when the selection changes to several shapes", () => {
        const attributes = new ShapeAttributes()
        const { strokeWidth } = attributes
        const editor = new ShapeEditor({ attributes })
        const model = new LocalDrawingModel()
        model.layers.push(new Layer())
        editor.setModel(model)

        const first = rectangle()
        first.setAttributeValue(AttributeType.STROKE_WIDTH, 3)
        const second = rectangle()
        editor.addShape(first)
        editor.addShape(second)
        Tool.selection.set(first)
        Tool.selection.add(second)

        expect(first.getAttributeValue(AttributeType.STROKE_WIDTH)).to.equal(3)
        expect(second.getAttributeValue(AttributeType.STROKE_WIDTH) ?? 1).to.equal(1)
    })
})
