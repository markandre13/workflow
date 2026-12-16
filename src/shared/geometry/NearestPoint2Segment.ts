import { PointLike } from "./Point"

/**
 * result when calculating nearest point to a line or bezier curve
 */
export interface NearestPoint2Segment {
    /**
     * nearest point found
     */
    point: PointLike
    /**
     * distance between point and nearest point
     */
    distance: number
    /**
     * factor on line or curve
     */
    u: number
}
