/*
 * ui.js
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The script of every page, served from memory as /ui/validator.js by ui.mts (issue #89: the pages have no inline scripts,
 * so the content security policy only allows scripts from the validator itself). Each part does nothing on a page without
 * the elements it uses:
 * - the severity filter of the traversed documents table, which is hidden without scripting (all rows are then shown)
 * - a table that is wider than its panel, which scrolls: its wrapper is made a region that can be reached by keyboard (WCAG
 *   2.1.1), named after its heading, and only while it overflows (issue #276)
 * - the revisions of the User-Agent on the /check form: only those that the market permits, with its default selected
 *   unless another was chosen. For a document that the form's market does not apply to, it is the default market of the
 *   deployment (without scripting they are all shown, and one that is not permitted is refused)
 * - feedback while a validation from the /check form is running (the form works without it). The note that traversal can
 *   take many minutes is only given when traversal is selected for a document that can traverse
 * - the live view, when the form has data-live (the server offers traversal, issue #104): the form is sent with fetch()
 *   asking for progress events (application/x-ndjson). The document's own results are shown once its rules have been
 *   checked, the traversed documents are added to a table as they are validated, and the counts are updated every second.
 *   The final results then replace the live view. If the response is not a stream of events, the form is submitted as usual
 *
 * ui.mts replaces the empty settings below with the values it shares with the pages (it refuses to start without them)
 */
