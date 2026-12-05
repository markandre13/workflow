/*
 *  workflow - A collaborative real-time white- and kanban board
 *  Copyright (C) 2018-2021 Mark-André Hopf <mhopf@mark13.org>
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU Affero General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU Affero General Public License for more details.
 *
 *  You should have received a copy of the GNU Affero General Public License
 *  along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { bind } from "client/utils/bind-decorator"
import { colorValue, modelColor, rgbaToString } from "client/utils/color"
import { RGBA } from "shared/workflow"
import { View } from "toad.js/viewkit/View"
import { ALL } from "toad.js/appkit/Model"
import { ValueModel, VALUE_UNKNOWN } from "toad.js/appkit/ValueModel"
import { specialStyle } from "toad.js/style/tx-special"
import { makeRef, type HTMLElementProps, type JSX } from "toad.jsx"
import { StrokeOrFill } from "../../app/StrokeOrFill"
import { ShapeAttributes } from "../../app/ShapeAttributes"
import { OptionalColorModel, type OptionalColorValue } from "../../app/OptionalColorModel"

let specialValueStyle = document.createElement("style")
specialValueStyle.textContent = specialStyle

/**
 * an element showing VALUE_UNKNOWN, a foreignObject is needed as the CSS background of tx-unknown is not painted by svg elements
 */
function UnknownOverlay(props: {
    ref?: JSX.Ref<SVGForeignObjectElement>
    x: number
    y: number
    width: number
    height: number
}): SVGForeignObjectElement {
    return (
        <foreignObject
            {...props}
            pointerEvents="none"
            display="none"
        >
            <div class="tx-unknown" style={{ width: "100%", height: "100%" }} />
        </foreignObject>
    ) as SVGForeignObjectElement
}

let strokeandfillStyle = document.createElement("style")
strokeandfillStyle.textContent = `
svg {
    top: 0;
    left: 0;
    width: 41px;
    height: 60px;
    background: none;
}
`
// Remove the model and make it a tool operating on Tool.selection
export class StrokeAndFill extends View {
    svg!: SVGElement
    strokeOuterFrame!: SVGRectElement
    strokeElement!: SVGRectElement
    strokeNoneElement!: SVGLineElement
    fillElement!: SVGRectElement
    fillNoneElement!: SVGLineElement
    colorButtonElement!: SVGRectElement
    colorButtonIndicatorElement!: SVGRectElement
    noneButtonIndicatorElement!: SVGRectElement
    strokeHitBox!: SVGRectElement
    hack!: SVGRectElement
    hackUnknownElement!: SVGForeignObjectElement
    fillUnknownElement!: SVGForeignObjectElement
    strokeUnknownElement!: SVGForeignObjectElement
    colorUnknownElement!: SVGForeignObjectElement

    shapeAttributes?: ShapeAttributes
    private strokeOrFill = new ValueModel<StrokeOrFill>(StrokeOrFill.STROKE)
    stroke: RGBA
    fill: RGBA

