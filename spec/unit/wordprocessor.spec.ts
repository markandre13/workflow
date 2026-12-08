import { describe, it, expect } from "vitest"

import {
    CURSOR, SELECTION_BGN, SELECTION_END, PreparedDocument, WordProcessor, deleteSelection, expandselection,
    htmlToMarkup, isadd, plainToMarkup, prepareHTMLText, selectedHTML, selectedPlainText, tagtoggle,
    textDelete, textInsert, updateMarker, xmldec, xmlinc
} from "client/wordprocessor/wordprocessor"

describe("WordProcessor xmlinc", () => {
    it("moves forward over characters, entities, tags", () => {
        expect(xmlinc("Move forward folks.", 5)).toBe(6)

        // entity
        expect(xmlinc("Move &times; folks.", 4)).toBe(5)
        expect(xmlinc("Move &times; folks.", 5)).toBe(12)

        // self-closing tag
        expect(xmlinc("Move <br/> folks.", 4)).toBe(5)
        expect(xmlinc("Move <br/> folks.", 5)).toBe(10)

        // opening tag
        expect(xmlinc("Move <i>forward</i> folks.", 4)).toBe(5)
        expect(xmlinc("Move <i>forward</i> folks.", 5)).toBe(9)

        // closing tag
        expect(xmlinc("Move <i>forward</i> folks.", 14)).toBe(15)
        expect(xmlinc("Move <i>forward</i> folks.", 15)).toBe(20)

        // nested opening tags
        expect(xmlinc("Move <i><u>forward</u></i> folks.", 5)).toBe(12)
        expect(xmlinc("Move <i><u><b>forward</b></u></i> folks.", 5)).toBe(15)

        // combinations
        expect(xmlinc("Move <br/><i>forward</i> folks.", 5)).toBe(10)
        expect(xmlinc("Move <i><br/></i> folks.", 5)).toBe(13)
        expect(xmlinc("Move &times;<i>to</i> it.", 5)).toBe(12)
    })
})

describe("WordProcessor xmldec", () => {
    it("moves backward over characters, entities, tags", () => {
        expect(xmldec("Move forward folks.", 6)).toBe(5)

        // entity
        expect(xmldec("Move &times; folks.", 13)).toBe(12)
        expect(xmldec("Move &times; folks.", 12)).toBe(5)

        // self-closing tag
        expect(xmldec("Move <br/> folks.", 11)).toBe(10)
        expect(xmldec("Move <br/> folks.", 10)).toBe(5)

        // opening tag
        expect(xmldec("Move <i>forward</i> folks.", 10)).toBe(9)
        expect(xmldec("Move <i>forward</i> folks.", 9)).toBe(5)

        // closing tag
        expect(xmldec("Move <i>forward</i> folks.", 21)).toBe(20)
        expect(xmldec("Move <i>forward</i> folks.", 20)).toBe(15)

        // nested opening tags
        expect(xmldec("Move <i><u>forward</u></i> folks.", 12)).toBe(5)
        expect(xmldec("Move <i><u><b>forward</b></u></i> folks.", 15)).toBe(5)

        // combinations
        expect(xmldec("Move <br/><i>forward</i> folks.", 10)).toBe(5)
        expect(xmldec("Move <i><br/></i> folks.", 13)).toBe(5)
        expect(xmldec("Move &times;<i>to</i> it.", 12)).toBe(5)

        // semicolon not belonging to entity
        expect(xmldec("a &amp; b;", 10)).toBe(9)
        expect(xmldec("what;", 5)).toBe(4)
        expect(xmldec("<br/> when;", 11)).toBe(10)
    })
})

