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

// import { AccountPreferences } from "./AccountPreferences"

import { ORB } from "corba.js"
import { Server, AttributeType } from "shared/workflow"

import { RectangleShape } from "./shapes/RectangleShape"
import { CircleShape } from "./shapes/CircleShape"

import { ArrangeTool } from "./shapetools/ArrangeTool"
import { HTMLTextTool } from "./shapetools/HTMLTextTool"
import { PenTool } from "./shapetools/pentool/PenTool"
import { ShapeTool } from "./shapetools/ShapeTool"
import { TextTool } from "./shapetools/TextTool"
import { ToolModel } from "./shapetools/ToolModel"

import { BoardModel } from "./BoardModel"
import { BoardListener_impl } from "./BoardListener_impl"
import { LocalDrawingModel } from "./shapeeditor/LocalDrawingModel"

import { DrawingModel } from "client/shapeeditor/DrawingModel"

import { homeScreen } from "client/view/pages/homescreen"
import { ShapeAttributes } from "./app/ShapeAttributes"
import { ColorSwatchModel } from "client/view/widgets/colorswatch"
import * as xdb from "./utils/indexeddb"
import { Layer } from "./shapeeditor/Layer"
import { ExportDrawingDialog } from "./view/dialogs/ExportDrawingDialog"
import { ImportDrawingDialog } from "./view/dialogs/ImportDrawingDialog"
import { HtmlModel } from "toad.js/appkit/HtmlModel"
import { action } from "toad.js/appkit/Action"
import { TextModel } from "toad.js/appkit/TextModel"
import { DocumentSettingsDialog } from "./view/dialogs/DocumentSettingsDialog"
import { DocumentSettings } from "./app/DocumentSettings"
import { EditTool } from "./shapetools/edittool/EditTool"
import { Client_skel } from "shared/workflow_skel"
import { PathShape } from "./shapes/PathShape"

namespace dom {
    export function erase(n: Element): void {
        while (n.firstChild) n.removeChild(n.firstChild)
    }
    export function add(n0: Node, n1: Node): void { n0.appendChild(n1) }
    export function instantiateTemplate(name: string): DocumentFragment {
        return tmpl(name)
    }

    export function tmpl(name: string): DocumentFragment {
        let t = document.querySelector('template[id="' + name + '"]')
        if (!t) {
            throw new Error("failed to find template '" + name + "'")
        }
        let x = t as HTMLTemplateElement
        let z: DocumentFragment = x.content
        let y = document.importNode(z, true)
        return y
    }
}

export class Client_impl extends Client_skel {
    server: Server | undefined

    constructor(orb: ORB, server?: Server) {
        super(orb)
        if (server !== undefined) {
            this.server = server
            server.setClient(this)
            this.initializeSession()
        } else {
            this.offline()
        }
    }

    private initializeSession() {
        let session = ""
        if (document.cookie) {
            let cookies = document.cookie.split(";")
            for (let i = 0; i < cookies.length; ++i) {
                let str = cookies[i].trim()
                if (str.indexOf("session=") == 0) {
                    session = str.substring(8, str.length)
                    break
                }
            }
        }
        this.server!!.initializeWebSession(session)
    }

    async logonScreen(lifetime: number, disclaimer: string, inRemember: boolean, errorMessage: string) {
        console.log("Client_impl.logonScreen()")
        throw Error("not updated yet")

        // let template = new Template("logonScreen")

        // let logon = template.text("logon", "")
        // let password = template.text("password", "")
        // let remember = template.boolean("remember", inRemember)
        // template.html("disclaimer", disclaimer)
        // template.number("lifetime", lifetime, {})
        // template.text("message", errorMessage)

        // let logonAction = template.action("logon", () => {
        //     template.clear()
        //     this.server!!.logon(logon.value, password.value, remember.value)
        // })

        // let checkLogonCondition = function () {
        //     logonAction.enabled = logon.value.trim().length != 0 && password.value.trim().length != 0
        // }
        // checkLogonCondition()
        // logon.signal.add(checkLogonCondition)
        // password.signal.add(checkLogonCondition)

        // dom.erase(document.body)
        // dom.add(document.body, template.root)
    }

    async homeScreen(cookie: string, avatar: string, email: string, fullname: string) {
        console.log("homeScreen()")

        this.createMenuActions(fullname, email)
        this.createAvatarModel(avatar)
        // this.createToolModel() // for shapeeditor
        // this.createStrokeAndFillModel()
        const model = await this.createBoardModel()

        const homeScreen = this.getHomeScreen(model)

        if (cookie.length !== 0) {
            document.cookie = cookie
        }

        throw Error("not updated yet")
        // let homeScreen = dom.instantiateTemplate('homeScreen')
        // msg.board.socket = msg.socket

        // dom.erase(document.body)
        // homeScreen.appendTo(document.body)
        // dom.add(document.body, homeScreen)

        // this.createMenuActions("Maria Doe", "user@localhost")
        // this.createAvatarModel("img/avatars/whale.svg")
        // this.createToolModel() // for shapeeditor
        // this.createStrokeAndFillModel()

        document.body.append(homeScreen)
    }