    constructor(props?: HTMLElementProps & { attributes?: ShapeAttributes }) {
        super(props)

        this.stroke = { r: 0, g: 0, b: 0, a: 255 }
        this.fill = { r: 255, g: 255, b: 255, a: 255 }

        const fillElementRef = makeRef<SVGRectElement>()
        const fillNoneElementRef = makeRef<SVGLineElement>()
        const strokeOuterFrameRef = makeRef<SVGRectElement>()
        const strokeElementRef = makeRef<SVGRectElement>()
        const strokeNoneElementRef = makeRef<SVGLineElement>()
        const strokeHitBoxRef = makeRef<SVGRectElement>()
        const colorButtonIndicatorElementRef = makeRef<SVGRectElement>()
        const colorButtonElementRef = makeRef<SVGRectElement>()
        const noneButtonIndicatorElementRef = makeRef<SVGRectElement>()
        const hackRef = makeRef<SVGRectElement>()
        const fillUnknownElementRef = makeRef<SVGForeignObjectElement>()
        const strokeUnknownElementRef = makeRef<SVGForeignObjectElement>()
        const hackUnknownElementRef = makeRef<SVGForeignObjectElement>()
        const colorUnknownElementRef = makeRef<SVGForeignObjectElement>()
        this.svg = (
            <svg>
                <defs>
                    {/* the stroke area is see-through, except for the corner shared with the fill color */}
                    <mask id="stroke-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="41" height="60">
                        <rect x="0" y="0" width="41" height="60" fill="#fff" />
                        <path d="M 28.5 22.5 L 31.5 22.5 L 31.5 31.5 L 22.5 31.5 L 22.5 28.5 L 28.5 28.5 Z" stroke="#000" fill="#000" />
                    </mask>
                </defs>
                {/* fill color */}
                <rect
                    x="0.5"
                    y="0.5"
                    width="27"
                    height="27"
                    stroke="#000"
                    fill="#000"
                    ref={fillElementRef}
                    onmousedown={this.focusFillBox}
                />
                <UnknownOverlay ref={fillUnknownElementRef} x={0.5} y={0.5} width={27} height={27} />
                <line
                    x1="4"
                    y1="24"
                    x2="24"
                    y2="4"
                    stroke="#f00"
                    strokeWidth="2"
                    strokeLinecap="round"
                    ref={fillNoneElementRef}
                />

                {/* stroke color */}
                <rect
                    x="13.5"
                    y="13.5"
                    width="27"
                    height="27"
                    stroke="#000"
                    fill="#fff"
                    mask="url(#stroke-mask)"
                    ref={strokeOuterFrameRef}
                />
                <rect
                    x="15.5"
                    y="15.5"
                    width="23"
                    height="23"
                    stroke="#000"
                    fill="#000"
                    mask="url(#stroke-mask)"
                    ref={strokeElementRef}
                />
                <UnknownOverlay
                    ref={strokeUnknownElementRef}
                    x={15.5}
                    y={15.5}
                    width={23}
                    height={23}
                />
                <line
                    x1="16"
                    y1="38"
                    x2="38"
                    y2="16"
                    stroke="#f00"
                    strokeWidth="2"
                    strokeLinecap="round"
                    mask="url(#stroke-mask)"
                    ref={strokeNoneElementRef}
                />
                <rect x="20.5" y="20.5" width="13" height="13" stroke="#fff" fill="#fff" mask="url(#stroke-mask)" />
                <rect
                    x="21.5"
                    y="21.5"
                    width="6"
                    height="6"
                    stroke="#000"
                    fill="#000"
                    ref={hackRef}
                    onmousedown={this.focusFillBox}
                />
                <UnknownOverlay ref={hackUnknownElementRef} x={21.5} y={21.5} width={6} height={6} />
                <rect x="21.5" y="21.5" width="11" height="11" stroke="#000" fill="none" mask="url(#stroke-mask)" />
                <rect
                    x="13.5"
                    y="13.5"
                    width="27"
                    height="27"
                    stroke="rgba(0,0,0,0)"
                    fill="rgba(0,0,0,0)"
                    ref={strokeHitBoxRef}
                    onmousedown={this.focusStrokeBox}
                />

                {/* swap stroke and fill color */}
                <path d="M 31 2.5 L 34 0 L 34  5 Z M 38.5 10 L 36 7 L 41 7 Z" fill="#fff" />
                <path d="M 33.5 2.5 C 38.5 2.5 38.5 2.5 38.5, 7.5" stroke="#fff" fill="none" />
                <rect
                    x="30.5"
                    y="0.5"
                    width="10"
                    height="10"
                    stroke="rgba(0,0,0,0)"
                    fill="rgba(0,0,0,0)"
                    onmousedown={this.swapStrokeAndFill}
                />

                {/* reset to default stroke and fill color */}
                <rect x="4.5" y="32.5" width="7" height="7" stroke="#000" fill="#000" />
                <rect x="6.5" y="34.5" width="3" height="3" stroke="#fff" fill="#fff" />
                <rect x="1.5" y="29.5" width="7" height="7" stroke="#000" fill="#fff" />
                <rect
                    x="1.5"
                    y="29.5"
                    width="10"
                    height="10"
                    stroke="rgba(0,0,0,0)"
                    fill="rgba(0,0,0,0)"
                    onmousedown={this.setDefaultStrokeAndFill}
                />

                {/* color button */}
                <rect
                    x="0.5"
                    y="46.5"
                    width="13"
                    height="13"
                    stroke="#000"
                    fill="none"
                    ref={colorButtonIndicatorElementRef}
                />
                <rect
                    x="3.5"
                    y="49.5"
                    width="7"
                    height="7"
                    stroke="#000"
                    fill="#000"
                    ref={colorButtonElementRef}
                />
                <UnknownOverlay ref={colorUnknownElementRef} x={3.5} y={49.5} width={7} height={7} />
                <rect
                    x="0.5"
                    y="46.5"
                    width="13"
                    height="13"
                    stroke="rgba(0,0,0,0)"
                    fill="rgba(0,0,0,0)"
                    onmousedown={this.assignColor}
                />

                {/* none button */}
                <rect
                    x="27.5"
                    y="46.5"
                    width="13"
                    height="13"
                    stroke="#000"
                    fill="none"
                    ref={noneButtonIndicatorElementRef}
                />
                <rect x="30.5" y="49.5" width="7" height="7" stroke="#000" fill="#fff" />
                <line x1="32" y1="55" x2="36" y2="51" stroke="#f00" strokeWidth="2" strokeLinecap="round" />
                <rect
                    x="27.5"
                    y="46.5"
                    width="13"
                    height="13"
                    stroke="rgba(0,0,0,0)"
                    fill="rgba(0,0,0,0)"
                    onmousedown={this.assignNone}
                />
            </svg>
        ) as SVGElement

        this.fillElement = fillElementRef.current!
        this.fillNoneElement = fillNoneElementRef.current!
        this.strokeOuterFrame = strokeOuterFrameRef.current!
        this.strokeElement = strokeElementRef.current!
        this.strokeNoneElement = strokeNoneElementRef.current!
        this.strokeHitBox = strokeHitBoxRef.current!
        this.colorButtonIndicatorElement = colorButtonIndicatorElementRef.current!
        this.colorButtonElement = colorButtonElementRef.current!
        this.noneButtonIndicatorElement = noneButtonIndicatorElementRef.current!
        this.hack = hackRef.current

        this.attachShadow({ mode: "open" })
        this.shadowRoot!.appendChild(document.importNode(strokeandfillStyle, true))
        this.shadowRoot!.appendChild(document.importNode(specialValueStyle, true))
        this.shadowRoot!.appendChild(this.svg)

        this.fillUnknownElement = fillUnknownElementRef.current!
        this.strokeUnknownElement = strokeUnknownElementRef.current!
        this.strokeUnknownElement.setAttributeNS("", "mask", "url(#stroke-mask)")
        this.hackUnknownElement = hackUnknownElementRef.current!
        this.colorUnknownElement = colorUnknownElementRef.current!

        this.strokeOrFill.signal.add(() => this.updateView(), this)
        if (props && props.attributes) this.setShapeAttributes(props.attributes)
    }