describe("WordProcessor isadd", () => {
    it("tells whether the selection is not yet covered by the tag", () => {
        expect(isadd("<b>abc</b>defg", "b", 0, 4)).toBe(false)
        expect(isadd("a<b>bcd</b>efg", "b", 0, 5)).toBe(true)
        expect(isadd("<b>abc</b>defg", "b", 0, 6)).toBe(false)
        expect(isadd("<b>abc</b>defg", "b", 0, 9)).toBe(false)
        expect(isadd("<b>abc</b>defg", "b", 0, 10)).toBe(false)
        expect(isadd("<b>abc</b>defg", "b", 0, 11)).toBe(true)
        expect(isadd("abcdefg", "b", 4, 6)).toBe(true)
        expect(isadd("abcdefg", "b", 5, 6)).toBe(true)
        expect(isadd("ab<b>cde</b>fg", "b", 2, 7)).toBe(false)
        expect(isadd("ab<b>cde</b>fg", "b", 2, 9)).toBe(false)
        expect(isadd("ab<b>cde</b>fg", "b", 2, 10)).toBe(false)
        expect(isadd("ab<b>cde</b>fg", "b", 2, 12)).toBe(false)
        expect(isadd("ab<b>cde</b>fg", "b", 2, 13)).toBe(true)
        expect(isadd("ab<b>cde</b>fg", "b", 2, 14)).toBe(true)
        expect(isadd("ab&times;cd", "b", 2, 9)).toBe(true)
    })
})

