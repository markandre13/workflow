import { StrokeEndType } from "shared/workflow"
import { OptionModel } from "toad.js/appkit/OptionModel"
import { NumberModel } from "toad.js/appkit/NumberModel"
import { ValueModel, VALUE_UNKNOWN } from "toad.js/appkit/ValueModel"
import { OptionalColorModel, type OptionalColorValue } from "./OptionalColorModel"
import { StrokeOrFill } from "./StrokeOrFill"
import { StrokeEndModel } from "client/StrokeEndModel"
import { makeArrowOption } from "client/view/pages/makeArrowOption"

/**
 * the attributes which the user chooses in the toolbar. they are applied to the selected shapes
 * and are updated from the selection.
 */
export class ShapeAttributes {
    readonly strokeOrFill = new ValueModel<StrokeOrFill>(StrokeOrFill.STROKE)
    readonly stroke = new OptionalColorModel({ r: 0, g: 0, b: 0, a: 255 })
    readonly fill = new OptionalColorModel({ r: 255, g: 255, b: 255, a: 255 })

    /**
     * the color model which is currently being edited, undefined when neither stroke nor fill is active
     */
    get activeColor(): OptionalColorModel | undefined {
        switch (this.strokeOrFill.value) {
            case StrokeOrFill.STROKE:
                return this.stroke
            case StrokeOrFill.FILL:
                return this.fill
        }
        return undefined
    }

    setActiveColor(value: OptionalColorValue) {
        switch (this.strokeOrFill.value) {
            case StrokeOrFill.STROKE:
                this.stroke.value = value
                break
            case StrokeOrFill.FILL:
                this.fill.value = value
                break
            case StrokeOrFill.NONE:
                this.stroke.value = VALUE_UNKNOWN
                this.fill.value = VALUE_UNKNOWN
                break
            case StrokeOrFill.BOTH:
                this.stroke.value = value
                this.fill.value = value
                break
        }
    }

    readonly strokeStart: StrokeEndModel = new OptionModel(StrokeEndType.NONE, [
        makeArrowOption(StrokeEndType.NONE),
        makeArrowOption(StrokeEndType.SIMPLE),
        makeArrowOption(StrokeEndType.EMPTY),
        makeArrowOption(StrokeEndType.FILLED),
        makeArrowOption(StrokeEndType.EMPTY_CONCAVE),
        makeArrowOption(StrokeEndType.FILLED_CONCAVE),
        makeArrowOption(StrokeEndType.EMPTY_CONVEX),
        makeArrowOption(StrokeEndType.FILLED_CONVEX),
    ])
    readonly strokeEnd: StrokeEndModel = new OptionModel(StrokeEndType.NONE, [
        makeArrowOption(StrokeEndType.NONE, false),
        makeArrowOption(StrokeEndType.SIMPLE, false),
        makeArrowOption(StrokeEndType.EMPTY, false),
        makeArrowOption(StrokeEndType.FILLED, false),
        makeArrowOption(StrokeEndType.EMPTY_CONCAVE, false),
        makeArrowOption(StrokeEndType.FILLED_CONCAVE, false),
        makeArrowOption(StrokeEndType.EMPTY_CONVEX, false),
        makeArrowOption(StrokeEndType.FILLED_CONVEX, false),
    ])
    readonly strokeWidth = new NumberModel(1, { label: "Stroke Width", min: 1, max: 32, step: 1 })
}
