import { ShapeEditor } from "client/shapeeditor/ShapeEditor";
import { EditorPointerEvent } from "client/shapeeditor/EditorPointerEvent";
import { EditorKeyboardEvent } from "client/shapeeditor/EditorKeyboardEvent";
import { Tool } from "./Tool"

/**
 * Demultiplex events to different tools
 * 
 * some tools are rather complex and may have different modes of operation.
 * 
 * e.g. the PenTool has these modes
 * * create a new path
 * * add/remove anchors and split paths
 * * TBD: edit direction handles (either from the EditTool or temporarily
 *   while creating new paths)
 * 
 * to keep the code maintainable, each of those modes will be/is handled
 * by it's own object, to which the PenTool, which subclasses this class,
 * will forward it's events too
 */
export class DemultiplexerTool extends Tool {
    output?: Tool

    override activate(editor: ShapeEditor) { this.output?.activate(editor) }
    override deactivate(editor: ShapeEditor) { this.output?.deactivate(editor) }

    override pointerEvent(event: EditorPointerEvent) { this.output?.pointerEvent(event) }
    override pointerdown(event: EditorPointerEvent) { this.output?.pointerdown(event) }
    override pointermove(event: EditorPointerEvent) { this.output?.pointermove(event) }
    override pointerup(event: EditorPointerEvent) { this.output?.pointerup(event) }

    override keyEvent(event: EditorKeyboardEvent) { this.output?.keyEvent(event) }
    override keydown(event: EditorKeyboardEvent) { this.output?.keydown(event) }
    override keyup(event: EditorKeyboardEvent) { this.output?.keyup(event) }
    override clipboard(editor: ShapeEditor, event: ClipboardEvent) {
        this.output?.clipboard(editor, event)
    }
}