describe("WordProcessor tagtoggle", () => {
    interface TagToggleTest {
        in: string
        bgn: number
        end: number
        out: string
        markerIn?: string
        markerOut?: string
    }

    const tests: TagToggleTest[] = [
        // tail remove
        { in: "<b><i>TFigure<br/></i>asd</b>", bgn: 23, end: 25, out: "<b><i>TFigure<br/></i>a</b>sd" },
        { in: "<b><i>TFigure<br/></i>asd</b>", bgn: 22, end: 25, out: "<b><i>TFigure<br/></i></b>asd" },

        // head remove
        { in: "<b>asd<i>TFigure<br/></i></b>", bgn: 0, end: 5, out: "as<b>d<i>TFigure<br/></i></b>" },
        { in: "<b>asd<i>TFigure<br/></i></b>", bgn: 0, end: 6, out: "asd<b><i>TFigure<br/></i></b>" },

        // touch at head
        { in: "Hello <b>this totally</b> really awesome.", bgn: 0, end: 5, out: "<b>Hello</b> <b>this totally</b> really awesome." },
        { in: "Hello <b>this totally</b> really awesome.", bgn: 0, end: 6, out: "<b>Hello this totally</b> really awesome." },
        { in: "Hello <b>this totally</b> really awesome.", bgn: 0, end: 9, out: "<b>Hello this totally</b> really awesome." },
        { in: "Hello <b>this totally</b> really awesome.", bgn: 0, end: 10, out: "<b>Hello this totally</b> really awesome." },

        // touch at tail
        { in: "Hello <b>this totally</b> really awesome.", bgn: 19, end: 20, out: "Hello <b>this total</b>l<b>y</b> really awesome." },
        { in: "Hello <b>this totally</b> really awesome.", bgn: 19, end: 25, out: "Hello <b>this total</b>ly really awesome." },
        { in: "Hello <b>this totally</b> really awesome.", bgn: 20, end: 25, out: "Hello <b>this totall</b>y really awesome." },
        { in: "Hello <b>this totally</b> really awesome.", bgn: 21, end: 26, out: "Hello <b>this totally </b>really awesome." },

        // ...
        { in: "Hello <b>this totally</b> really awesome.", bgn: 14, end: 32, out: "Hello <b>this totally really</b> awesome." },
        { in: "Hello <b>this totally really</b> awesome.", bgn: 14, end: 21, out: "Hello <b>this </b>totally<b> really</b> awesome." },

        // enter tag
        { in: "Hello <i>this totally really</i> awesome.", bgn: 0, end: 13, out: "<b>Hello </b><i><b>this</b> totally really</i> awesome." },
        { in: "Hello <i>this <u>is totally</u> really</i> awesome.", bgn: 0, end: 19, out: "<b>Hello </b><i><b>this </b><u><b>is</b> totally</u> really</i> awesome." },
        { in: "Hello <i>this <u>is</u> totally really</i> awesome.", bgn: 0, end: 31, out: "<b>Hello </b><i><b>this <u>is</u> totally</b> really</i> awesome." },
        { in: "<b>Hello <i>this is <u>not totally</u> really</i> awesome.</b>", bgn: 17, end: 27, out: "<b>Hello </b><i><b>this </b>is <u>not <b>totally</b></u><b> really</b></i><b> awesome.</b>" },
        { in: "<b>Hello </b><i><b>this </b>is <u>not <b>totally</b></u><b> really</b></i><b> awesome.</b>", bgn: 0, end: 90, out: "<b>Hello <i>this is <u>not totally</u> really</i> awesome.</b>" },
        { in: "<b>Hello </b><i><b>this </b>is <u>not <b>totally</b></u><b> really</b></i><b> awesome.</b>", bgn: 20, end: 44, out: "<b>Hello <i>this is <u>not totally</u> really</i> awesome.</b>" },

        // leave tag
        { in: "Hello <i>this is totally really</i> awesome.", bgn: 25, end: 43, out: "Hello <i>this is totally <b>really</b></i><b> awesome</b>." },
        { in: "Hello <i>this <u>is totally</u> really</i> awesome.", bgn: 20, end: 50, out: "Hello <i>this <u>is <b>totally</b></u><b> really</b></i><b> awesome</b>." },
        { in: "Hello <i>this is <u>totally</u> really</i> awesome.", bgn: 14, end: 50, out: "Hello <i>this <b>is <u>totally</u> really</b></i><b> awesome</b>." },
        { in: "<b>Hello <i>this <u>is not</u> totally really</i> awesome.</b>", bgn: 23, end: 38, out: "<b>Hello </b><i><b>this </b><u><b>is </b>not</u> totally<b> really</b></i><b> awesome.</b>" },

        // add tag
        { in: "This is a bold move.", bgn: 10, end: 14, out: "This is a <b>bold</b> move.", markerIn: "abcdefghijklmnopqrst", markerOut: "abcdefghijk   lmno    pqrst" },
        { in: "This <i>is</i> a bold move.", bgn: 17, end: 21, out: "This <i>is</i> a <b>bold</b> move.", markerIn: "abcdef   gh    ijklmnopqrst", markerOut: "abcdef   gh    ijk   lmno    pqrst" },
        { in: "This is<br/>a bold move.", bgn: 14, end: 18, out: "This is<br/>a <b>bold</b> move.", markerIn: "abcdefgh    ijklmnopqrst", markerOut: "abcdefgh    ijk   lmno    pqrst" },

        // drop tag
        { in: "This was a <b>bold</b> move.", bgn: 11, end: 18, out: "This was a bold move." },
        { in: "This <i>was</i> a <b>bold</b> move.", bgn: 18, end: 25, out: "This <i>was</i> a bold move." },
        { in: "hello<b>.....you</b> there.", bgn: 13, end: 16, out: "hello<b>.....</b>you there." },
        { in: "hello<b><br/>you</b> there.", bgn: 13, end: 16, out: "hello<b><br/></b>you there." },

        // with entities
        { in: "hello &times; you there.", bgn: 14, end: 17, out: "hello &times; <b>you</b> there." },
        { in: "hello &times; you there.", bgn: 6, end: 13, out: "hello <b>&times;</b> you there." },
        { in: "abc<br/><i>edf</i>", bgn: 0, end: 8, out: "<b>abc<br/></b><i>edf</i>" },
        { in: "abc<br/>&lt;<i>edf</i>", bgn: 0, end: 8, out: "<b>abc<br/></b>&lt;<i>edf</i>" },
        { in: "abc<br/>&lt;<i>edf</i>", bgn: 0, end: 12, out: "<b>abc<br/>&lt;</b><i>edf</i>" },
    ]

    for (const [index, t] of tests.entries()) {
        it(`case ${index}: ${t.in} [${t.bgn}, ${t.end}]`, () => {
            const xpos = [0, 0, 0]
            xpos[SELECTION_BGN] = t.bgn
            xpos[SELECTION_END] = t.end

            // markers are given as characters at positions, the position is stored in xpos
            const markers = new Map<number, string>()
            const markerIn = t.markerIn ?? ""
            for (let i = 0; i < markerIn.length; ++i) {
                if (markerIn[i] !== " ") {
                    markers.set(xpos.length, markerIn[i])
                    xpos.push(i)
                }
            }

            const out = tagtoggle(t.in, xpos, "b")
            expect(out).toBe(t.out)

            let s = ""
            for (let i = 3; i < xpos.length; ++i) {
                while (s.length <= xpos[i])
                    s += " "
                s = s.slice(0, xpos[i]) + markers.get(i) + s.slice(xpos[i] + 1)
            }
            expect(s).toBe(t.markerOut ?? "")
        })
    }
})

