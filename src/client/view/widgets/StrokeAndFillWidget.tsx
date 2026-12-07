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

import { rgbaToString } from "client/utils/color"
import { RGBA } from "shared/workflow"
import { View } from "toad.js/viewkit/View"
import { ValueModel } from "toad.js/appkit/ValueModel"
import { specialStyle } from "toad.js/style/tx-special"
import { replaceChildren, type HTMLElementProps, type JSX } from "toad.jsx"
import { ShapeAttributes } from "../../app/ShapeAttributes"
import { EnumModel } from "toad.js/appkit/EnumModel"
import { OptionalColorValue } from "client/app/OptionalColorModel"
import { SVGForeignObjectElementProps } from "toad.jsx/svg"

let specialValueStyle = document.createElement("style")
specialValueStyle.textContent = specialStyle

/**
 * an element showing VALUE_UNKNOWN, a foreignObject is needed as the CSS background of tx-unknown is not painted by svg elements
 */
function UnknownOverlay(props: SVGForeignObjectElementProps): SVGForeignObjectElement {
    return (
        <foreignObject
            {...props}
            pointerEvents="none"
        >
            <div class="tx-unknown" style={{ width: "100%", height: "100%" }} />
        </foreignObject>
    ) as SVGForeignObjectElement
}

enum Active {
    STROKE,
    FILL
}

function isRGBA(value: any): value is RGBA {
    if (typeof value !== "object") {
        return false
    }
    return typeof value.r === "number"
        && typeof value.g === "number"
        && typeof value.b === "number"
        && typeof value.a === "number"
}

// TODO: move the state into a model for separate testing
export class StrokeAndFill extends View {
    // svg!: SVGElement

    private shapeAttributes?: ShapeAttributes
    private readonly active = new EnumModel(Active.STROKE, Active)
    private readonly lastActiveColor = new ValueModel<RGBA>({ r: 0, g: 0, b: 0, a: 0 })