    getHomeScreen(model: DrawingModel) {
        // MODEL
        const tool = this.createToolModel()
        const attributes = new ShapeAttributes()
        const colorSwatch = new ColorSwatchModel()

        const avatar = this.createAvatarModel("img/avatars/whale.svg") // FIXME: hack which only works only for offline

        // VIEW FIXME: move into separate file
        return homeScreen(model, tool, attributes, colorSwatch, avatar)
    }

    private async createBoardModel() {
        let project = await this.server!.getProject(1)
        let board = await project.getBoard(1)
        let boardmodel = await board.getModel() as BoardModel // FIXME: getModel should also set the listener so that we won't skip a beat
        boardmodel.board = board
        let boardListener = new BoardListener_impl(this._orb, boardmodel)
        board.addListener(boardListener)
        // bindModel("board", boardmodel)
        return boardmodel
    }

    private async offline() {
        // console.log("offline()")

        let model = new LocalDrawingModel()
        let layer = new Layer()

        if (true) {

            try {
                const db = await xdb.openDatabase("workflow2", 1, (event: IDBVersionChangeEvent) => {
                    const db = (event.target as IDBOpenDBRequest).result
                    if (event.oldVersion < 1) {
                        console.log(`IndexedDB: update to version 1`)
                        db.createObjectStore("document", { keyPath: "name" })
                    } else {
                        console.log(`IndexedDB: no update required. on version 1`)
                    }
                })
                const page = await xdb.get(db, "document", "Untitled.wf") as { name: string, content: ArrayBuffer }

                if (page === undefined) {
                    console.log("CREATE INITIAL PAGE")
                    await xdb.add(db, "document", { name: "Untitled.wf", content: new ArrayBuffer(0) })
                } else {
                    console.log("FOUND PREVIOUS PAGE")
                    // console.log(page)
                    if (page.content.byteLength > 0) {
                        try {
                            const layer2 = this._orb.deserialize(page.content) as Layer
                            layer.data = layer2.data
                        }
                        catch (error) {
                            console.log(`Failed to deserialize 'Untitled.wf': ${error}`)
                        }
                    }
                }
                model.signal.add(() => {
                    console.log("SAVE")
                    xdb.put(db, "document", { name: "Untitled.wf", content: this._orb.serialize(layer) })
                })
            }
            catch (error) {
                console.log(`Failed to access workflow's IndexedDB: ${error}`)
                console.log(error)
                console.log(`Deleting IndexedDB`)
                await xdb.deleteDatabase("workflow")
                await xdb.deleteDatabase("workflow2")
            }
        } else {
            function test1() {
                const graph = `

                200

                300     p1             p3
                        |              |
                400      |              |
                        |              |
                500     p0             p4           
                        
                    0   100  200  300  400  500  600  700  800
                `
                const p0 = { x: 100, y: 500 }
                const p1 = { x: 100, y: 300 }
                const p2 = { x: 400, y: 300 }
                const p3 = { x: 400, y: 500 }
                const path0 = new PathShape()
                path0.appendEdgeAngle(p0, p1)
                path0.appendAngleEdge(p2, p3)

                path0.setAttributeValue(AttributeType.STROKE_RGBA, { r: 0, g: 0, b: 0, a: 255 })
                path0.setAttributeValue(AttributeType.STROKE_WIDTH, 1)

                const path1 = new PathShape()
                path1.appendEdgeAngle(p0, p1)
                path1.appendAngleEdge(p2, p3)

                path1.setAttributeValue(AttributeType.STROKE_RGBA, { r: 255, g: 128, b: 0, a: 255 })
                path1.setAttributeValue(AttributeType.STROKE_WIDTH, 1)

                const pt = { x: 200.5, y: 355.5 }

                path1.insertAnchorNear(pt)

                console.log(path0.toInternalString())
                console.log(path1.toInternalString())

                const r = new RectangleShape({ id: 2, origin: pt, size: { width: 3, height: 3 } })
                r.setAttributeValue(AttributeType.STROKE_WIDTH, 1)
                r.setAttributeValue(AttributeType.STROKE_RGBA, { r: 255, g: 128, b: 0, a: 255 })
                r.setAttributeValue(AttributeType.FILL_RGBA, { r: 255, g: 128, b: 0, a: 255 })

                // M 100 500 C 100 300 400 300 400 500
                // console.log(path.toPathString())

                model.add(layer, path0)
                model.add(layer, path1)
                model.add(layer, r)
            }

            function test2() {
                const graph = `

                200

                300     p2             p3
                        |              |
                400     |              |
                        |              |
                500     p1             p4
                
                600

                700     p0
                        
                    0   100  200  300  400  500  600  700  800
                `
                const p0 = { x: 100, y: 700 }
                const p1 = { x: 100, y: 500 }
                const p2 = { x: 100, y: 300 }
                const p3 = { x: 400, y: 300 }
                const p4 = { x: 400, y: 500 }
                const path0 = new PathShape()
                path0.appendEdge(p0)
                path0.appendEdgeAngle(p1, p2)
                path0.appendAngleEdge(p3, p4)

                path0.setAttributeValue(AttributeType.STROKE_RGBA, { r: 0, g: 0, b: 0, a: 255 })
                path0.setAttributeValue(AttributeType.STROKE_WIDTH, 1)

                const path1 = new PathShape()
                path1.appendEdge(p0)
                path1.appendEdgeAngle(p1, p2)
                path1.appendAngleEdge(p3, p4)

                path1.setAttributeValue(AttributeType.STROKE_RGBA, { r: 255, g: 128, b: 0, a: 255 })
                path1.setAttributeValue(AttributeType.STROKE_WIDTH, 1)

                const pt = { x: 200.5, y: 355.5 }

                path1.insertAnchorNear(pt)

                console.log(path0.toInternalString())
                console.log(path1.toInternalString())

                const r = new RectangleShape({ id: 2, origin: pt, size: { width: 3, height: 3 } })
                r.setAttributeValue(AttributeType.STROKE_WIDTH, 1)
                r.setAttributeValue(AttributeType.STROKE_RGBA, { r: 255, g: 128, b: 0, a: 255 })
                r.setAttributeValue(AttributeType.FILL_RGBA, { r: 255, g: 128, b: 0, a: 255 })

                // M 100 500 C 100 300 400 300 400 500
                // console.log(path.toPathString())

                model.add(layer, path0)
                model.add(layer, path1)
                model.add(layer, r)
            }

            test2()
        }

        model.layers.push(layer)

        // FIXME: move into shape editor?
        action("file|export", () => {
            new ExportDrawingDialog("Untitled.wf", layer, this._orb)
        })
        action("file|import", () => {
            new ImportDrawingDialog(model, this._orb)
        })
        action("file|delete", async () => {
            model.delete(model.layers[0], [...model.layers[0].data])
            await xdb.deleteDatabase("workflow")
            await xdb.deleteDatabase("workflow2")
        })

        action("file|document-settings", () => {
            new DocumentSettingsDialog(model.documentSettings)
        })

        const homeScreen = this.getHomeScreen(model)

        // this.createMenuActions("Maria Doe", "user@localhost")
        // this.createAvatarModel("img/avatars/whale.svg")
        // this.createToolModel() // for shapeeditor
        // this.createStrokeAndFillModel()

        dom.erase(document.body)
        document.body.append(homeScreen)
    }