describe("WordProcessor expandselection", () => {
    it("expands the selection to the tag", () => {
        const sel = expandselection("abc<br/><i>edf</i>", 0, 8, "b")
        expect(sel.sb).toBe(0)
        expect(sel.se).toBe(8)
    })
})

describe("WordProcessor prepareHTMLText", () => {
    interface FragmentTest {
        offset: number
        length: number
        y?: number
        bold?: boolean
        italics?: boolean
        eol?: boolean
    }

    const tests: { in: string, frags: FragmentTest[] }[] = [
        { in: "Let me<br/>this to you.", frags: [
            { offset: 0, length: 6, eol: true },
            { offset: 11, length: 12 },
        ] },
        { in: "Let me<br/><br/>this to you.", frags: [
            { offset: 0, length: 6, eol: true },
            { offset: 11, length: 0, eol: true },
            { offset: 16, length: 12 },
        ] },
        { in: "Break<br/><br/><br/>Dance", frags: [
            { offset: 0, length: 5, eol: true },
            { offset: 10, length: 0, eol: true },
            { offset: 15, length: 0, eol: true },
            { offset: 20, length: 5 },
        ] },
        { in: "Let <b>me<br/>this</b> to you.", frags: [
            { offset: 0, length: 4 },
            { offset: 7, length: 2, bold: true, eol: true },
            { offset: 14, length: 4, bold: true },
            { offset: 22, length: 8 },
        ] },
        { in: "This w<i>as a </i><b><i>bo</i>ld</b> move.", frags: [
            { offset: 0, length: 6 },
            { offset: 9, length: 5, italics: true },
            { offset: 24, length: 2, italics: true, bold: true },
            { offset: 30, length: 2, bold: true },
            { offset: 36, length: 6 },
        ] },
        { in: "Break<br/>", frags: [
            { offset: 0, length: 5, eol: true },
            { offset: 10, length: 0 },
        ] },
        { in: "Hello<b><br/></b> there.", frags: [
            { offset: 0, length: 5 },
            { offset: 8, length: 0, bold: true, eol: true },
            { offset: 13, length: 0, bold: true },
            { offset: 17, length: 7 },
        ] },
        { in: "Say<br/><b>no</b> more.", frags: [
            { offset: 0, length: 3, eol: true },
            { offset: 8, length: 0 },
            { offset: 11, length: 2, bold: true },
            { offset: 17, length: 6 },
        ] },
        { in: "", frags: [
            { offset: 0, length: 0 },
        ] },
        { in: "x<sup>2</sup>", frags: [
            { offset: 0, length: 1 },
            { offset: 6, length: 1, y: -2 },
            { offset: 13, length: 0 },
        ] },
        { in: "<br/>F", frags: [
            { offset: 0, length: 0, eol: true },
            { offset: 5, length: 1 },
        ] },
        { in: "prepare<br/>&lt;tag&gt;", frags: [
            { offset: 0, length: 7, eol: true },
            { offset: 12, length: 4 },
            { offset: 16, length: 3 },
            { offset: 19, length: 4 },
            { offset: 23, length: 0 },
        ] },
        { in: "prepare&lt;<br/>tag&gt;", frags: [
            { offset: 0, length: 7 },
            { offset: 7, length: 4 },
            { offset: 11, length: 0, eol: true },
            { offset: 16, length: 3 },
            { offset: 19, length: 4 },
            { offset: 23, length: 0 },
        ] },
    ]

    for (const t of tests) {
        it(`fragments of "${t.in}"`, () => {
            const document = new PreparedDocument()
            prepareHTMLText(t.in, document)

            let f = 0
            document.lines.forEach((line, lineIndex) => {
                expect(f).toBeLessThan(t.frags.length)
                line.fragments.forEach((fragment, fragmentIndex) => {
                    const expected = t.frags[f]
                    expect(fragment.offset).toBe(expected.offset)
                    expect(fragment.length).toBe(expected.length)
                    expect(fragment.attr.bold).toBe(expected.bold ?? false)
                    expect(fragment.attr.italic).toBe(expected.italics ?? false)
                    expect(fragment.origin.y).toBe(expected.y ?? 0)
                    if (fragmentIndex === line.fragments.length - 1 && // end of line but...
                        lineIndex !== document.lines.length - 1) {      // ...not end of document
                        expect(expected.eol).toBe(true)
                    }
                    ++f
                })
            })
            expect(f).toBe(t.frags.length)
        })
    }
})

