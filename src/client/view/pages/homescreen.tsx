/*
 *  workflow - A collaborative real-time white- and kanban board
 *  Copyright (C) 2018-2021 Mark-André Hopf <mhopf@mark13.org>
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU Affero General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU Affero General Public License for more details.
 *
 *  You should have received a copy of the GNU Affero General Public License
 *  along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { StrokeAndFill } from "client/view/widgets/StrokeAndFillWidget"
import { ShapeAttributes } from "client/app/ShapeAttributes"
import { parseColor } from "client/utils/color"
import { ColorSwatchModel } from "client/view/widgets/colorswatch"
import { ColorSwatch } from "client/view/widgets/colorswatch"
import { ShapeEditor } from "client/shapeeditor"

import { ToolModel } from "client/shapetools/ToolModel"
import { DrawingModel } from "client/shapeeditor"
import { HtmlModel } from "toad.js/appkit/HtmlModel"
import { Fragment, makeRef } from "toad.jsx"
import { Select } from "toad.js/viewkit/Select"
import { ToolButton } from "toad.js/viewkit/ToolButton"
import { Menu } from "toad.js/viewkit/Menu"
import { Action } from "toad.js/appkit/Action"
import { Ruler } from "client/shapeeditor/Ruler"
import { OptionModel } from "toad.js/appkit/OptionModel"
import { TextField } from "toad.js/viewkit/TextField"

// TODO: make this part of OptionModel & add key=... as an alternative to ToolButton?
function k2v(model: ToolModel, aKey: string) {
    let valueOut
    model.forEach((value, key, index) => {
        if (key == aKey) {
            valueOut = value
        }
    })
    if (valueOut === undefined) {
        let txt = ""
        model.forEach((value, label, index) => {
            txt += `${label}, `
        })
        if (txt.length === 0) {
            txt = "no values"
        } else {
            txt = txt.substring(0, txt.length - 2)
        }
        console.log(`did not find key '${aKey}' in model (${txt})`)
        valueOut = undefined as any
    }
    return valueOut
}

function zoomModel() {
    const factors = [1 / 32, 1 / 24, 1 / 20, 1 / 16, 1 / 12, 1 / 8, 1 / 6, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 1, 2, 3, 4, 6, 8, 16, 32, 64]
    return new OptionModel(1, factors.map((factor) =>
        [factor, `${Math.round(factor * 10000) / 100}%`],
        { label: "Zoom" })
    )
}

function fontFamilyModel() {
    const fallback = ["Arial", "Courier New", "Georgia", "Helvetica", "Times New Roman", "Verdana"]
    const model = new OptionModel("Arial", fallback.map((family): [string, string] => [family, family]), { label: "Font Family" })
    const queryLocalFonts = (window as any).queryLocalFonts
    if (queryLocalFonts) {
        queryLocalFonts.call(window).then((fonts: Array<{ family: string }>) => {
            const families = [...new Set(fonts.map((font) => font.family))].sort()
            model.setMapping(families.map((family): [string, string] => [family, family]))
        }).catch(() => { })
    }
    return model
}

export function homeScreen(
    drawing: DrawingModel,
    tool: ToolModel,
    attributes: ShapeAttributes,
    colorSwatch: ColorSwatchModel,
    avatar: HtmlModel
): Fragment {
    const { strokeStart, strokeEnd, strokeWidth } = attributes
    // FIXME: let ColorSwatch take a closure
    // FIXME: make it possible to use Action directly
    const setcolor = new Action((data?: any) => {
        strokeAndFill.current.setColor(parseColor(data))
    })
    let strokeAndFill = makeRef<StrokeAndFill>(), editor = makeRef<ShapeEditor>(), vruler = makeRef<Ruler>(), hruler = makeRef<Ruler>()
    const zoom = zoomModel()
    const fontFamily = fontFamilyModel()
    let dom = (
        <>
            <Menu
                style={{ position: "absolute", left: "0px", right: "0", top: "0" }}
                config={[
                    {
                        name: "file",
                        label: "File",
                        sub: [
                            {
                                name: "new",
                                label: "New",
                                sub: [
                                    { name: "board", label: "Board" },
                                    { name: "card", label: "Card" },
                                    { name: "document", label: "Document" },
                                ],
                            },
                            { name: "import", label: "Import" },
                            { name: "export", label: "Export" },
                            { name: "delete", label: "Delete" },
                            { name: "document-settings", label: "Document Settings" },
                            { name: "permissions", label: "Permissions" },
                        ],
                    },
                    {
                        name: "edit",
                        label: "Edit",
                        sub: [
                            { name: "undo", label: "Undo", shortcut: "cmd+z" },
                            { name: "redo", label: "Redo", shortcut: "cmd+shift+z" },
                            { separator: true },
                            { name: "cut", label: "Cut", shortcut: "cmd+x" },
                            { name: "copy", label: "Copy", shortcut: "cmd+c" },
                            { name: "paste", label: "Paste", shortcut: "cmd+v" },
                            { name: "delete", label: "Delete", shortcut: "del" },
                            { separator: true },
                            { name: "select-all", label: "Select All", shortcut: "cmd+a" },
                            { name: "deselect-all", label: "Deselect All", shortcut: "cmd+shift+a" },
                            
                        ],
                    },
                    {
                        name: "object",
                        label: "Object",
                        sub: [
                            {
                                name: "transform",
                                label: "Transform",
                                sub: [
                                    { name: "again", label: "Transform Again", shortcut: "Ctrl+D" },
                                    { name: "move", label: "Move", shortcut: "Ctrl+Shift+M" },
                                    { name: "rotate", label: "Rotate" },
                                    { name: "mirror", label: "Mirror" },
                                    { name: "scale", label: "Scale" },
                                    { name: "shear", label: "Shear" },
                                ],
                            },
                            {
                                name: "arrange",
                                label: "Arrange",
                                sub: [
                                    { name: "front", label: "Bring To Front", shortcut: "Ctrl+Shift+]" },
                                    { name: "back", label: "Bring To Back", shortcut: "Ctrl+Shift+[" },
                                    { name: "forward", label: "Bring Forward", shortcut: "Ctrl+]" },
                                    { name: "backward", label: "Bring Backward", shortcut: "Ctrl+[" },
                                ],
                            },
                            { name: "group", label: "Group" },
                            { name: "ungroup", label: "Ungroup" },
                        ],
                    },
                    {
                        name: "type",
                        label: "Type",
                        sub: [
                            {
                                name: "font",
                                label: "Font",
                                sub: [
                                    { name: "family", label: "Family" },
                                    { name: "bold", label: "Bold", shortcut: "Ctrl+B" },
                                    { name: "italics", label: "Italics", shortcut: "Ctrl+I" },
                                    { name: "underline", label: "Underline", shortcut: "Ctrl+U" },
                                    { name: "stroke", label: "Stroke" },
                                    { name: "bigger", label: "Bigger", shortcut: "Ctrl++" },
                                    { name: "smaller", label: "Smaller", shortcut: "Ctrl+-" },
                                ],
                            },
                            {
                                name: "text",
                                label: "Text",
                                sub: [
                                    { name: "left", label: "Left" },
                                    { name: "center", label: "Center" },
                                    { name: "right", label: "Right" },
                                ],
                            },
                        ],
                    },
                    { spacer: true },
                    { name: "help", label: "Help" },
                    { name: "settings", label: "Settings" },
                    // {
                    //     name: "account",
                    //     label: "Account",
                    //     model: avatar,
                    //     sub: [
                    //         { name: "preferences", label: "Preferences" },
                    //         { name: "logout", label: "Logout" },
                    //     ],
                    // },
                ]}
            />

            /* Control Panel */
            <div style={{ position: "absolute", left: "0px", right: "0", top: "26px", lineHeight: "32px" }}>
                &nbsp;
                Zoom:
                &nbsp;
                <Select model={zoom} style={{ width: "88px" }} />
                &nbsp;
                Font:
                &nbsp;
                <Select model={fontFamily} style={{ width: "160px" }} />
                &nbsp;
                Stroke Width:
                <TextField model={strokeWidth} style={{ width: "48px" }} />
                {/* <Slider orientation="horizontal" style={{width: "100px"}} model={strokeWidth}/> */}
                &nbsp;
                Arrow:
                &nbsp;
                <Select model={strokeStart} style={{ width: "60px" }} />
                <Select model={strokeEnd} style={{ width: "60px" }} />
            </div>

            /* Toolbar */
            <img src="img/logo.svg" width="44" height="30" style={{ position: "absolute", left: "3px", top: "58px" }} />
            <div style={{
                position: "absolute", left: "1px", top: "83px", width: "48px", bottom: "24px",
                background: "var(--tx-gray-400)"
            }}>
                <ToolButton model={tool} value={k2v(tool, "arrange")} title="Arrange (V)">
                    <img src="img/tool/select.svg" />
                </ToolButton>
                <ToolButton model={tool} value={k2v(tool, "edit")} title="Edit (A)">
                    <img src="img/tool/direct.svg" />
                </ToolButton>
                <ToolButton model={tool} value={k2v(tool, "pen")} title="Technical Pen (P)">
                    <img src="img/tool/pen.svg" />
                </ToolButton>
                <ToolButton model={tool} value={k2v(tool, "nib")} title="Nib Pen (N)">
                    <img src="img/tool/nib.svg" />
                </ToolButton>
                <ToolButton model={tool} value={k2v(tool, "rectangle")} title="Rectangle (M)">
                    <img src="img/tool/rectangle.svg" />
                </ToolButton>
                <ToolButton model={tool} value={k2v(tool, "circle")} title="Ellipse (L)">
                    <img src="img/tool/circle.svg" />
                </ToolButton>
                <ToolButton model={tool} value={k2v(tool, "text")} title="Type (T)">
                    <img src="img/tool/text.svg" />
                </ToolButton>
                <ToolButton model={tool} value={k2v(tool, "zoom")} title="Zoom (Z)">
                    <img src="img/tool/zoom.svg" />
                </ToolButton>
                <StrokeAndFill ref={strokeAndFill} attributes={attributes} />
                <ColorSwatch model={colorSwatch} action={setcolor} />
            </div>

            <Ruler ref={hruler} style={{ position: "absolute", left: "69px", right: "0px", top: "58px", height: "20px" }} />
            <Ruler ref={vruler} orientation="vertical" style={{ position: "absolute", left: "49px", width: "20px", top: "78px", bottom: "24px" }} />
            <ShapeEditor
                ref={editor}
                model={drawing}
                tool={tool}
                attributes={attributes}
                style={{ position: "absolute", left: "69px", right: "0px", top: "78px", bottom: "24px" }}
            />

            <div id="hint" style={{ position: "absolute", left: "0", right: "0", height: "24px", bottom: "0" }}></div>
            {/* <div style={{ position: "absolute", left: "48px", right: "0", top: "0" }}> */}

        </>
    ) as Fragment

    hruler.current.documentSettings = drawing.documentSettings
    vruler.current.documentSettings = drawing.documentSettings
    hruler.current.attach(editor.current)
    vruler.current.attach(editor.current)
    zoom.signal.add(() => {
        editor.current.zoomTo(zoom.value)
    })
    return dom
}
