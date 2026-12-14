import { Shape } from "client/shapes/Shape"
import { Tool } from "../shapetools/Tool"

/**
 * Wrapper for the SVGGElement in which ShapeEditor's outlines are placed
 */
export class Outline {
    outlines: SVGGElement

    constructor(svg: SVGGElement) {
        this.outlines = svg
    }

    createOutlines() {
        for (let shape of Tool.selection.selection) {
            this.outlines.appendChild(this.createOutline(shape))
        }
    }

    createOutline(shape: Shape) {
        let path = shape.getPath()
        if (shape.matrix !== undefined) {
            path.transform(shape.matrix)
        }
        // path.transform(this.transformation)
        let svg = path.updateSVG(undefined)
        Tool.setOutlineColors(svg)
        return svg
    }

    removeOutlines(): void {
        this.outlines.replaceChildren()
    }

    // TODO: try to remove this one
    appendChild(child: SVGElement) { this.outlines.appendChild(child) }
    removeChild(child: SVGElement) { this.outlines.removeChild(child) }
}
