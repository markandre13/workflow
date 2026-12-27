import { describe, it, expect } from "vitest"

import { ShapeEditorScene } from "../ShapeEditorScene"
import { HTMLTextTool } from "client/shapetools/HTMLTextTool"
import { EditorKeyboardEvent } from "client/shapeeditor/EditorKeyboardEvent"
import { HTMLShape } from "client/shapes/HTMLShape";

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
        scene.pointerMoveTo({ x: 200, y: 150 })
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
        scene.pointerMoveTo({ x: 200, y: 150 })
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
        scene.pointerMoveTo({ x: 300, y: 200 })
        scene.pointerUp()

        tool.keydown(keydown(scene, "x"))
        expect(tool.shape!.size.width).to.equal(200)
        expect(tool.shape!.size.height).to.equal(100)
    })
})

describe("HTMLTextTool clipboard", () => {
    function clipboardEvent(type: string, data: Record<string, string> = {}) {
        const clipboardData = new DataTransfer()
        for (const [format, value] of Object.entries(data)) {
            clipboardData.setData(format, value)
        }
        return new ClipboardEvent(type, { clipboardData, cancelable: true })
    }

    function typeAndSelectAll(scene: ShapeEditorScene, tool: HTMLTextTool) {
        scene.pointerDownAt({ x: 100, y: 100 })
        scene.pointerMoveTo({ x: 200, y: 150 })
        scene.pointerUp()
        tool.keydown(keydown(scene, "H"))
        tool.keydown(keydown(scene, "i"))
        tool.keydown(keydown(scene, "ArrowLeft", { shiftKey: true }))
        tool.keydown(keydown(scene, "ArrowLeft", { shiftKey: true }))
    }

    function hiddenCopy(): HTMLElement | null {
        return document.querySelector("body > div[style*='pointer-events']")
    }

    async function waitForHiddenCopyRemoved() {
        await new Promise((resolve) => setTimeout(resolve, 1100))
        expect(hiddenCopy()).toBeNull()
    }

    it("Cmd+C selects the markup in a hidden element for the browser to copy", async () => {
        const scene = new ShapeEditorScene()
        const tool = new HTMLTextTool()
        scene.shapeeditor.setTool(tool)
        typeAndSelectAll(scene, tool)

        scene.shapeeditor.inputCatcher.dispatchEvent(new KeyboardEvent("keydown", { key: "c", metaKey: true }))
        expect(hiddenCopy()?.innerHTML).toBe("Hi")
        expect(tool.shape!.html).toBe("Hi")
        await waitForHiddenCopyRemoved()
    })

    it("Cmd+X copies the selection and removes it", async () => {
        const scene = new ShapeEditorScene()
        const tool = new HTMLTextTool()
        scene.shapeeditor.setTool(tool)
        typeAndSelectAll(scene, tool)

        scene.shapeeditor.inputCatcher.dispatchEvent(new KeyboardEvent("keydown", { key: "x", metaKey: true }))
        expect(hiddenCopy()?.innerHTML).toBe("Hi")
        expect(tool.shape!.html).toBe("")
        await waitForHiddenCopyRemoved()
    })

    it("paste prefers the HTML format", () => {
        const scene = new ShapeEditorScene()
        const tool = new HTMLTextTool()
        scene.shapeeditor.setTool(tool)
        typeAndSelectAll(scene, tool)

        const event = clipboardEvent("paste", { "text/plain": "Yo", "text/html": "<b>Yo</b>" })
        tool.clipboard(scene.shapeeditor, event)
        expect(event.defaultPrevented).toBe(true)
        expect(tool.shape!.html).toBe("<b>Yo</b>")
    })

    it("paste with only plain text inserts escaped text", () => {
        const scene = new ShapeEditorScene()
        const tool = new HTMLTextTool()
        scene.shapeeditor.setTool(tool)
        typeAndSelectAll(scene, tool)

        tool.clipboard(scene.shapeeditor, clipboardEvent("paste", { "text/plain": "a<b" }))
        expect(tool.shape!.html).toBe("a&lt;b")
    })
})

describe("HTMLTextTool bold copy", () => {
    it("the bold of the copied markup stays bold", () => {
        const scene = new ShapeEditorScene()
        const tool = new HTMLTextTool()
        scene.shapeeditor.setTool(tool)
        scene.pointerDownAt({ x: 100, y: 100 })
        scene.pointerMoveTo({ x: 200, y: 150 })
        scene.pointerUp()
        tool.keydown(keydown(scene, "H"))
        tool.keydown(keydown(scene, "i"))
        tool.keydown(keydown(scene, "ArrowLeft", { shiftKey: true }))
        tool.keydown(keydown(scene, "ArrowLeft", { shiftKey: true }))
        tool.keydown(keydown(scene, "b", { ctrlKey: true }))

        scene.shapeeditor.inputCatcher.dispatchEvent(new KeyboardEvent("keydown", { key: "c", metaKey: true }))
        const bold = document.querySelector("body > div[style*='pointer-events'] b") as HTMLElement
        expect(bold.textContent).toBe("Hi")
        expect(bold.style.fontWeight).toBe("bold")
    })
})

