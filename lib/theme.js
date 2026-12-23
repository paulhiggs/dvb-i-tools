/*
 * theme.js
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The theme script (issue #275), served from memory as /ui/theme.js by ui.mts. It is loaded from the head of every page
 * without defer, so that the theme the user chose is set (as data-theme on the html element, which sets the colour scheme
 * of ui.css) before the page is first drawn. It also shows the theme choice of the masthead and keeps the choice in
 * localStorage: nothing is sent to the server. System, the default, follows the browser's setting
 */
;(function () {
	"use strict"
	const KEY = "dvbi-theme",
		root = document.documentElement
	function stored() {
		try {
			const theme = localStorage.getItem(KEY)
			return theme == "light" || theme == "dark" ? theme : "system"
		} catch {
			return "system" // storage is not available (blocked by the browser's settings)
		}
	}
	function apply(theme) {
		if (theme == "light" || theme == "dark") root.dataset.theme = theme
		else delete root.dataset.theme
	}
	apply(stored())
	function choice() {
		const select = document.getElementById("theme")
		if (!select) return
		select.value = stored()
		select.closest(".theme").hidden = false
		select.addEventListener("change", () => {
			apply(select.value)
			try {
				if (select.value == "system") localStorage.removeItem(KEY)
				else localStorage.setItem(KEY, select.value)
			} catch {
				// storage is not available: the choice applies to this page only
			}
		})
		// a choice made in another open page
		window.addEventListener("storage", (e) => {
			if (e.key === KEY || e.key === null) {
				select.value = stored()
				apply(select.value)
			}
		})
	}
	if (document.readyState == "loading") document.addEventListener("DOMContentLoaded", choice)
	else choice()
})()
