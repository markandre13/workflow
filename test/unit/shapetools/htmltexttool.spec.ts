import { describe, it, expect } from "vitest"

import { ShapeEditorScene } from "../ShapeEditorScene"
import { HTMLTextTool } from "client/shapetools/HTMLTextTool"
import { EditorKeyboardEvent } from "client/shapeeditor/EditorKeyboardEvent"
import { HTMLShape } from "client/shapes"

function keydown(scene: ShapeEditorScene, key: string, options: KeyboardEventInit = {}) {
    const event = new EditorKeyboardEvent(scene.shapeeditor, new KeyboardEvent("keydown", { key, ...options }))
    return event
}

describe("HTMLTextTool", () => {
    it("drawing a text area creates an HTML shape which can be typed into", () => {
        const scene = new ShapeEditorScene()
        const tool = new HTMLTextTool()
        scene.shapeeditor.setTool(tool)

        scene.pointerDownAt({ x: 100, y: 100 })
        scene.pointerTo({ x: 200, y: 150 })
        scene.pointerUp()

        const shape = tool.shape!
        expect(shape).to.be.instanceOf(HTMLShape)
        expect(shape.origin).to.deep.equal({ x: 100, y: 100 })
        expect(shape.size.width).to.equal(100)
        expect(shape.size.height).to.equal(50)
        expect(shape.editing).to.be.true

        tool.keydown(keydown(scene, "H"))
        tool.keydown(keydown(scene, "i"))
        expect(shape.html).to.equal("Hi")
    })

    it("Ctrl+B bolds the selection", () => {
        const scene = new ShapeEditorScene()
        const tool = new HTMLTextTool()
        scene.shapeeditor.setTool(tool)

        scene.pointerDownAt({ x: 100, y: 100 })
        scene.pointerTo({ x: 200, y: 150 })
        scene.pointerUp()

        const shape = tool.shape!
        tool.keydown(keydown(scene, "H"))
        tool.keydown(keydown(scene, "i"))
        tool.keydown(keydown(scene, "ArrowLeft", { shiftKey: true }))
        tool.keydown(keydown(scene, "b", { ctrlKey: true }))
        expect(shape.html).to.equal("H<b>i</b>")
    })

    it("the shape keeps the size of the drawn area when the text is smaller", () => {
        const scene = new ShapeEditorScene()
        const tool = new HTMLTextTool()
        scene.shapeeditor.setTool(tool)

        scene.pointerDownAt({ x: 100, y: 100 })
        scene.pointerTo({ x: 300, y: 200 })
        scene.pointerUp()

        tool.keydown(keydown(scene, "x"))
        expect(tool.shape!.size.width).to.equal(200)
        expect(tool.shape!.size.height).to.equal(100)
    })
})
