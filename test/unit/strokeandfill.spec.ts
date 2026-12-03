import { describe, it, expect } from "vitest"

import { ShapeAttributes } from "client/app/ShapeAttributes"
import { colorValue, modelColor, parseColor } from "client/utils/color"
import { StrokeAndFill } from "client/view/widgets/StrokeAndFillWidget"
import { VALUE_UNKNOWN } from "toad.js/appkit/ValueModel"

describe("StrokeAndFill", () => {
    it("the stroke is the active color by default", () => {
        const attributes = new ShapeAttributes()
        const widget = new StrokeAndFill({ attributes })
        widget.setColor(parseColor("#f00")!)
        expect(colorValue(attributes.stroke)).to.deep.equal({ r: 255, g: 0, b: 0, a: 255 })
        expect(attributes.fill.isUnknown()).to.be.false
    })

    it("FILL only changes the fill", () => {
        const attributes = new ShapeAttributes()
        const widget = new StrokeAndFill({ attributes })
        widget.focusFillBox()
        widget.setColor(VALUE_UNKNOWN)
        expect(attributes.fill.isUnknown()).to.be.true
        expect(attributes.stroke.isUnknown()).to.be.false
    })

    it("a model with VALUE_UNKNOWN has no color", () => {
        const attributes = new ShapeAttributes()
        const widget = new StrokeAndFill({ attributes })
        widget.setColor(VALUE_UNKNOWN)
        expect(attributes.stroke.isUnknown()).to.be.true
        expect(colorValue(attributes.stroke)).to.be.undefined
        expect(modelColor(attributes.stroke)).to.equal(VALUE_UNKNOWN)
    })

    it("a model with a color returns it", () => {
        const attributes = new ShapeAttributes()
        const widget = new StrokeAndFill({ attributes })
        widget.setColor(parseColor("#000")!)
        expect(colorValue(attributes.stroke)).to.deep.equal({ r: 0, g: 0, b: 0, a: 255 })
        expect(modelColor(attributes.stroke)).to.deep.equal({ r: 0, g: 0, b: 0, a: 255 })
    })

    it("undefined removes the attribute, it is neither a color nor unknown", () => {
        const attributes = new ShapeAttributes()
        const widget = new StrokeAndFill({ attributes })
        widget.setColor(undefined)
        expect(attributes.stroke.isUnknown()).to.be.false
        expect(attributes.stroke.value).to.be.undefined
        expect(colorValue(attributes.stroke)).to.be.undefined
        expect(modelColor(attributes.stroke)).to.be.undefined
    })

    it("VALUE_UNKNOWN shows the checkerboard of tx-unknown", () => {
        const attributes = new ShapeAttributes()
        const widget = new StrokeAndFill({ attributes })
        document.body.append(widget)
        try {
            attributes.stroke.value = VALUE_UNKNOWN
            const overlays = widget.shadowRoot!.querySelectorAll("foreignObject")
            const strokeOverlay = Array.from(overlays).find((o) => o.querySelector(".tx-unknown") && o.getAttribute("x") === "15.5")!
            expect(strokeOverlay.getAttribute("display")).to.equal("inline")
            const box = strokeOverlay.querySelector(".tx-unknown") as HTMLElement
            expect(getComputedStyle(box).backgroundImage).to.contain("conic-gradient")

            attributes.stroke.value = { r: 255, g: 0, b: 0, a: 255 }
            expect(strokeOverlay.getAttribute("display")).to.equal("none")
        } finally {
            widget.remove()
        }
    })
})
