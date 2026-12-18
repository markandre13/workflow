import { describe, it, expect, beforeEach } from "vitest"

import { RectangleShape } from "client/shapes/RectangleShape";
import { Layer } from "client/shapeeditor/Layer";
import { ShapeEditor } from "client/shapeeditor/ShapeEditor";
import { LocalDrawingModel } from "client/shapeeditor/LocalDrawingModel"
import { Tool } from "client/shapetools/Tool";
import { ShapeSelectionModel } from "client/shapeeditor/ShapeSelectionModel"
import { PathShape } from "client/shapes/PathShape"
import { AttributeType, StrokeEndType } from "shared/workflow"
import { parseColor } from "client/utils/color"
import { ShapeAttributes } from "client/app/ShapeAttributes"

let nextId = 1

function rectangle(): RectangleShape {
    return new RectangleShape({ id: nextId++, origin: { x: 0, y: 0 }, size: { width: 10, height: 10 } })
}

describe("Path shows its stroke ends when they change", () => {
    it("adding and removing stroke ends replaces the element in the layer", () => {
        const layer = document.createElementNS("http://www.w3.org/2000/svg", "g")
        document.body.append(layer)
        const path = new PathShape()
        path.appendEdge({ x: 10, y: 20 })
        path.appendEdge({ x: 100, y: 20 })
        const raw = path.getPath()

        const plain = path.updateSVG(raw, layer, undefined)
        layer.appendChild(plain)

        path.setAttributeValue(AttributeType.STROKE_END, StrokeEndType.SIMPLE)
        const withEnd = path.updateSVG(raw, layer, plain)
        expect(withEnd).to.be.instanceOf(SVGGElement)
        expect(Array.from(layer.children)).to.deep.equal([withEnd])

        path.clearAttribute(AttributeType.STROKE_END)
        const without = path.updateSVG(raw, layer, withEnd)
        expect(without).to.be.instanceOf(SVGPathElement)
        expect(Array.from(layer.children)).to.deep.equal([without])

        layer.remove()
    })
})

describe("LocalDrawingModel emits only on change", () => {
    it("setStrokeEnds emits when a stroke end changes but not when it stays the same", () => {
        const model = new LocalDrawingModel()
        const layer = new Layer()
        model.layers.push(layer)
        const shape = new PathShape()
        shape.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.FILLED)
        layer.data.push(shape)
        let emits = 0
        model.signal.add(() => emits++)

        model.setStrokeEnds(layer, [shape], StrokeEndType.FILLED, undefined)
        expect(emits).to.equal(0)

        model.setStrokeEnds(layer, [shape], StrokeEndType.SIMPLE, undefined)
        expect(emits).to.equal(1)
    })

    it("setStrokeAndFill emits when the stroke changes but not when it stays the same", () => {
        const model = new LocalDrawingModel()
        const layer = new Layer()
        model.layers.push(layer)
        const shape = rectangle()
        shape.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#000")!)
        shape.setAttributeValue(AttributeType.FILL_RGBA, parseColor("#fff")!)
        layer.data.push(shape)
        let emits = 0
        model.signal.add(() => emits++)

        model.setStrokeAndFill(layer, [shape], parseColor("#000")!, parseColor("#fff")!)
        expect(emits).to.equal(0)

        model.setStrokeAndFill(layer, [shape], parseColor("#f00")!, parseColor("#fff")!)
        expect(emits).to.equal(1)
    })
})

describe("stroke ends follow the selection", () => {
    beforeEach(() => {
        // a new selection drops the listeners of the editors created by earlier tests
        Tool.selection = new ShapeSelectionModel()
    })

    it("selecting a single shape sets the stroke end models to its stroke ends", () => {
        const attributes = new ShapeAttributes()
        const { strokeStart, strokeEnd } = attributes
        const editor = new ShapeEditor({ attributes })
        const model = new LocalDrawingModel()
        model.layers.push(new Layer())
        editor.setModel(model)

        const shape = new PathShape()
        shape.appendEdge({ x: 10, y: 20 })
        shape.appendEdge({ x: 100, y: 20 })
        shape.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.FILLED)
        shape.setAttributeValue(AttributeType.STROKE_END, StrokeEndType.SIMPLE)
        editor.addShape(shape)

        Tool.selection.set(shape)

        expect(strokeStart.value).to.equal(StrokeEndType.FILLED)
        expect(strokeEnd.value).to.equal(StrokeEndType.SIMPLE)
    })

    it("a shape without stroke ends selects NONE", () => {
        const attributes = new ShapeAttributes()
        const { strokeStart, strokeEnd } = attributes
        const editor = new ShapeEditor({ attributes })
        const model = new LocalDrawingModel()
        model.layers.push(new Layer())
        editor.setModel(model)

        const shape = rectangle()
        editor.addShape(shape)

        strokeStart.value = StrokeEndType.SIMPLE
        Tool.selection.set(shape)

        expect(strokeStart.value).to.equal(StrokeEndType.NONE)
        expect(strokeEnd.value).to.equal(StrokeEndType.NONE)
    })

    it("selecting several shapes with different stroke ends sets the models to unknown without changing the shapes", () => {
        const attributes = new ShapeAttributes()
        const { strokeStart, strokeEnd } = attributes
        const editor = new ShapeEditor({ attributes })
        const model = new LocalDrawingModel()
        model.layers.push(new Layer())
        editor.setModel(model)

        const first = new PathShape()
        first.appendEdge({ x: 10, y: 20 })
        first.appendEdge({ x: 100, y: 20 })
        const second = rectangle()
        first.setAttributeValue(AttributeType.STROKE_START, StrokeEndType.FILLED)
        editor.addShape(first)
        editor.addShape(second)

        strokeStart.value = StrokeEndType.SIMPLE
        Tool.selection.set(first)
        Tool.selection.add(second)

        expect(strokeStart.isUnknown()).to.be.true
        expect(strokeEnd.value).to.equal(StrokeEndType.NONE)
        expect(first.getAttributeValue(AttributeType.STROKE_START)).to.equal(StrokeEndType.FILLED)
    })
})
