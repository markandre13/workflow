import { describe, it, expect } from "vitest"

import { ShapeAttributes } from "client/app/ShapeAttributes"
import { parseColor } from "client/utils/color"
import { StrokeAndFill, StrokeAndFillState } from "client/view/widgets/StrokeAndFill"
import { VALUE_UNKNOWN } from "toad.js/appkit/ValueModel"

const red = parseColor("#f00")!
const blue = parseColor("#00f")!
const green = parseColor("#0f0")!
const black = { r: 0, g: 0, b: 0, a: 255 }
const white = { r: 255, g: 255, b: 255, a: 255 }

describe("StrokeAndFillState", () => {
    it("shares the stroke and fill models of ShapeAttributes", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.setColor(red)
        expect(attributes.stroke.value).to.deep.equal(red)
        state.makeFillActive()
        state.setColor(blue)
        expect(attributes.fill.value).to.deep.equal(blue)
    })

    it("initializes the last active color from the stroke", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = red
        const state = new StrokeAndFillState(attributes)
        expect(state.lastActiveColor.value).to.deep.equal(red)
    })

    it("keeps the default last active color when the stroke has no color", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = undefined
        const state = new StrokeAndFillState(attributes)
        expect(state.lastActiveColor.value).to.deep.equal({ r: 0, g: 0, b: 0, a: 0 })
    })

    it("setColor changes the stroke while the stroke is active", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.setColor(red)
        expect(attributes.stroke.value).to.deep.equal(red)
        expect(attributes.fill.value).to.deep.equal(white)
    })

    it("setColor changes the fill after makeFillActive", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.makeFillActive()
        state.setColor(red)
        expect(attributes.fill.value).to.deep.equal(red)
        expect(attributes.stroke.value).to.deep.equal(black)
    })

    it("makeStrokeActive switches back to changing the stroke", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.makeFillActive()
        state.makeStrokeActive()
        state.setColor(red)
        expect(attributes.stroke.value).to.deep.equal(red)
        expect(attributes.fill.value).to.deep.equal(white)
    })

    it("setColor(undefined) removes the active color", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.setColor(undefined)
        expect(attributes.stroke.value).to.be.undefined
        expect(attributes.stroke.isUnknown()).to.be.false
    })

    it("setColor(VALUE_UNKNOWN) marks the active color as unknown", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.makeFillActive()
        state.setColor(VALUE_UNKNOWN)
        expect(attributes.fill.isUnknown()).to.be.true
    })

    it("makeFillActive makes the fill color the last active color", () => {
        const attributes = new ShapeAttributes()
        attributes.fill.value = blue
        const state = new StrokeAndFillState(attributes)
        state.makeFillActive()
        expect(state.lastActiveColor.value).to.deep.equal(blue)
    })

    it("makeStrokeActive makes the stroke color the last active color", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = red
        const state = new StrokeAndFillState(attributes)
        state.makeFillActive()
        state.makeStrokeActive()
        expect(state.lastActiveColor.value).to.deep.equal(red)
    })

    it("making a color active keeps the last active color when that color is undefined", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = red
        attributes.fill.value = undefined
        const state = new StrokeAndFillState(attributes)
        state.makeFillActive()
        expect(state.lastActiveColor.value).to.deep.equal(red)
    })

    it("changing the active color updates the last active color", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.setColor(green)
        expect(state.lastActiveColor.value).to.deep.equal(green)
        state.makeFillActive()
        state.setColor(blue)
        expect(state.lastActiveColor.value).to.deep.equal(blue)
    })

    it("changing the inactive color does not update the last active color", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.makeFillActive()
        attributes.stroke.value = green
        expect(state.lastActiveColor.value).to.deep.equal(white)
    })

    it("setNoColor removes the active color and keeps the last active color", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.setColor(red)
        state.setNoColor()
        expect(attributes.stroke.value).to.be.undefined
        expect(state.lastActiveColor.value).to.deep.equal(red)
    })

    it("setHasColor applies the last active color to the active attribute", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        state.setColor(red)
        state.setNoColor()
        state.setHasColor()
        expect(attributes.stroke.value).to.deep.equal(red)
    })

    it("setHasColor applies the last active color of the fill", () => {
        const attributes = new ShapeAttributes()
        attributes.fill.value = blue
        const state = new StrokeAndFillState(attributes)
        state.makeFillActive()
        state.setNoColor()
        state.setHasColor()
        expect(attributes.fill.value).to.deep.equal(blue)
        expect(attributes.stroke.value).to.deep.equal(black)
    })

    it("swapStrokeAndFill exchanges stroke and fill", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = red
        attributes.fill.value = blue
        const state = new StrokeAndFillState(attributes)
        state.swapStrokeAndFill()
        expect(attributes.stroke.value).to.deep.equal(blue)
        expect(attributes.fill.value).to.deep.equal(red)
    })

    it("swapStrokeAndFill exchanges undefined colors", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = undefined
        attributes.fill.value = red
        const state = new StrokeAndFillState(attributes)
        state.swapStrokeAndFill()
        expect(attributes.stroke.value).to.deep.equal(red)
        expect(attributes.fill.value).to.be.undefined
    })

    it("swapStrokeAndFill keeps VALUE_UNKNOWN", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = VALUE_UNKNOWN
        attributes.fill.value = red
        const state = new StrokeAndFillState(attributes)
        state.swapStrokeAndFill()
        expect(attributes.stroke.value).to.deep.equal(red)
        expect(attributes.fill.isUnknown()).to.be.true
    })

    it("setDefaultStrokeAndFill sets black stroke and white fill", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = red
        attributes.fill.value = undefined
        const state = new StrokeAndFillState(attributes)
        state.setDefaultStrokeAndFill()
        expect(attributes.stroke.value).to.deep.equal(black)
        expect(attributes.fill.value).to.deep.equal(white)
    })
})

