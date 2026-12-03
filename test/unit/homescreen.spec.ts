import { describe, it, expect } from "vitest"

import { AttributeType } from "shared/workflow"
import { Rectangle } from "client/shapes"
import { Layer } from "client/shapeeditor"
import { LocalDrawingModel } from "client/shapeeditor/LocalDrawingModel"
import { Tool } from "client/shapetools"
import { ArrangeTool } from "client/shapetools"
import { ToolModel } from "client/shapetools/ToolModel"
import { ShapeAttributes } from "client/app/ShapeAttributes"
import { ColorSwatchModel } from "client/view/widgets/colorswatch"
import { homeScreen } from "client/view/pages/homescreen"
import { HtmlModel } from "toad.js/appkit/HtmlModel"

describe("palette in the home screen", () => {
    it("clicking a color applies it to the selected shape's stroke", () => {
        const drawing = new LocalDrawingModel()
        const layer = new Layer()
        drawing.layers.push(layer)
        const shape = new Rectangle({ id: 6000, origin: { x: 10, y: 10 }, size: { width: 50, height: 50 } })

        const arrangeTool = new ArrangeTool()
        const tool = new ToolModel(arrangeTool, [[arrangeTool, "arrange"]])
        const attributes = new ShapeAttributes()
        const avatar = new HtmlModel("<svg></svg>")
        const fragment = homeScreen(drawing, tool, attributes, new ColorSwatchModel(), avatar)
        document.body.append(...fragment)
        try {
            drawing.add(layer, shape)
            Tool.selection.set(shape)

            const swatch = document.querySelector("toad-colorswatch")!
            const svg = swatch.shadowRoot!.querySelector("svg")!
            const bounds = svg.getBoundingClientRect()
            // index 5 of the swatch is rgb(255,0,0): column 1, row 1
            svg.dispatchEvent(new MouseEvent("mousedown", { clientX: bounds.left + 15, clientY: bounds.top + 15 }))

            expect(shape.getAttributeValue(AttributeType.STROKE_RGBA)).to.deep.equal({ r: 255, g: 0, b: 0, a: 255 })
        } finally {
            fragment.forEach((element) => (element as Element).remove?.())
        }
    })
})