describe("WordProcessor textDelete", () => {
    interface FragmentTest {
        offset: number
        txt: string
        bold?: boolean
        italics?: boolean
        eol?: boolean
    }

    const tests: { in: string, out?: string, pos: number, frags: FragmentTest[] }[] = [
        { in: "What is seven &times; six?", pos: 14, frags: [
            { offset: 0, txt: "What is seven  six?" },
        ] },
        { in: "This is a <i><b>bold</b></i> move.", pos: 2, frags: [
            { offset: 0, txt: "Ths is a " },
            { offset: 15, txt: "bold", italics: true, bold: true },
            { offset: 27, txt: " move." },
        ] },
        { in: "This is a <i><b>bold</b></i> move.", pos: 10, frags: [
            { offset: 0, txt: "This is a " },
            { offset: 16, txt: "old", italics: true, bold: true },
            { offset: 27, txt: " move." },
        ] },
        { in: "This is a <i><b>b</b></i> move.", pos: 10, frags: [
            { offset: 0, txt: "This is a  move." },
        ] },
        { in: "This is a <i><b>b</b>old</i> move.", pos: 10, frags: [
            { offset: 0, txt: "This is a " },
            { offset: 13, txt: "old", italics: true },
            { offset: 20, txt: " move." },
        ] },
        { in: "This is a<br/> break dance.", pos: 9, frags: [
            { offset: 0, txt: "This is a break dance." },
        ] },
        { in: "Hello<b><br/>u</b> there.", pos: 13, frags: [
            { offset: 0, txt: "Hello" },
            { offset: 8, txt: "", bold: true, eol: true },
            { offset: 13, txt: "", bold: true },
            { offset: 17, txt: " there." },
        ] },
        { in: "<i><b>b</b></i>", pos: 6, frags: [
            { offset: 0, txt: "" },
        ] },
        { in: "<b>was<br/>ich<br/>s</b><i><b>ag</b>e</i>", out: "<b>was<br/>ich<br/>s</b><i><b>ag</b></i>", pos: 36, frags: [
            { offset: 3, txt: "was", bold: true, eol: true },
            { offset: 11, txt: "ich", bold: true, eol: true },
            { offset: 19, txt: "s", bold: true },
            { offset: 30, txt: "ag", bold: true, italics: true },
            { offset: 36, txt: "", italics: true },
            { offset: 40, txt: "" },
        ] },
        { in: "<b>was<br/>ich<br/>s</b><i><b>ag</b>e<br/></i>", out: "<b>was<br/>ich<br/>s</b><i><b>ag</b><br/></i>", pos: 36, frags: [
            { offset: 3, txt: "was", bold: true, eol: true },
            { offset: 11, txt: "ich", bold: true, eol: true },
            { offset: 19, txt: "s", bold: true },
            { offset: 30, txt: "ag", bold: true, italics: true },
            { offset: 36, txt: "", italics: true, eol: true },
            { offset: 41, txt: "", italics: true },
            { offset: 45, txt: "" },
        ] },
        { in: "ab<i><b>c&amp;de</b></i>fg", out: "ab<i><b>&amp;de</b></i>fg", pos: 8, frags: [
            { offset: 0, txt: "ab" },
            { offset: 8, txt: "&amp;", bold: true, italics: true },
            { offset: 13, txt: "de", bold: true, italics: true },
            { offset: 23, txt: "fg" },
        ] },
    ]

    for (const [index, t] of tests.entries()) {
        it(`case ${index}: ${t.in}`, () => {
            let text = t.in
            const xpos = [0, 0, 0]
            const document = new PreparedDocument()
            prepareHTMLText(t.in, document)

            xpos[CURSOR] = t.pos
            text = textDelete(text, document, xpos)

            if (t.out !== undefined)
                expect(text).toBe(t.out)

            if (document.lines.length === 0) {
                expect(t.frags.length).toBe(0)
                return
            }
            let li = 0, fi = 0
            for (const f of t.frags) {
                const fragment = document.lines[li].fragments[fi]
                expect(fragment.offset).toBe(f.offset)
                expect(text.slice(fragment.offset, fragment.offset + fragment.length)).toBe(f.txt)
                expect(fragment.attr.bold).toBe(f.bold ?? false)
                expect(fragment.attr.italic).toBe(f.italics ?? false)

                ++fi
                if (fi === document.lines[li].fragments.length) {
                    ++li
                    if (li === document.lines.length)
                        break
                    fi = 0
                    expect(f.eol).toBe(true)
                } else {
                    expect(f.eol ?? false).toBe(false)
                }
            }
            // check that the result is not larger than the expected test set
            if (li < document.lines.length)
                expect(fi).toBe(document.lines[li].fragments.length)
            else
                expect(li).toBe(document.lines.length)
        })
    }
})