describe("StrokeAndFill", () => {
    function pointerDown(root: ShadowRoot, selector: string) {
        const element = root.querySelector(selector)
        expect(element, selector).not.to.be.null
        element!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
    }

    it("setColor assigns the color to the stroke", () => {
        const attributes = new ShapeAttributes()
        const view = new StrokeAndFill({ attributes })
        view.setColor(red)
        expect(attributes.stroke.value).to.deep.equal(red)
    })

    it("setColor assigns the color to the fill after the fill has been selected", () => {
        const attributes = new ShapeAttributes()
        const view = new StrokeAndFill({ attributes })
        pointerDown(view.shadowRoot!, "svg rect[x='2.5'][y='2.5']")
        view.setColor(blue)
        expect(attributes.fill.value).to.deep.equal(blue)
        expect(attributes.stroke.value).to.deep.equal(black)
    })

    it("uses the state passed to the constructor", () => {
        const attributes = new ShapeAttributes()
        const state = new StrokeAndFillState(attributes)
        const view = new StrokeAndFill({ attributes }, state)
        view.setColor(green)
        expect(state.lastActiveColor.value).to.deep.equal(green)
        expect(attributes.stroke.value).to.deep.equal(green)
    })

    it("clicking the swap button exchanges stroke and fill", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = red
        attributes.fill.value = blue
        const view = new StrokeAndFill({ attributes })
        pointerDown(view.shadowRoot!, "svg rect[x='30.5'][y='0.5']")
        expect(attributes.stroke.value).to.deep.equal(blue)
        expect(attributes.fill.value).to.deep.equal(red)
    })

    it("clicking the reset button sets the default stroke and fill", () => {
        const attributes = new ShapeAttributes()
        attributes.stroke.value = red
        attributes.fill.value = undefined
        const view = new StrokeAndFill({ attributes })
        pointerDown(view.shadowRoot!, "svg rect[x='1.5'][y='29.5'][width='10']")
        expect(attributes.stroke.value).to.deep.equal(black)
        expect(attributes.fill.value).to.deep.equal(white)
    })

    it("clicking the color button applies the last active color", () => {
        const attributes = new ShapeAttributes()
        const view = new StrokeAndFill({ attributes })
        view.setColor(red)
        view.setColor(undefined)
        pointerDown(view.shadowRoot!, "svg rect[x='0.5'][y='46.5']")
        expect(attributes.stroke.value).to.deep.equal(red)
    })

    it("clicking the none button removes the active color", () => {
        const attributes = new ShapeAttributes()
        const view = new StrokeAndFill({ attributes })
        pointerDown(view.shadowRoot!, "svg rect[x='27.5'][y='46.5']")
        expect(attributes.stroke.value).to.be.undefined
    })

    it("clicking the fill selects the fill for setColor", () => {
        const attributes = new ShapeAttributes()
        const view = new StrokeAndFill({ attributes })
        pointerDown(view.shadowRoot!, "svg rect[x='2.5'][y='2.5']")
        view.setColor(green)
        expect(attributes.fill.value).to.deep.equal(green)
    })

    it("clicking the stroke selects the stroke for setColor", () => {
        const attributes = new ShapeAttributes()
        const view = new StrokeAndFill({ attributes })
        pointerDown(view.shadowRoot!, "svg rect[x='2.5'][y='2.5']")
        pointerDown(view.shadowRoot!, "svg rect[x='14.5'][y='14.5']")
        view.setColor(green)
        expect(attributes.stroke.value).to.deep.equal(green)
        expect(attributes.fill.value).to.deep.equal(white)
    })
})