;(function () {
	"use strict"
	const SETTINGS = /* settings */ {}

	// the severity filter of the traversed documents table
	function showFilters(scope) {
		scope.querySelectorAll(".filters[hidden]").forEach((group) => (group.hidden = false))
	}
	document.addEventListener("click", (e) => {
		const button = e.target instanceof Element ? e.target.closest(".filters button") : null
		if (!button) return
		const table = document.getElementById("trav")
		if (table) table.dataset.show = button.dataset.show
		button
			.closest(".filters")
			.querySelectorAll("button")
			.forEach((b) => b.setAttribute("aria-pressed", String(b === button)))
	})

	// a table that scrolls within its panel is a region that can be reached by keyboard, named after its heading
	function named(wrapper) {
		for (let e = wrapper.previousElementSibling; e; e = e.previousElementSibling) if (/^H[1-6]$/.test(e.tagName)) return e.textContent
		const container = wrapper.closest("details,section"),
			heading = container && container.querySelector("summary,h2,h3")
		return heading ? heading.textContent : "Table"
	}
	function scrollable() {
		document.querySelectorAll(".scroll").forEach((wrapper) => {
			if (wrapper.scrollWidth > wrapper.clientWidth) {
				if (!wrapper.hasAttribute("tabindex")) {
					wrapper.tabIndex = 0
					wrapper.setAttribute("role", "region")
					wrapper.setAttribute("aria-label", named(wrapper).replace(/\s+/g, " ").trim())
				}
			} else if (wrapper.hasAttribute("tabindex")) {
				wrapper.removeAttribute("tabindex")
				wrapper.removeAttribute("role")
				wrapper.removeAttribute("aria-label")
			}
		})
	}
	let pending = false
	function later() {
		if (pending) return
		pending = true
		requestAnimationFrame(() => {
			pending = false
			scrollable()
		})
	}
	window.addEventListener("resize", later)
	document.addEventListener("toggle", later, true)
	function ready() {
		showFilters(document)
		scrollable()
	}
	if (document.readyState == "loading") document.addEventListener("DOMContentLoaded", ready)
	else ready()

	// the rest is for the /check form
	const form = document.getElementById("check-form"),
		button = document.getElementById("validate"),
		hint = document.getElementById("submit-hint")
	if (!form || !button || !hint) return

	// the options that are folded away on a narrow screen
	const more = document.getElementById("more-options"),
		narrow = window.matchMedia ? window.matchMedia(SETTINGS.narrowScreen) : null
	if (more && narrow) {
		const fold = () => (more.open = !narrow.matches)
		fold()
		if (narrow.addEventListener) narrow.addEventListener("change", fold)
	}

	const live = form.hasAttribute("data-live")

	// the revisions of the User-Agent that the market permits
	const ua = document.getElementById("uaRevision")
	let uaDefault = null
	function revisions() {
		if (!ua) return
		const type = form.querySelector('input[name="testtype"]:checked'),
			market = type && SETTINGS.marketTypes.indexOf(type.value) >= 0 ? form.querySelector('input[name="market"]:checked') : null
		const all = JSON.parse(ua.dataset.markets),
			chosen = all[market ? market.value : ua.dataset.defaultMarket],
			untouched = ua.value === uaDefault
		Array.prototype.forEach.call(ua.options, (o) => (o.hidden = o.disabled = chosen.revisions.indexOf(o.value) < 0))
		if (untouched || chosen.revisions.indexOf(ua.value) < 0) ua.value = chosen.default
		uaDefault = chosen.default
	}
	form.addEventListener("change", (e) => {
		if (e.target.name == "market" || e.target.name == "testtype") revisions()
	})
	window.addEventListener("pageshow", revisions)
	revisions()

	// feedback while a validation is running
	function traversing() {
		const traverse = document.getElementById("cbTraverse"),
			type = form.querySelector('input[name="testtype"]:checked')
		return !!(traverse && traverse.checked && type && SETTINGS.traversingTypes.indexOf(type.value) >= 0)
	}
	function done() {
		button.disabled = false
		button.textContent = "Validate"
		hint.textContent = SETTINGS.hint
	}
	form.addEventListener("submit", () => {
		button.disabled = true
		button.textContent = "Validating\u2026"
		hint.textContent = live && traversing() ? "Validating. With traversal, a large service list can take many minutes." : "Validating\u2026"
	})
	window.addEventListener("pageshow", done)

	// the live view of a validation with traversal
	if (!live || !window.fetch || !window.TextDecoder || !window.ReadableStream || !window.FormData) return
	function el(tag, cls, text) {
		const e = document.createElement(tag)
		if (cls) e.className = cls
		if (text != null) e.textContent = text
		return e
	}
	const n = (x) => Number(x).toLocaleString("en-GB")
	function duration(ms) {
		const s = Math.round(ms / 1000)
		return s < 60 ? s + " s" : s < 3600 ? Math.floor(s / 60) + " min " + (s % 60) + " s" : Math.floor(s / 3600) + " h " + Math.floor((s % 3600) / 60) + " min"
	}
	form.addEventListener("submit", (ev) => {
		const out = document.getElementById("results")
		if (!out || !traversing()) return
		ev.preventDefault()
		out.innerHTML = SETTINGS.liveView
		const root = out.querySelector(".live-root"),
			rows = out.querySelector(".live-rows"),
			status = out.querySelector(".live-status"),
			count = out.querySelector(".live-count")
		const url = document.getElementById("XMLurl"),
			file = document.getElementById("XMLfile"),
			fromFile = document.getElementById("radFile")
		out.querySelector(".live-source").textContent = fromFile && fromFile.checked ? (file && file.files && file.files[0] ? file.files[0].name : "") : url ? url.value : ""
		// each document's row, and the last row of the documents it refers to, after which the next one it refers to is added
		const docs = { 0: { last: null, parent: null } }
		function progress(e) {
			const c = e.counts,
				parts = [n(c.validated) + " validated"]
			if (c.waiting > 0) parts.push(n(c.waiting) + " waiting")
			if (c.skipped > 0) parts.push(n(c.skipped) + " skipped (document or depth limit)")
			parts.push(duration(c.durationMs))
			if (c.requests > 0) parts.push(n(c.requests) + " requests")
			if (c.timeouts > 0) parts.push(n(c.timeouts) + " timeouts")
			status.textContent = parts.join(" \u00b7 ")
			count.textContent = n(c.validated)
			e.documents.forEach((d) => {
				let doc = docs[d.id]
				if (!doc) {
					const parent = docs[d.parent] ? d.parent : 0,
						tr = el("tr"),
						first = el("td")
					first.appendChild(document.createTextNode(d.description))
					first.appendChild(el("span", "url", d.url))
					tr.appendChild(first)
					tr.appendChild(el("td"))
					tr.appendChild(el("td"))
					const after = docs[parent].last
					if (after) after.after(tr)
					else rows.appendChild(tr)
					doc = docs[d.id] = { row: tr, last: tr, parent: parent }
					for (let q = parent; q != null; q = docs[q].parent) docs[q].last = tr
				}
				const td = doc.row.children[1]
				td.textContent = ""
				if (d.state == "done") {
					doc.row.className = SETTINGS.severityClasses[d.severity] + " d" + Math.min(d.depth, 10)
					Object.keys(SETTINGS.listClasses).forEach((list) => {
						const codes = (d.codes || {})[list] || {}
						Object.keys(codes).forEach((code) => td.appendChild(el("span", "c " + SETTINGS.listClasses[list], code + (codes[code] > 1 ? " \u00d7" + codes[code] : ""))))
					})
				} else {
					doc.row.className = "s-pending d" + Math.min(d.depth, 10)
					td.appendChild(el("span", "pending", "validating\u2026"))
				}
			})
		}
		function rootEvent(e) {
			root.innerHTML = e.html
			if (e.market) {
				const m = out.querySelector(".live-market"),
					a = el("a", null, e.market.name + " (" + e.market.id + ")")
				a.href = "/markets#" + encodeURIComponent(e.market.id)
				if (e.market.flag) {
					const flag = el("img", "flag", null)
					flag.src = e.market.flag
					flag.alt = ""
					flag.title = e.market.name
					a.insertBefore(document.createTextNode(" "), a.firstChild)
					a.insertBefore(flag, a.firstChild)
				}
				m.textContent = "for the market "
				m.appendChild(a)
				m.hidden = false
			}
		}
		function failed() {
			status.textContent = "The validation could not be completed. Try again, or without traversal."
			status.className = "meta alert s-error"
			done()
		}
		function finish(html) {
			out.innerHTML = html
			showFilters(out)
			scrollable()
			done()
		}
		fetch(form.action || location.href, { method: "POST", body: new FormData(form), headers: { Accept: "application/x-ndjson" }, credentials: "same-origin" })
			.then((r) => {
				if (!r.ok || !r.body || (r.headers.get("Content-Type") || "").indexOf("application/x-ndjson") < 0) {
					HTMLFormElement.prototype.submit.call(form)
					return
				}
				// the events, one on each line, until the results, which are the rest of the response
				const reader = r.body.getReader(),
					decoder = new TextDecoder()
				let buffer = "",
					html = null
				function line(l) {
					if (!l) return
					const e = JSON.parse(l)
					if (e.event == "results") html = []
					else if (e.event == "root") rootEvent(e)
					else if (e.event == "progress") progress(e)
				}
				function pump() {
					return reader.read().then((x) => {
						if (x.done) {
							if (html) {
								html.push(decoder.decode())
								finish(html.join(""))
							} else failed()
							return
						}
						const text = decoder.decode(x.value, { stream: true })
						if (html) {
							html.push(text)
							return pump()
						}
						buffer += text
						let i
						while (html === null && (i = buffer.indexOf("\n")) >= 0) {
							const l = buffer.slice(0, i)
							buffer = buffer.slice(i + 1)
							line(l)
						}
						if (html !== null) {
							html.push(buffer)
							buffer = ""
						}
						return pump()
					})
				}
				return pump()
			})
			.catch(failed)
	})
})()
