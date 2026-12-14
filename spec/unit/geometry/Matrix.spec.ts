import { expect } from "chai"
import { Matrix } from "shared/geometry/Matrix"
import { Size } from "shared/geometry/Size"

describe("Matrix", () => {
    describe("constructor", () => {
        it("Matrix() is the identity", () => {
            const m = new Matrix()
            expect(m.isIdentity()).to.be.true
        })
        it("Matrix({a, b, c, d, e, f})", () => {
            const m = new Matrix({ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 })
            expect(m.a).to.equal(1)
            expect(m.b).to.equal(2)
            expect(m.c).to.equal(3)
            expect(m.d).to.equal(4)
            expect(m.e).to.equal(5)
            expect(m.f).to.equal(6)
        })
        it("Matrix(matrix: Matrix) copies", () => {
            const m = new Matrix({ a: 2, b: 0, c: 0, d: 3, e: 4, f: 5 })
            const copy = new Matrix(m)
            expect(copy.a).to.equal(2)
            expect(copy.d).to.equal(3)
            expect(copy.e).to.equal(4)
            expect(copy.f).to.equal(5)
        })
    })

    describe("predicates", () => {
        it("isIdentity", () => {
            expect(new Matrix().isIdentity()).to.be.true
            expect(new Matrix().translate({ x: 1, y: 0 }).isIdentity()).to.be.false
            expect(new Matrix().scale(2, 2).isIdentity()).to.be.false
        })
        it("isOnlyTranslate", () => {
            expect(new Matrix().translate({ x: 1, y: 2 }).isOnlyTranslate()).to.be.true
            expect(new Matrix().scale(2, 2).isOnlyTranslate()).to.be.false
        })
        it("isOnlyTranslateAndScale", () => {
            expect(new Matrix().translate({ x: 1, y: 2 }).scale(2, 3).isOnlyTranslateAndScale()).to.be.true
            expect(new Matrix().rotate(0.5).isOnlyTranslateAndScale()).to.be.false
        })
    })

    describe("identity()", () => {
        it("resets the matrix", () => {
            const m = new Matrix().translate({ x: 1, y: 2 }).scale(3, 4)
            m.identity()
            expect(m.isIdentity()).to.be.true
        })
    })

    describe("transformPoint()", () => {
        it("identity keeps the point", () => {
            const p = new Matrix().transformPoint({ x: 3, y: 7 })
            expect(p.x).to.equal(3)
            expect(p.y).to.equal(7)
        })
        it("translate", () => {
            const p = new Matrix().translate({ x: 10, y: 20 }).transformPoint({ x: 1, y: 2 })
            expect(p.x).to.equal(11)
            expect(p.y).to.equal(22)
        })
        it("scale", () => {
            const p = new Matrix().scale(2, 3).transformPoint({ x: 1, y: 1 })
            expect(p.x).to.equal(2)
            expect(p.y).to.equal(3)
        })
        it("rotate by 90 degrees", () => {
            const p = new Matrix().rotate(Math.PI / 2).transformPoint({ x: 1, y: 0 })
            expect(p.x).to.be.closeTo(0, 1e-9)
            expect(p.y).to.be.closeTo(1, 1e-9)
        })
        it("transformArrayPoint gives the same result", () => {
            const m = new Matrix().translate({ x: 10, y: 20 }).scale(2, 3)
            const p = m.transformPoint({ x: 1, y: 2 })
            const a = m.transformArrayPoint([1, 2])
            expect(a[0]).to.equal(p.x)
            expect(a[1]).to.equal(p.y)
        })
    })

    describe("transformSize()", () => {
        it("scales the size", () => {
            const s = new Matrix().scale(2, 3).transformSize(new Size(10, 5))
            expect(s.width).to.equal(20)
            expect(s.height).to.equal(15)
        })
        it("ignores translation", () => {
            const s = new Matrix().translate({ x: 100, y: 100 }).transformSize(new Size(10, 5))
            expect(s.width).to.equal(10)
            expect(s.height).to.equal(5)
        })
    })

    describe("translate, scale and rotate", () => {
        it("translate is applied after the existing transform", () => {
            const p = new Matrix().scale(2, 2).translate({ x: 10, y: 0 }).transformPoint({ x: 1, y: 0 })
            expect(p.x).to.equal(12)
            expect(p.y).to.equal(0)
        })
        it("scale is applied after the existing transform", () => {
            const p = new Matrix().translate({ x: 10, y: 0 }).scale(2, 2).transformPoint({ x: 1, y: 0 })
            expect(p.x).to.equal(22)
            expect(p.y).to.equal(0)
        })
        it("rotate is applied after the existing transform", () => {
            const p = new Matrix().scale(2, 2).rotate(Math.PI / 2).transformPoint({ x: 1, y: 0 })
            expect(p.x).to.be.closeTo(0, 1e-9)
            expect(p.y).to.be.closeTo(2, 1e-9)
        })
    })

    describe("postTranslate, postScale and postRotate", () => {
        it("postTranslate is applied before the existing transform", () => {
            const p = new Matrix().scale(2, 2).postTranslate({ x: 10, y: 0 }).transformPoint({ x: 0, y: 0 })
            expect(p.x).to.equal(20)
            expect(p.y).to.equal(0)
        })
        it("postScale is applied before the existing transform", () => {
            const p = new Matrix().translate({ x: 10, y: 0 }).postScale(2, 2).transformPoint({ x: 1, y: 0 })
            expect(p.x).to.equal(12)
            expect(p.y).to.equal(0)
        })
        it("postRotate is applied before the existing transform", () => {
            const p = new Matrix().translate({ x: 1, y: 0 }).postRotate(Math.PI / 2).transformPoint({ x: 1, y: 0 })
            expect(p.x).to.be.closeTo(1, 1e-9)
            expect(p.y).to.be.closeTo(1, 1e-9)
        })
    })

    describe("append() and prepend()", () => {
        it("prepend(m) applies m after this", () => {
            const m = new Matrix().scale(2, 2)
            const p = new Matrix().translate({ x: 10, y: 0 }).prepend(m).transformPoint({ x: 0, y: 0 })
            expect(p.x).to.equal(20)
            expect(p.y).to.equal(0)
        })
        it("append(m) applies m before this", () => {
            const m = new Matrix().translate({ x: 10, y: 0 })
            const p = new Matrix().scale(2, 2).append(m).transformPoint({ x: 0, y: 0 })
            expect(p.x).to.equal(20)
            expect(p.y).to.equal(0)
        })
    })

    describe("invert()", () => {
        it("inverse of identity is identity", () => {
            expect(new Matrix().invert().isIdentity()).to.be.true
        })
        it("inverse undoes the transform", () => {
            const m = new Matrix().translate({ x: 10, y: 20 }).scale(2, 4).rotate(0.3)
            const inv = new Matrix(m).invert()
            const p = inv.transformPoint(m.transformPoint({ x: 3, y: -7 }))
            expect(p.x).to.be.closeTo(3, 1e-9)
            expect(p.y).to.be.closeTo(-7, 1e-9)
        })
        it("inverting twice gives the original", () => {
            const m = new Matrix().translate({ x: 5, y: 6 }).scale(2, 3)
            const twice = new Matrix(m).invert().invert()
            expect(twice.a).to.be.closeTo(m.a, 1e-9)
            expect(twice.b).to.be.closeTo(m.b, 1e-9)
            expect(twice.c).to.be.closeTo(m.c, 1e-9)
            expect(twice.d).to.be.closeTo(m.d, 1e-9)
            expect(twice.e).to.be.closeTo(m.e, 1e-9)
            expect(twice.f).to.be.closeTo(m.f, 1e-9)
        })
    })

    describe("getRotation()", () => {
        it("returns the rotation angle", () => {
            expect(new Matrix().rotate(0.5).getRotation()).to.be.closeTo(0.5, 1e-9)
        })
        it("identity has no rotation", () => {
            expect(new Matrix().getRotation()).to.be.closeTo(0, 1e-9)
        })
        it("returns NaN for a skewed matrix", () => {
            expect(new Matrix({ a: 1, b: 0, c: 1, d: 1, e: 0, f: 0 }).getRotation()).to.be.NaN
        })
    })

    describe("toString()", () => {
        it("describes the matrix", () => {
            expect(new Matrix().translate({ x: 1, y: 2 }).toString())
                .to.equal("{rotate: [1, 0, 0, 1], translate: [1, 2]}")
        })
    })
})
