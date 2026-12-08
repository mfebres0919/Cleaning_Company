// Smooth scrolling (Lenis): mouse wheel and trackpad glide slowly. Off with reduced motion;
// phone touch scrolling stays native. Elements with data-lenis-prevent scroll normally.
(function () {
    if (typeof window.Lenis !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new window.Lenis({
        lerp: 0.075,          // lower = slower, smoother glide
        wheelMultiplier: 0.9
    });
    window.lenis = lenis;

    function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    // In-page links glide to their section and stop below the sticky header
    document.addEventListener("click", function (event) {
        const link = event.target.closest('a[href^="#"]');
        if (!link || event.defaultPrevented) return;
        const id = link.getAttribute("href").slice(1);
        const target = id ? document.getElementById(id) : null;
        if (!target) return;

        event.preventDefault();
        const header = document.querySelector(".site-header");
        const offset = id === "top" ? 0 : -((header ? header.offsetHeight : 0) + 16);
        lenis.scrollTo(target, { offset: offset, duration: 1.4 });
        history.pushState(null, "", "#" + id);

        // Move keyboard focus too, so the next Tab continues from the new section
        if (!target.matches("a, button, input, select, textarea, [tabindex]")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
    });
})();

// Site navigation: mobile menu toggle
(function () {
    const navToggle = document.querySelector(".nav-toggle");
    const siteNav = document.querySelector(".site-nav");
    const desktopQuery = window.matchMedia("(min-width: 64rem)");

    if (!navToggle || !siteNav) return;

    function setMenuOpen(isOpen) {
        navToggle.setAttribute("aria-expanded", String(isOpen));
        siteNav.classList.toggle("is-open", isOpen);
    }

    navToggle.addEventListener("click", function () {
        setMenuOpen(navToggle.getAttribute("aria-expanded") !== "true");
    });

    // Close the mobile menu when a link is followed
    siteNav.addEventListener("click", function (event) {
        if (event.target.closest("a") && !desktopQuery.matches) setMenuOpen(false);
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && siteNav.classList.contains("is-open")) {
            setMenuOpen(false);
            navToggle.focus();
        }
    });

    document.addEventListener("click", function (event) {
        if (!event.target.closest(".site-header")) setMenuOpen(false);
    });

    desktopQuery.addEventListener("change", function () {
        setMenuOpen(false);
    });
})();

// Back-to-top button: fades in after scrolling past 60% of the first screen
(function () {
    const button = document.querySelector(".back-to-top");
    if (!button) return;

    function update() {
        button.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.6);
    }

    window.addEventListener("scroll", update, { passive: true });
    update();
})();

// Phone quick-contact bar: hidden while any [data-hide-mobile-bar] area
// (the hero estimate form, the contact form) is on screen, so it never covers a form
(function () {
    const bar = document.querySelector("[data-mobile-bar]");
    const zones = document.querySelectorAll("[data-hide-mobile-bar]");
    if (!bar || !("IntersectionObserver" in window)) return;

    const onScreen = new Set();

    function update() {
        const show = onScreen.size === 0;
        bar.classList.toggle("is-visible", show);
        document.body.classList.toggle("has-mobile-bar", show);
    }

    const observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) onScreen.add(entry.target);
            else onScreen.delete(entry.target);
        });
        update();
    });

    zones.forEach(function (zone) {
        observer.observe(zone);
    });
})();

// Footer year
(function () {
    document.querySelectorAll("[data-year]").forEach(function (year) {
        year.textContent = new Date().getFullYear();
    });
})();

// Nav highlight on one-page layouts: the link for the section crossing the middle of the
// screen gets .is-current (blue + underline). Pages whose links point elsewhere set
// .is-current in their HTML instead (e.g. the package builder marks Services).
(function () {
    const links = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
    if (!links.length || !("IntersectionObserver" in window)) return;

    const sections = links.map(function (link) {
        return document.getElementById(link.getAttribute("href").slice(1));
    }).filter(Boolean);

    function setCurrent(id) {
        links.forEach(function (link) {
            const isCurrent = link.getAttribute("href") === "#" + id;
            link.classList.toggle("is-current", isCurrent);
            if (isCurrent) link.setAttribute("aria-current", "true");
            else link.removeAttribute("aria-current");
        });
    }

    // A thin band across the middle of the screen: whichever section is in it is current
    const observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) setCurrent(entry.target.id);
        });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (section) {
        observer.observe(section);
    });

    // Back at the top (the hero), nothing is highlighted
    window.addEventListener("scroll", function () {
        if (window.scrollY < window.innerHeight * 0.4) setCurrent(null);
    }, { passive: true });

    // Clicking a link highlights it right away while the page glides there
    links.forEach(function (link) {
        link.addEventListener("click", function () {
            setCurrent(link.getAttribute("href").slice(1));
        });
    });
})();

// Light / dark mode switch. Light is the default; the choice is saved for next time
// (javascript/theme-init.js applies it before the page draws).
(function () {
    const buttons = document.querySelectorAll("[data-theme-toggle]");
    if (!buttons.length) return;

    const root = document.documentElement;
    const isDark = function () {
        return root.getAttribute("data-theme") === "dark";
    };

    function sync() {
        buttons.forEach(function (button) {
            button.setAttribute("aria-pressed", String(isDark()));
        });
    }

    function setTheme(dark) {
        root.classList.add("theme-switching");
        window.setTimeout(function () {
            root.classList.remove("theme-switching");
        }, 450);

        if (dark) root.setAttribute("data-theme", "dark");
        else root.removeAttribute("data-theme");
        try {
            localStorage.setItem("bh-theme", dark ? "dark" : "light");
        } catch (error) {
            // Storage blocked: the choice just won't be remembered
        }
        sync();
    }

    buttons.forEach(function (button) {
        button.addEventListener("click", function () {
            setTheme(!isDark());
        });
    });
    sync();
})();
