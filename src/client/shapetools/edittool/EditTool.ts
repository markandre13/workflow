import { ShapeEditor } from "client/shapeeditor/ShapeEditor";
import { EditorPointerEvent } from "client/shapeeditor/EditorPointerEvent";
import { EditorKeyboardEvent } from "client/shapeeditor/EditorKeyboardEvent";
import { PathShape } from "client/shapes/PathShape"
import { Tool } from "../Tool"
import { BoxTool } from "../BoxTool"
import { EditToolEditor } from "./EditToolEditor"
import { EditToolState } from "./EditToolState"
import { PathEditor } from "./PathEditor"
import { Logger } from "toad.js/util/logger/Logger"
import { SysLogger } from "toad.js/util/logger/SysLogger"


let log: Logger

/**
 * Edit Tool (aka. Anchor Tool) allows to edit the anchors the shapes.
 * 
 * As each shape class has different requirements, 
 */
export class EditTool extends BoxTool {
    state: EditToolState
    editors: EditToolEditor[] = [];

    constructor() {
        log = Logger.get(EditTool)
        super()
        this.debug = false
        this.state = EditToolState.NONE
    }

    override activate(editor: ShapeEditor) {
        Tool.setHint(`edit tool: under construction, use pointer with <ctrl/> to smooth or with <alt/> to sharpen edges`)
        editor.svg.style.cursor = `url(${Tool.cursorPath}edit.svg) 1 1, crosshair`
        Tool.selection.signal.add(() => {
            this.updateSelection(editor)
        }, this)
        Tool.selection.signal.emit()
    }

    override deactivate(editor: ShapeEditor) {
        editor.svg.style.cursor = "default"
        this.removeEditors(editor)
        Tool.selection.signal.remove(this)
        this.removeDecoration(editor)
        this.removeOutlines(editor)
    }

    override pointerEvent(event: EditorPointerEvent): void {
        log.debug(`pointerEvent(${event.x}, ${event.y})`)
        // give one of the editors a chance to handle the event
        for (let i = 0; i < this.editors.length; ++i) {
            if (this.editors[i].pointerEvent(event)) {
                return
            }
        }

        log.debug(`  none of the editors wanted to handle the event, perform a normal selection`)

        // none of the editors wanted to handle the event, perform a normal selection
        switch (this.state) {
            case EditToolState.NONE:
                switch (event.type) {
                    case "down": {
                        let shape = event.editor.selectedLayer!.findShapeAt(event)
                        if (shape === undefined) {
                            log.debug(`  no shape found`)
                            if (!event.shiftKey) {
                                Tool.selection.clear()
                            }
                            // this.state = ArrangeToolState.DRAG_MARQUEE
                            return
                        }

                        if (Tool.selection.has(shape)) {
                            if (event.shiftKey) {
                                Tool.selection.remove(shape)
                            }
                            return
                        }
                        if (event.shiftKey) {
                            Tool.selection.add(shape)
                        } else {
                            Tool.selection.set(shape)
                        }
                    } break
                } break
        }
    }

    override keyEvent(event: EditorKeyboardEvent): void {
        for (let i = 0; i < this.editors.length; ++i) {
            if (this.editors[i].keyEvent(event)) {
                return
            }
        }
    }

    updateSelection(editor: ShapeEditor) {
        this.removeEditors(editor)
        this.addEditors(editor)
    }

    removeEditors(editor: ShapeEditor) {
        this.editors.forEach(editor => {
            editor.destructor()
        })
        this.editors.length = 0
    }

    /**
     * add editors matching the current selection
     * 
     * @param editor 
     */
    addEditors(editor: ShapeEditor) {
        Tool.selection.selection.forEach(shape => {
            // TODO: move into shape.Path, etc. once this works
            if (shape instanceof PathShape) {
                this.editors.push(new PathEditor(editor, this, shape))
            }
        })
    }
}
