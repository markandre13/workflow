import { expect } from "chai"
import { nearestPointOnCurve, nearestPointOnCurve2 } from "shared/geometry/nearestPointOnCurve"

describe("geometry", function () {
    it("nearestPointOnCurve2 matches brute force", function () {
        const curve = [
            { x: 0.0, y: 0.0 },
            { x: 1.0, y: 2.0 },
            { x: 3.0, y: 3.0 },
            { x: 4.0, y: 2.0 },
        ]
        const points = [
            { x: 3.5, y: 2.0 },
            { x: -2.0, y: 1.0 },
            { x: 2.0, y: 5.0 },
            { x: 0.5, y: 0.5 },
        ]
        const steps = 20000
        for (const p of points) {
            let bruteDist = Number.MAX_VALUE
            for (let i = 0; i <= steps; i++) {
                const t = i / steps
                const mt = 1 - t
                const x = mt * mt * mt * curve[0].x + 3 * mt * mt * t * curve[1].x + 3 * mt * t * t * curve[2].x + t * t * t * curve[3].x
                const y = mt * mt * mt * curve[0].y + 3 * mt * mt * t * curve[1].y + 3 * mt * t * t * curve[2].y + t * t * t * curve[3].y
                bruteDist = Math.min(bruteDist, Math.hypot(p.x - x, p.y - y))
            }
            const r = nearestPointOnCurve2(p, curve)
            expect(r.distance).to.be.closeTo(Math.hypot(p.x - r.point.x, p.y - r.point.y), 1e-9)
            expect(r.distance).to.be.closeTo(bruteDist, 1e-3)
        }
    })
})