    /**
     * assigns the color to the stroke or fill which is currently being edited
     */
    setColor(value: OptionalColorValue) {
        this.setActiveColor(value)
    }

    private get activeColor(): OptionalColorModel | undefined {
        switch (this.strokeOrFill.value) {
            case StrokeOrFill.STROKE:
                return this.shapeAttributes?.stroke
            case StrokeOrFill.FILL:
                return this.shapeAttributes?.fill
        }
        return undefined
    }

    private setActiveColor(value: OptionalColorValue) {
        if (!this.shapeAttributes) return
        const { stroke, fill } = this.shapeAttributes
        switch (this.strokeOrFill.value) {
            case StrokeOrFill.STROKE:
                stroke.value = value
                break
            case StrokeOrFill.FILL:
                fill.value = value
                break
            case StrokeOrFill.NONE:
                stroke.value = VALUE_UNKNOWN
                fill.value = VALUE_UNKNOWN
                break
            case StrokeOrFill.BOTH:
                stroke.value = value
                fill.value = value
                break
        }
    }

    setShapeAttributes(attributes: ShapeAttributes) {
        if (this.shapeAttributes === attributes) return
        this.shapeAttributes = attributes
        const update = () => this.updateView()
        attributes.stroke.signal.add(update, this)
        attributes.fill.signal.add(update, this)
        this.updateView()
    }

    @bind focusFillBox() {
        this.strokeOrFill.value = StrokeOrFill.FILL
        // move the fill box in front of the stroke box
        this.svg.removeChild(this.fillElement)
        this.svg.removeChild(this.fillUnknownElement)
        this.svg.removeChild(this.fillNoneElement)
        this.svg.insertBefore(this.fillNoneElement, this.strokeHitBox.nextSibling)
        this.svg.insertBefore(this.fillUnknownElement, this.strokeHitBox.nextSibling)
        this.svg.insertBefore(this.fillElement, this.strokeHitBox.nextSibling)
    }

