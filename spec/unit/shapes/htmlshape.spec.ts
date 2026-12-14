import { describe, it, expect } from "vitest"

import { HTMLShape } from "client/shapes/HTMLShape";

describe("HTMLShape", () => {
    it("the size of the shape is the size of the text", () => {
        const shape = new HTMLShape({ origin: { x: 10, y: 20 }, html: "Hello" })
        expect(shape.html).to.equal("Hello")
        expect(shape.size.width).to.be.greaterThan(0)
        expect(shape.size.height).to.be.greaterThan(0)

        const two = new HTMLShape({ origin: { x: 0, y: 0 }, html: "Hello<br/>World" })
        expect(two.size.height).to.be.closeTo(shape.size.height * 2, 0.5)
    })

    it("renders the text with its formatting", () => {
        const shape = new HTMLShape({ origin: { x: 10, y: 20 }, html: "a <b>bold</b> &amp; <i>it</i>" })
        const svg = shape.updateSVG(shape.getPath(), document.createElementNS("http://www.w3.org/2000/svg", "svg")) as SVGGElement
        const texts = [...svg.querySelectorAll("text")]
        expect(texts.map((t) => t.textContent)).to.deep.equal(["a ", "bold", " ", "&", " ", "it"])
        expect(texts[1].getAttribute("font-weight")).to.equal("bold")
        expect(texts[5].getAttribute("font-style")).to.equal("italic")
        expect(Number(texts[0].getAttribute("x"))).to.equal(10)
    })

    it("typing changes the html", () => {
        const shape = new HTMLShape({ origin: { x: 0, y: 0 }, html: "" })
        shape.mouseEvent({ type: "down", pos: { x: 0, y: 0 }, leftButton: true })
        expect(shape.keyDown({ key: "H" })).to.be.true
        expect(shape.keyDown({ key: "i" })).to.be.true
        expect(shape.html).to.equal("Hi")
    })

    it("the distance is negative inside the shape", () => {
        const shape = new HTMLShape({ origin: { x: 10, y: 10 }, html: "Hello" })
        expect(shape.distance({ x: 11, y: 11 })).to.be.lessThan(0)
        expect(shape.distance({ x: 0, y: 0 })).to.be.greaterThan(0)
    })
})
