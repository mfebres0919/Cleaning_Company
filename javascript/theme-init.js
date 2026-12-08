// Applies a saved dark-mode choice before the page draws, so there's no flash of the
// light theme (handbook Section 3, exception 4). Light is the default.
(function () {
    try {
        if (localStorage.getItem("bh-theme") === "dark") {
            document.documentElement.setAttribute("data-theme", "dark");
        }
    } catch (error) {
        // Storage blocked: stay on the light theme
    }
})();
