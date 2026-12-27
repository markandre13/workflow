import { AttributeType, RGBA, StrokeEndType } from "shared/workflow"
import type { Shape } from "client/shapes/Shape"
import { OptionModel } from "toad.js/appkit/OptionModel"
import { NumberModel } from "toad.js/appkit/NumberModel"
import { OptionalColorModel } from "./OptionalColorModel"
import { VALUE_UNKNOWN } from "toad.js/appkit/ValueModel"
import { StrokeEndModel } from "client/StrokeEndModel"
import { makeArrowOption } from "client/view/pages/makeArrowOption"

/**
 * the attributes which the user chooses in the toolbar. they are applied to the selected shapes
 * and are updated from the selection.
 */
export class ShapeAttributes {
    readonly stroke = new OptionalColorModel({ r: 0, g: 0, b: 0, a: 255 })
    readonly fill = new OptionalColorModel({ r: 255, g: 255, b: 255, a: 255 })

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

    /**
     * sets each model to the value the shapes have in common or to VALUE_UNKNOWN when they differ
     */
    updateFromShapes(shapes: Shape[]) {
        if (shapes.length === 0) return
        this.strokeStart.value = commonValue(shapes, (shape) => shape.getAttributeValue(AttributeType.STROKE_START) ?? StrokeEndType.NONE)
        this.strokeEnd.value = commonValue(shapes, (shape) => shape.getAttributeValue(AttributeType.STROKE_END) ?? StrokeEndType.NONE)
        this.strokeWidth.value = commonValue(shapes, (shape) => shape.getAttributeValue(AttributeType.STROKE_WIDTH) ?? 1)
        this.stroke.value = commonValue(shapes, (shape) => shape.getAttributeValue(AttributeType.STROKE_RGBA) ?? undefined, sameColor)
        this.fill.value = commonValue(shapes, (shape) => shape.getAttributeValue(AttributeType.FILL_RGBA) ?? undefined, sameColor)
    }

    // there should be an applyToShapes method...
}

// TODO: we can do this without closures, just commonValue(shapes, type)
function commonValue<T>(
    shapes: Shape[],
    get: (shape: Shape) => T,
    same: (a: T, b: T) => boolean = (a, b) => a === b
): T | typeof VALUE_UNKNOWN {
    const first = get(shapes[0])
    for (const shape of shapes) {
        if (!same(first, get(shape))) return VALUE_UNKNOWN
    }
    return first
}

function sameColor(a: RGBA | undefined, b: RGBA | undefined): boolean {
    if (a === undefined || b === undefined) return a === b
    return a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a
}
