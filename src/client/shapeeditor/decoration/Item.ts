import { nonScalingStroke } from "./util"
import { Decoration } from "./Decoration"

/**
 * an element of the decoration, which keeps its geometry in canvas units and
 * draws itself again when the zoom changes
 */
export abstract class Item<E extends SVGElement = SVGElement> {
    constructor(protected readonly decoration: Decoration, readonly element: E) {
        nonScalingStroke(element)
    }
    abstract draw(handleSize: number): void
    show() {
        this.element.style.display = ""
    }
    hide() {
        this.element.style.display = "none"
    }
    remove() {
        this.element.remove()
        this.decoration.forget(this)
    }
}
