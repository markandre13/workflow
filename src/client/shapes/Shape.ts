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

import { Attribute, AttributeType, StrokeEndType, RGBA } from "shared/workflow"
import * as value from "shared/workflow_value"
import * as valuetype from "shared/workflow_valuetype"
import { Path, AbstractPath } from "../paths"
import { Rectangle } from "shared/geometry/Rectangle"
import { PointLike } from "shared/geometry/Point"
import { Matrix } from "shared/geometry/Matrix"
import { GIOPDecoder } from "corba.js"
import { deepEqual } from "toad.js/util/deepEqual"

type AttributeSetterRequest =
    | [type: AttributeType.STROKE_RGBA, value: RGBA]
    | [type: AttributeType.FILL_RGBA, value: RGBA]
    | [type: AttributeType.STROKE_WIDTH, value: number]
    | [type: AttributeType.STROKE_START, value: StrokeEndType]
    | [type: AttributeType.STROKE_END, value: StrokeEndType]
    | [type: AttributeType.RELATED_SHAPES, value: Shape[]]

type AttributeGetterResponse = {
    [AttributeType.STROKE_RGBA]: RGBA
    [AttributeType.FILL_RGBA]: RGBA
    [AttributeType.STROKE_WIDTH]: number
    [AttributeType.STROKE_START]: StrokeEndType
    [AttributeType.STROKE_END]: StrokeEndType
    [AttributeType.RELATED_SHAPES]: Shape[]
}

/**
 * The base class of a shapes like rectangle, circle, bezier curve, text, image, etc
 */
export abstract class Shape implements valuetype.Shape {
    // each shape has an id shared by all clients
    id!: number

    // each shape has an optional affine transformation
    matrix!: Matrix // FIXME in corba.js: should be optional (as per CORBA every object is optional... :()
    attributes!: Array<Attribute>

    // fixme: move into ShapeEditorConfig
    public static readonly SHAPE_RANGE = 5.0
    public static readonly HANDLE_RANGE = 5.0
    // when a pressed point is moved more than this distance, we start dragging
    public static readonly DRAG_START_DISTANCE = 1.0

    constructor(init?: Partial<value.Shape> | GIOPDecoder) {
        value.initShape(this, init)
    }

    unsupportedAttributes(): AttributeType[] {
        return []
    }

    setAttributeValue(...[type, value]: AttributeSetterRequest): boolean {
        switch (type) {
            case AttributeType.STROKE_RGBA: return this.setAttribute({ type, strokeRGBA: value })
            case AttributeType.FILL_RGBA: return this.setAttribute({ type, fillRGBA: value })
            case AttributeType.STROKE_WIDTH: return this.setAttribute({ type, strokeWidth: value })
            case AttributeType.STROKE_START: return this.setAttribute({ type, strokeStart: value })
            case AttributeType.STROKE_END: return this.setAttribute({ type, strokeEnd: value })
            case AttributeType.RELATED_SHAPES: return this.setAttribute({ type, relatedShapes: value })
        }
    }

    getAttributeValue<T extends AttributeType>(type: T): AttributeGetterResponse[T] | null | undefined {
        const attr = this.getAttribute(type)
        if (!attr) {
            return attr
        }
        switch (attr.type) {
            case AttributeType.STROKE_RGBA: return attr.strokeRGBA as AttributeGetterResponse[T]
            case AttributeType.FILL_RGBA: return attr.fillRGBA as AttributeGetterResponse[T]
            case AttributeType.STROKE_WIDTH: return attr.strokeWidth as AttributeGetterResponse[T]
            case AttributeType.STROKE_START: return attr.strokeStart as AttributeGetterResponse[T]
            case AttributeType.STROKE_END: return attr.strokeEnd as AttributeGetterResponse[T]
        }
    }

    setAttribute(attribute: Attribute): boolean {
        if (this.unsupportedAttributes().includes(attribute.type)) {
            return false
        }
        for (let i = 0; i < this.attributes.length; ++i) {
            if (this.attributes[i].type === attribute.type) {
                if (deepEqual(this.attributes[i], attribute)) {
                    return false
                }
                this.attributes[i] = attribute
                return true
            }
        }
        this.attributes.push(attribute)
        return true
    }

    clearAttribute(type: AttributeType): boolean {
        for (let i = 0; i < this.attributes.length; ++i) {
            if (this.attributes[i].type === type) {
                this.attributes.splice(i, 1)
                return true
            }
        }
        return false
    }

    /**
     * 
     * @param type 
     * @returns 
     *   * the attribute if found
     *   * undefined if the shape does not support the attribute
     *   * null if the attribute is supported by the shape but has not been set
     */
    getAttribute(type: AttributeType): Attribute | undefined | null {
        if (this.unsupportedAttributes().includes(type)) {
            return undefined
        }
        for (let a of this.attributes) {
            if (a.type === type) {
                return a
            }
        }
        return null
    }

    /**
     * The shape's outline/path.
     */
    abstract getPath(): Path
    /**
     * create/update the shape's SVGElement
     * 
     * @param path The result from getPath() with transformations being applied.
     * @param parentSVG The SVGElement which will be this SVGElement's parent.
     * @param svg The SVGElement from a former invocation of updateSVG().
     */
    updateSVG(path: AbstractPath, parentSVG: SVGElement, svg?: SVGElement): SVGElement {
        throw Error("updateSVG is not implemented for this class")
    }

    /**
     * Return the shape's distance towards 'point'.
     * This is used when selecting shapes.
     * Return <=0 when the point is within the shape
     * @param point Point to measure the distance to.
     */
    abstract distance(point: PointLike): number
    /**
     * Return the shapes boundary.
     * (Shouldn't getPath() provide the nessecary data?)
     */
    abstract bounds(): Rectangle
    /**
     * Apply an affine transformation to the shape.
     * This is used to move, scale and shear the shape with the SelectTool.
     * 
     * When the shape can not handle the transform, return 'false'. Then the
     * ShapeEditor will apply the transform to the shape's path and track the
     * transformation in Shape.matrix.
     * 
     * The implementation of Shape.transform() can be used as an example for this approach.
     * 
     * @param matrix
     */
    abstract transform(matrix: Matrix): boolean
    /**
     * This is used to display a shape's handles.
     * 
     * It will be called with handleId 0, 1, 2, ... unless 'undefined' is returned.
     * 
     * The implementation of Shape.(get|set)HandlePosition can be used as an example for this approach.
     * @param handleId
     */
    abstract getHandlePosition(handleId: number): PointLike | undefined
    /**
     * This is used to modify a shape's handles.
     * 
     * The implementation of Shape.(get|set)HandlePosition can be used as an example for this approach.
     * 
     * @param handleId 
     * @param position The position to set the handleId to.
     */
    abstract setHandlePosition(handleId: number, position: PointLike): void
}