describe("WordProcessor textInsert", () => {
    interface FragmentTest {
        offset: number
        txt: string
        bold?: boolean
        italics?: boolean
        eol?: boolean
    }

    const tests: { in: string, pos: number, frags: FragmentTest[] }[] = [
        { in: "", pos: 0, frags: [
            { offset: 0, txt: "T" },
        ] },
        { in: "a", pos: 1, frags: [
            { offset: 0, txt: "aT" },
        ] },
        { in: "<br/>", pos: 0, frags: [
            { offset: 0, txt: "T", eol: true },
            { offset: 6, txt: "" },
        ] },
        { in: "<br/>Hi", pos: 0, frags: [
            { offset: 0, txt: "T", eol: true },
            { offset: 6, txt: "Hi" },
        ] },
        { in: "<b>Hi</b>", pos: 0, frags: [
            { offset: 3, txt: "THi", bold: true },
            { offset: 10, txt: "" },
        ] },
        { in: "abc&amp;", pos: 8, frags: [
            { offset: 0, txt: "abc" },
            { offset: 3, txt: "&amp;" },
            { offset: 8, txt: "T" },
        ] },
        { in: "abc&amp;<br/>def", pos: 8, frags: [
            { offset: 0, txt: "abc" },
            { offset: 3, txt: "&amp;" },
            { offset: 8, txt: "T", eol: true },
            { offset: 14, txt: "def" },
        ] },
        { in: "Fine with<i><b>&lt;&gt;&amp;</b></i> you.", pos: 23, frags: [
            { offset: 0, txt: "Fine with" },
            { offset: 15, txt: "&lt;", italics: true, bold: true },
            { offset: 19, txt: "&gt;", italics: true, bold: true },
            { offset: 23, txt: "T", italics: true, bold: true },
            { offset: 24, txt: "&amp;", italics: true, bold: true },
            { offset: 37, txt: " you." },
        ] },
    ]

    for (const [index, t] of tests.entries()) {
        it(`case ${index}: "${t.in}"`, () => {
            let text = t.in
            const xpos = [0, 0, 0]
            const document = new PreparedDocument()
            prepareHTMLText(t.in, document)
            updateMarker(text, document, xpos)

            xpos[CURSOR] = t.pos
            text = textInsert(text, document, xpos, "T")

            let li = 0, fi = 0
            for (const f of t.frags) {
                const fragment = document.lines[li].fragments[fi]
                expect(fragment.offset).toBe(f.offset)
                expect(text.slice(fragment.offset, fragment.offset + fragment.length)).toBe(f.txt)
                expect(fragment.attr.bold).toBe(f.bold ?? false)
                expect(fragment.attr.italic).toBe(f.italics ?? false)

                ++fi
                if (fi === document.lines[li].fragments.length) {
                    ++li
                    if (li === document.lines.length)
                        break
                    fi = 0
                    expect(f.eol).toBe(true)
                } else {
                    expect(f.eol ?? false).toBe(false)
                }
            }
            // check that the result is not larger than the expected test set
            if (li < document.lines.length)
                expect(fi).toBe(document.lines[li].fragments.length)
            else
                expect(li).toBe(document.lines.length)
        })
    }
})