    private createMenuActions(fullname: string, email: string) {
        action("account|preferences", () => {
            // let user = {
            //     fullname: new TextModel(fullname),
            //     email: new TextModel(email)
            // }
            // new AccountPreferences(user)
        })
        action("account|logout", () => {
        })
    }

    private createToolModel(): ToolModel {
        const arrangeTool = new ArrangeTool()
        let toolmodel = new ToolModel(arrangeTool, [
            [arrangeTool, "arrange"],
            [new EditTool(), "edit"],
            [new PenTool(), "pen"],
            [new ShapeTool(RectangleShape), "rectangle"],
            [new ShapeTool(CircleShape), "circle"],
            [new TextTool(), "text"],
            [new HTMLTextTool(), "html"]
        ])
        // bindModel("tool", toolmodel) // for tool buttons
        // bindModel("board", toolmodel)
        return toolmodel
    }

    private createAvatarModel(avatar: string): HtmlModel {
        let model = new HtmlModel(`
            <svg height="32" width="32">
                <defs>
                    <clipPath id="mask">
                        <rect x="0" y="0" width="32" height="32" rx="4" ry="4" />
                    </clipPath>
                </defs>
                <rect x="0" y="0" width="32" height="32" rx="4" ry="4" stroke="none" fill="#08f" />
                <image clip-path="url(#mask)" xlink:href="${avatar}" x="2" y="2" width="28px" height="28px" />
            </svg>`)
        // bindModel("avatar", model)
        return model
    }
}