    constructor(props?: HTMLElementProps & { attributes?: ShapeAttributes }) {
        super(props)
        this.shapeAttributes = props?.attributes

        //
        // Application Layer (move into StrokeAndFillState?)
        //

        if (this.shapeAttributes?.stroke.value) {
            this.lastActiveColor.value = this.shapeAttributes.stroke.value
        }

        const updateLastActiveColor = () => {
            if (!this.shapeAttributes) return
            let value
            switch (this.active.value) {
                case Active.STROKE:
                    value = this.shapeAttributes.stroke.value
                    break
                case Active.FILL:
                    value = this.shapeAttributes.fill.value
                    break
            }
            if (value) {
                this.lastActiveColor.value = value
            }
        }
        this.shapeAttributes?.stroke.signal.add(updateLastActiveColor)
        this.shapeAttributes?.fill.signal.add(updateLastActiveColor)

        const makeFillActive = () => {
            this.active.value = Active.FILL
            const a = props?.attributes
            if (isRGBA(a?.fill.value)) {
                this.lastActiveColor.value = a.fill.value
            }
        }
        const makeStrokeActive = () => {
            this.active.value = Active.STROKE
            const a = props?.attributes
            if (isRGBA(a?.stroke.value)) {
                this.lastActiveColor.value = a.stroke.value
            }
        }
        const swapStrokeAndFill = () => {
            const a = props?.attributes
            if (!a) return
            const fillValue = a.fill.value
            a.fill.value = a.stroke.value
            a.stroke.value = fillValue
        }
        const setDefaultStrokeAndFill = () => {
            const a = props?.attributes
            if (!a) return
            a.stroke.value = { r: 0, g: 0, b: 0, a: 255 }
            a.fill.value = { r: 255, g: 255, b: 255, a: 255 }
        }
        const setHasColor = () => {
            this.setColor(this.lastActiveColor.value)
        }
        const setNoColor = () => {
            this.setColor(undefined)
        }

        const svg = <svg style={{ top: 0, left: 0, width: "41px", height: "60px", background: "none" }}>
            <defs>
                {/* the stroke area is see-through, so we need to cut it out from UnknownOverlay */}
                <mask id="stroke-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="41" height="60">
                    <rect x="0" y="0" width="41" height="60" fill="#fff" />
                    <rect x="21.5" y="21.5" width="11" height="11" stroke="#000" fill="#000" />
                </mask>
            </defs>
            {/* fill: not active */}
            <g onpointerdown={makeFillActive}>
                <rect x="0.5" y="0.5" width="27" height="27" stroke="#000" fill="#fff" />
                <rect x="2.5" y="2.5" width="23" height="23"
                    stroke={() => rgbaToString(props?.attributes?.fill.value)}
                    fill={() => rgbaToString(props?.attributes?.fill.value)}
                />
                <line x1="3" y1="25" x2="25" y2="3" stroke="#f00" strokeWidth="2" strokeLinecap="round"
                    style={{ display: () => props?.attributes?.fill.value === undefined ? "" : "none" }} />
                <UnknownOverlay x={0.5} y={0.5} width={27} height={27}
                    style={{ display: () => props?.attributes?.fill.isUnknown() ? "" : "none" }}
                />
            </g>

            {/* stroke */}
            <g onpointerdown={makeStrokeActive}>
                <rect x="13.5" y="13.5" width="27" height="27" stroke="#000" fill="none" />
                <rect x="14.5" y="14.5" width="25" height="25" stroke="#fff" fill="none" />
                <path d="M 15 15 l 24 0 l 0 24 l -24 0 l 0 -24 l 5 5 l 0 14 l 14 0 l 0 -14 l -14 0 z"
                    stroke="none"
                    fill={() => props?.attributes?.stroke.value === undefined ? "#fff" : rgbaToString(props?.attributes?.stroke.value)}
                />
                <rect x="20.5" y="20.5" width="13" height="13" stroke="#fff" fill="none" />

                <line x1="15" y1="39" x2="39" y2="15" stroke="#f00" strokeWidth="2" strokeLinecap="round"
                    style={{
                        display: () =>
                            (!props?.attributes?.stroke.isUnknown() && props?.attributes?.stroke.value === undefined)
                                ? "" : "none"
                    }} />
                <UnknownOverlay x={14} y={14} width={40} height={40} mask="url(#stroke-mask)"
                    style={{ display: () => props?.attributes?.stroke.isUnknown() ? "" : "none" }} />

                <rect x="21.5" y="21.5" width="11" height="11" stroke="#000" fill="none" />
            </g>

            {/* fill: active */}
            <g style={{ display: () => this.active.value === Active.FILL ? "" : "none" }}
                onpointerdown={makeFillActive}
            >
                <rect x="0.5" y="0.5" width="27" height="27" stroke="#000" fill="#fff" />
                <rect x="2.5" y="2.5" width="23" height="23"
                    stroke={() => rgbaToString(props?.attributes?.fill.value)}
                    fill={() => rgbaToString(props?.attributes?.fill.value)}
                />
                <line x1="3" y1="25" x2="25" y2="3" stroke="#f00" strokeWidth="2" strokeLinecap="round"
                    style={{ display: () => props?.attributes?.fill.value === undefined ? "" : "none" }} />
                <UnknownOverlay x={0.5} y={0.5} width={27} height={27}
                    style={{ display: () => props?.attributes?.fill.isUnknown() ? "" : "none" }}
                />
            </g>

            {/* arrow to swap stroke and fill color */}
            <path d="M 31 2.5 L 34 0 L 34  5 Z M 38.5 10 L 36 7 L 41 7 Z" fill="#fff" />
            <path d="M 33.5 2.5 C 38.5 2.5 38.5 2.5 38.5, 7.5" stroke="#fff" fill="none" />
            <rect x="30.5" y="0.5" width="10" height="10"
                stroke="rgba(0,0,0,0)"
                fill="rgba(0,0,0,0)"
                onpointerdown={swapStrokeAndFill}
            >
                <title>swap stroke and fill</title>
            </rect>

            {/* button to reset to default stroke and fill color */}
            <rect x="4.5" y="32.5" width="7" height="7" stroke="#000" fill="#000" />
            <rect x="6.5" y="34.5" width="3" height="3" stroke="#fff" fill="#fff" />
            <rect x="1.5" y="29.5" width="7" height="7" stroke="#000" fill="#fff" />
            <rect x="1.5" y="29.5" width="10" height="10"
                stroke="rgba(0,0,0,0)"
                fill="rgba(0,0,0,0)"
                onpointerdown={setDefaultStrokeAndFill}
            />

            {/* button to make active color defined */}
            <g onpointerdown={setHasColor}>
                <rect x="0.5" y="46.5" width="13" height="13" stroke="#000" fill="#fff" />
                <rect x="3.5" y="49.5" width="7" height="7" stroke="#000"
                    fill={() => rgbaToString(this.lastActiveColor.value)}
                />
            </g>

            {/* button to make active color to undefined (none) */}
            <g onpointerdown={setNoColor}>
                <rect x="27.5" y="46.5" width="13" height="13" stroke="#000" fill="#fff" />
                <rect x="30.5" y="49.5" width="7" height="7" stroke="#000" fill="#fff" />
                <line x1="32" y1="55" x2="36" y2="51" stroke="#f00" strokeWidth="2" strokeLinecap="round" />
            </g>
        </svg>

        this.attachShadow({ mode: "open" })
        replaceChildren(this.shadowRoot!,
            [document.importNode(specialValueStyle, true),
                svg]
        )
    }

    /**
     * assigns the color to the stroke or fill which is currently being edited
     */
    setColor(value: OptionalColorValue) {
        if (!this.shapeAttributes) return
        switch (this.active.value) {
            case Active.STROKE:
                this.shapeAttributes.stroke.value = value
                break
            case Active.FILL:
                this.shapeAttributes.fill.value = value
                break
        }
        // if (value) {
        //     this.lastActiveColor.value = value
        // }
    }
}

StrokeAndFill.define("tx-strokeandfill", StrokeAndFill)
