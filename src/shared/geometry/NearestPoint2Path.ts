import { NearestPoint2Segment } from "./NearestPoint2Segment"

/**
 * result when calculating closest point to path
 */
export interface NearestPoint2Path extends NearestPoint2Segment {
    /**
     * path segment
     */
    segment: number
}
