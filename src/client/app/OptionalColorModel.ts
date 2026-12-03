import { ValueModel, isSpecialValue, type SpecialValue } from "toad.js/appkit/ValueModel"
import { type RGBA } from "shared/workflow"

/**
 * - RGBA: assign the color to the shape's attribute
 * - VALUE_UNKNOWN: do not assign anything to the shape's attribute
 * - undefined: remove the attribute from the shape
 */
export type OptionalColorValue = RGBA | SpecialValue | undefined

function copy(value: OptionalColorValue): OptionalColorValue {
    if (value === undefined || isSpecialValue(value)) {
        return value
    }
    return { r: value.r, g: value.g, b: value.b, a: value.a }
}

export class OptionalColorModel extends ValueModel<RGBA | undefined> {
    constructor(value: OptionalColorValue) {
        super(copy(value) as RGBA | undefined)
    }
    override set value(value: OptionalColorValue) {
        const current = this._value
        if (value !== undefined && !isSpecialValue(value) && current !== undefined && !isSpecialValue(current)) {
            if (current.r === value.r && current.g === value.g && current.b === value.b && current.a === value.a) {
                return
            }
        }
        super.value = copy(value) as RGBA | undefined
    }
    override get value(): RGBA | undefined {
        return super.value
    }
}
