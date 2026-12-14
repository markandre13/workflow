
export const ns = "http://www.w3.org/2000/svg"
export const COLOR = "rgb(79,128,255)"
export const TRANSPARENT = "rgba(0,0,0,0)"

/**
 *  keeps a stroke one screen pixel wide, whatever the zoom
 */
export function nonScalingStroke(svg: Element) {
    svg.setAttributeNS("", "vector-effect", "non-scaling-stroke")
}

/**
 * the middle of a pixel, so that thin lines are sharp
 */
export function pixel(v: number): number {
    return Math.round(v - 0.5) + 0.5
}
