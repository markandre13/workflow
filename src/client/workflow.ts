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

import { ORB } from "corba.js"
import { WsProtocol } from "corba.js/net/browser"

import { Rectangle } from "shared/geometry/Rectangle"
import { Size } from "shared/geometry/Size"
import { Point } from "shared/geometry/Point"
import { Matrix } from "shared/geometry/Matrix"

import { Shape } from "./shapes/Shape";
import { BoxShape } from "./shapes/BoxShape";
import { RectangleShape } from "./shapes/RectangleShape";
import { CircleShape } from "./shapes/CircleShape";
import { TextShape } from "./shapes/TextShape";
import { HTMLShape } from "./shapes/HTMLShape";
import { GroupShape } from "./shapes/GroupShape";
import { TransformShape } from "./shapes/TransformShape";
import { PathShape } from "./shapes/PathShape.js"

import { Layer } from "./shapeeditor/Layer.js"
import { AttributeType } from "shared/workflow"
import { parseColor } from "client/utils/color"
import { BoardModel } from "./BoardModel"
import { Client_impl } from "./Client_impl"

import { loadFont } from "toad.js/util/loadFont"
import { loadStyle } from "toad.js/util/loadStyle"

import { ShapeEditor } from "client/shapeeditor/ShapeEditor";
import { Board_stub, Project_stub, Server_stub, WorkflowServer_stub } from "shared/workflow_stub"


export async function main(url: string | undefined = undefined) {
    console.log("WORKFLOW: MAIN")

    loadFont()
    loadStyle()

    const orb = new ORB()
    orb.debug = 1
    orb.addProtocol(new WsProtocol())
    initializeORB(orb)
    initializeCORBAValueTypes()

    // if this fails, fall back to serverless
    // try {
    //     const workflowserver = stub.WorkflowServer_stub.narrow(
    //         await orb.stringToObject(`corbaname::${window.location.hostname}:8809#WorkflowServer`)
    //     )
    //     // FIXME: corba.js can't do that yet, but the idea is that the connection re-establishes on it's own
    //     orb.onclose = () => {
    //         document.body.innerHTML = "lost connection to workflow server '"+url+"'. please reload."
    //     }
    //     const sessionServerSide = await workflowserver.getServer()
    //     const sessionClientSide = new Client_impl(orb, sessionServerSide)
    // }
    // catch(e) {
    // console.log(`Failed to connect to WorkFlow server, falling back to serverless.`)
    new Client_impl(orb)
    // }

    // await testCase()
}

function screenSync() {
    return new Promise((resolve) => {
        requestAnimationFrame(() => {
            resolve("success")
        })
    })
}

async function testCase() {

    const editor = document.querySelector("tx-shapeeditor") as ShapeEditor
    const model = editor.model!

    // begin test case
    await screenSync()
    const r = new RectangleShape({ id: 1, origin: { x: -50.5, y: 70.5 }, size: { width: 80, height: 20 } })
    console.log(`A editor.scrollLeft = ${editor.scrollLeft}, viewbox.x=${editor.svg.viewBox.baseVal.x}`)
    // expect: editor.scrollLeft = 0, editor.svg.viewBox.baseVal.x = 0

    // add rectangle left outside the window
    r.setAttributeValue(AttributeType.STROKE_RGBA, parseColor("#000")!)
    r.clearAttribute(AttributeType.STROKE_WIDTH)
    r.setAttributeValue(AttributeType.FILL_RGBA, parseColor("#f80")!)
    model.add(editor.selectedLayer!, r)
    await screenSync()
    console.log(`B editor.scrollLeft = ${editor.scrollLeft}, viewbox.x=${editor.svg.viewBox.baseVal.x}`)
    // expect: editor.scrollLeft = 51, editor.svg.viewBox.baseVal.x = -51

    // scroll left
    editor.scrollLeft = 0
    await screenSync()
    console.log(`C editor.scrollLeft = ${editor.scrollLeft}, viewbox.x=${editor.svg.viewBox.baseVal.x}`)
    // expect: editor.scrollLeft = 0, editor.svg.viewBox.baseVal.x = -51

    // delete rectangle
    model.delete(editor.selectedLayer!, [r])
    await screenSync()
    console.log(`D editor.scrollLeft = ${editor.scrollLeft}, viewbox.x=${editor.svg.viewBox.baseVal.x}`)

    // FIXME: editor has scrolled back (editor.scrollLeft = 0, editor.svg.viewBox.baseVal.x = 0)
    // expect: editor.scrollLeft = 0, editor.svg.viewBox.baseVal.x = -51
    // got   : editor.scrollLeft = 0, editor.svg.viewBox.baseVal.x = 0

    // end test case
}

export function initializeORB(orb: ORB) {
    orb.registerStubClass(WorkflowServer_stub)
    orb.registerStubClass(Server_stub)
    orb.registerStubClass(Project_stub)
    orb.registerStubClass(Board_stub)
}

export function initializeCORBAValueTypes() {
    ORB.registerValueType("Point", Point)
    ORB.registerValueType("Size", Size)
    ORB.registerValueType("Rectangle", Rectangle)
    ORB.registerValueType("Matrix", Matrix)

    ORB.registerValueType("Shape", Shape)
    ORB.registerValueType("shape.BoxShape", BoxShape)
    ORB.registerValueType("shape.Rectangle", RectangleShape)
    ORB.registerValueType("shape.Circle", CircleShape)
    ORB.registerValueType("shape.Text", TextShape)
    ORB.registerValueType("shape.HTMLShape", HTMLShape)
    ORB.registerValueType("shape.Path", PathShape)
    ORB.registerValueType("shape.Group", GroupShape)
    ORB.registerValueType("shape.Transform", TransformShape)

    // ORB.registerValueType("ShapeModel", ShapeModel)
    ORB.registerValueType("Layer", Layer)
    ORB.registerValueType("BoardModel", BoardModel)
}

