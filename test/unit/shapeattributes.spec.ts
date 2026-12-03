import { describe, it, expect } from "vitest"

import { ShapeAttributes } from "client/app/ShapeAttributes"
import { StrokeOrFill } from "client/app/StrokeOrFill"
import { colorValue, modelColor, parseColor } from "client/utils/color"
import { VALUE_UNKNOWN } from "toad.js/appkit/ValueModel"

describe("ShapeAttributes", () => {
    it("NONE sets stroke and fill to unknown", () => {
        const attributes = new ShapeAttributes()
        attributes.strokeOrFill.value = StrokeOrFill.NONE
        attributes.setActiveColor(parseColor("#f00")!)
        expect(attributes.stroke.isUnknown()).to.be.true
        expect(attributes.fill.isUnknown()).to.be.true
    })

    it("FILL only changes the fill", () => {
        const attributes = new ShapeAttributes()
        attributes.strokeOrFill.value = StrokeOrFill.FILL
        attributes.setActiveColor(VALUE_UNKNOWN)
        expect(attributes.fill.isUnknown()).to.be.true
        expect(attributes.stroke.isUnknown()).to.be.false
    })

    it("a model with VALUE_UNKNOWN has no color", () => {
        const attributes = new ShapeAttributes()
        attributes.setActiveColor(VALUE_UNKNOWN)
        expect(attributes.stroke.isUnknown()).to.be.true
        expect(colorValue(attributes.stroke)).to.be.undefined
        expect(modelColor(attributes.stroke)).to.equal(VALUE_UNKNOWN)
    })

    it("a model with a color returns it", () => {
        const attributes = new ShapeAttributes()
        attributes.setActiveColor(parseColor("#000")!)
        expect(colorValue(attributes.stroke)).to.deep.equal({ r: 0, g: 0, b: 0, a: 255 })
        expect(modelColor(attributes.stroke)).to.deep.equal({ r: 0, g: 0, b: 0, a: 255 })
    })

    it("undefined removes the attribute, it is neither a color nor unknown", () => {
        const attributes = new ShapeAttributes()
        attributes.setActiveColor(undefined)
        expect(attributes.stroke.isUnknown()).to.be.false
        expect(attributes.stroke.value).to.be.undefined
        expect(colorValue(attributes.stroke)).to.be.undefined
        expect(modelColor(attributes.stroke)).to.be.undefined
    })
})