describe("WordProcessor entities", () => {
    it("inserting an entity and a line break keeps the last line at the origin", () => {
        let text = "abc"
        const xpos = [0, 0, 0]
        const document = new PreparedDocument()
        prepareHTMLText(text, document)

        xpos[CURSOR] = 3
        text = text.slice(0, xpos[CURSOR]) + "&amp;" + text.slice(xpos[CURSOR])
        xpos[CURSOR] = xmlinc(text, xpos[CURSOR])
        prepareHTMLText(text, document)
        updateMarker(text, document, xpos)

        text = textInsert(text, document, xpos, "d")

        text = text.slice(0, xpos[CURSOR]) + "<br/>" + text.slice(xpos[CURSOR])
        xpos[CURSOR] = xmlinc(text, xpos[CURSOR])
        prepareHTMLText(text, document)
        updateMarker(text, document, xpos)

        const last = document.lines[document.lines.length - 1]
        expect(last.fragments[last.fragments.length - 1].origin.x).toBe(0)
    })
})

describe("WordProcessor updateMarker", () => {
    it("the cursor moves from left to right", () => {
        let text = "ab&lt;cd"
        const xpos = [0, 0, 0]
        const document = new PreparedDocument()
        prepareHTMLText(text, document)

        const xs: number[] = []
        for (let step = 0; step < 6; ++step) {
            updateMarker(text, document, xpos)
            xs.push(document.marker[CURSOR].pos.x)
            xpos[CURSOR] = xmlinc(text, xpos[CURSOR])
        }
        for (let i = 1; i < xs.length; ++i) {
            expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1])
        }
    })
})

describe("WordProcessor selection", () => {
    it("markers for a selection across lines", () => {
        const text = "a<br/>b<br/>c<br/>d"
        const xpos = [0, 0, 0]
        const document = new PreparedDocument()
        prepareHTMLText(text, document)

        xpos[CURSOR] = 0
        xpos[SELECTION_BGN] = 6
        xpos[SELECTION_END] = 12
        updateMarker(text, document, xpos)

        expect(document.marker[SELECTION_BGN].line).toBe(document.lines[1])
        expect(document.marker[SELECTION_END].line).toBe(document.lines[2])
    })
})

