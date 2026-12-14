import { ORB } from "corba.js"
import { initializeORB } from "client/workflow"
import { LocalDrawingModel } from "client/shapeeditor/LocalDrawingModel"
import { Shape } from "client/shapes/Shape";
import { RectangleShape } from "client/shapes/RectangleShape";
import { TextShape } from "client/shapes/TextShape";
import { expect } from "chai"

import {ShapeEditorScene} from "./ShapeEditorScene"
import { Layer } from "client/shapeeditor/Layer";

// NOTE: this was originally written to check the get/set of Text's "text" attribute
// and that it works together with corba.js's serialization/deserialization.
//
// Testing wheter getter/setter's work as attributes should be moved into corba.js
// so that a simple test here for setting/getting the value works.
describe("shape serialization/deserialization", function() {

    const orb = new ORB()
    //    orb.debug = 1
    initializeORB(orb)
    const model = new LocalDrawingModel()
    const layer = new Layer()
    model.layers.push(layer)

    function wire(shape: Shape) {
        layer.data.length = 0
    
        layer.data.push(shape)
        // console.log(layer.data[0])
        const output = orb.serialize(layer)
        // console.log(output)
        const input = orb.deserialize(output)
        // console.log(input.data[0])
        return input
    }

    it("Rectangle", function() {
        const shape = new RectangleShape({origin: {x: 15, y: 20}, size: {width: 25, height: 30} })
        expect(layer).to.deep.equal(wire(shape))
    })

    it("Text", function() {
        const scene = new ShapeEditorScene()
        scene.createTextArea()
        scene.keydown("KeyA")
        scene.keydown("Space")
        scene.keydown("KeyB")

        const textOrig = scene.model.layers[0].data[0] as TextShape
        const stream = orb.serialize(textOrig)
        const textCopy = orb.deserialize(stream) as TextShape

        expect(textCopy.text).to.equal("a b")
    })
})