    @bind focusStrokeBox() {
        this.strokeOrFill.value = StrokeOrFill.STROKE
        // move the stroke box in front of the fill box
        this.svg.removeChild(this.fillElement)
        this.svg.removeChild(this.fillUnknownElement)
        this.svg.removeChild(this.fillNoneElement)
        this.svg.insertBefore(this.fillElement, this.strokeOuterFrame)
        this.svg.insertBefore(this.fillUnknownElement, this.strokeOuterFrame)
        this.svg.insertBefore(this.fillNoneElement, this.strokeOuterFrame)
    }

    @bind swapStrokeAndFill() {
        if (!this.shapeAttributes) return
        const { stroke, fill } = this.shapeAttributes
        stroke.signal.lock()
        fill.signal.lock()
        const akku = modelColor(stroke)
        stroke.value = modelColor(fill)
        fill.value = akku
        stroke.signal.unlock()
        fill.signal.unlock()

        const swap = this.stroke
        this.stroke = this.fill
        this.fill = swap
    }

    @bind setDefaultStrokeAndFill() {
        if (!this.shapeAttributes) return
        const { stroke, fill } = this.shapeAttributes
        stroke.signal.lock()
        fill.signal.lock()
        stroke.value = { r: 0, g: 0, b: 0, a: 255 }
        fill.value = { r: 255, g: 255, b: 255, a: 255 }
        stroke.signal.unlock()
        fill.signal.unlock()
    }

    @bind assignColor() {
        const active = this.activeColor
        if (!active) return
        active.value = this.strokeOrFill.value === StrokeOrFill.FILL ? this.fill : this.stroke
        active.signal.emit({ type: ALL }) // force assigning the current colors to the selection
    }

    @bind assignNone() {
        this.setActiveColor(undefined)
    }

    updateView() {
        if (!this.shapeAttributes) return
        const { stroke, fill } = this.shapeAttributes
        const activeColor = this.activeColor
        const strokeColor = colorValue(stroke)
        const fillColor = colorValue(fill)
        if (strokeColor) this.stroke = strokeColor
        if (fillColor) this.fill = fillColor
        const isNone = activeColor !== undefined && !activeColor.isUnknown() && colorValue(activeColor) === undefined
        this.noneButtonIndicatorElement.setAttributeNS("", "fill", isNone ? "#888" : "#ddd")
        this.colorButtonIndicatorElement.setAttributeNS("", "fill", isNone ? "#ddd" : "#888")
        this.colorButtonElement.setAttributeNS(
            "",
            "fill",
            rgbaToString(this.strokeOrFill.value === StrokeOrFill.STROKE ? this.stroke : this.fill)
        )
        this.colorUnknownElement.setAttributeNS("", "display", activeColor?.isUnknown() ? "inline" : "none")
        this.strokeUnknownElement.setAttributeNS("", "display", stroke.isUnknown() ? "inline" : "none")
        this.fillUnknownElement.setAttributeNS("", "display", fill.isUnknown() ? "inline" : "none")
        this.hackUnknownElement.setAttributeNS("", "display", fill.isUnknown() ? "inline" : "none")
        if (strokeColor === undefined) {
            this.strokeElement.setAttributeNS("", "fill", "#fff")
            this.strokeElement.setAttributeNS("", "stroke", "#fff")
            this.strokeNoneElement.setAttributeNS("", "stroke", stroke.isUnknown() ? "none" : "#f00")
        } else {
            this.strokeElement.setAttributeNS("", "fill", rgbaToString(this.stroke))
            this.strokeElement.setAttributeNS("", "stroke", rgbaToString(this.stroke))
            this.strokeNoneElement.setAttributeNS("", "stroke", "none")
        }
        if (fillColor === undefined) {
            this.fillElement.setAttributeNS("", "fill", "#fff")
            this.fillNoneElement.setAttributeNS("", "stroke", fill.isUnknown() ? "none" : "#f00")
            this.hack.setAttributeNS("", "fill", "#fff")
        } else {
            this.fillElement.setAttributeNS("", "fill", rgbaToString(this.fill))
            this.fillNoneElement.setAttributeNS("", "stroke", "none")
            this.hack.setAttributeNS("", "fill", rgbaToString(this.fill))
        }
    }
}

StrokeAndFill.define("toad-strokeandfill", StrokeAndFill)