describe("WordProcessor clipboard", () => {
    it("selectedHTML opens and closes the tags of the selection", () => {
        expect(selectedHTML("x<b>abcd</b>y", 5, 7)).toBe("<b>bc</b>")
        expect(selectedHTML("x<b>abcd</b>y", 4, 12)).toBe("<b>abcd</b>")
        expect(selectedHTML("x<b>abcd</b>y", 0, 13)).toBe("x<b>abcd</b>y")
    })

    it("selectedPlainText decodes entities and line breaks", () => {
        expect(selectedPlainText("a<br/>b&amp;c", 0, 13)).toBe("a\nb&c")
        expect(selectedPlainText("x<b>abcd</b>y", 5, 7)).toBe("bc")
    })

    it("deleteSelection removes the characters and keeps the tags", () => {
        expect(deleteSelection("x<b>abcd</b>y", 5, 7)).toBe("x<b>ad</b>y")
    })

    it("plainToMarkup escapes characters and turns line breaks into <br/>", () => {
        expect(plainToMarkup("a<b\n&c")).toBe("a&lt;b<br/>&amp;c")
    })

    it("htmlToMarkup keeps the word processor tags and drops the rest", () => {
        expect(htmlToMarkup('<p>Hi <b>there</b> &amp; <i>you</i></p><script>x</script>'))
            .toBe("Hi <b>there</b> &amp; <i>you</i>")
        expect(htmlToMarkup("<strong>x</strong><span style='color:red'>y</span>")).toBe("<b>x</b>y")
        expect(htmlToMarkup("<div>a</div><div>b</div>")).toBe("a<br/>b")
    })

    it("copySelection gives plain text and HTML", () => {
        const wp = new WordProcessor()
        wp.init("a<b>bc</b>d")
        wp.xpos[SELECTION_BGN] = 4
        wp.xpos[SELECTION_END] = 6
        expect(wp.copySelection()).toEqual({ plain: "bc", html: "<b>bc</b>" })
    })

    it("cutSelection removes the selection", () => {
        const wp = new WordProcessor()
        wp.init("a<b>bc</b>d")
        wp.xpos[SELECTION_BGN] = 4
        wp.xpos[SELECTION_END] = 6
        wp.cutSelection()
        expect(wp.text).toBe("a<b></b>d")
        expect(wp.hasSelection()).toBe(false)
    })

    it("pasteData inserts plain text at the cursor", () => {
        const wp = new WordProcessor()
        wp.init("Hello")
        wp.xpos[CURSOR] = 5
        wp.pasteData({ plain: "<x>\nY" })
        expect(wp.text).toBe("Hello&lt;x&gt;<br/>Y")
        expect(wp.document.lines.length).toBe(2)
    })

    it("pasteData replaces the selection", () => {
        const wp = new WordProcessor()
        wp.init("abc")
        wp.xpos[SELECTION_BGN] = 1
        wp.xpos[SELECTION_END] = 2
        wp.xpos[CURSOR] = 2
        wp.pasteData({ plain: "Z" })
        expect(wp.text).toBe("aZc")
        expect(wp.xpos[CURSOR]).toBe(2)
    })

    it("pasteData prefers HTML over plain text", () => {
        const wp = new WordProcessor()
        wp.init("")
        expect(wp.pasteData({ plain: "plain", html: "<b>bold</b>" })).toBe(true)
        expect(wp.text).toBe("<b>bold</b>")
    })

    it("pasteData without data does nothing", () => {
        const wp = new WordProcessor()
        wp.init("abc")
        expect(wp.pasteData({})).toBe(false)
        expect(wp.text).toBe("abc")
    })
})
