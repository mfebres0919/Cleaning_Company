// Hero slideshow: slow crossfade between images with a zoom in / zoom out effect
(function () {
    const hero = document.querySelector(".hero");
    if (!hero) return;

    const slides = hero.querySelectorAll(".hero-slide");
    const dots = hero.querySelectorAll(".hero-dot");
    const prevButton = hero.querySelector("[data-hero-prev]");
    const nextButton = hero.querySelector("[data-hero-next]");

    if (slides.length < 2) return;

    const styles = getComputedStyle(hero);
    const slideDuration = parseFloat(styles.getPropertyValue("--slide-duration")) * 1000;
    const fadeDuration = parseFloat(styles.getPropertyValue("--fade-duration")) * 1000;

    let current = 0;
    let timer = null;

    function startZoom(slide) {
        slide.classList.remove("is-zooming");
        void slide.offsetWidth; // restart the CSS animation
        slide.classList.add("is-zooming");
    }

    function goTo(index) {
        const next = (index + slides.length) % slides.length;
        if (next === current) return;

        const previous = slides[current];
        previous.classList.remove("is-active");
        window.setTimeout(function () {
            if (!previous.classList.contains("is-active")) previous.classList.remove("is-zooming");
        }, fadeDuration);

        slides[next].classList.add("is-active");
        startZoom(slides[next]);

        dots[current].classList.remove("is-active");
        dots[current].removeAttribute("aria-current");
        dots[next].classList.add("is-active");
        dots[next].setAttribute("aria-current", "true");

        current = next;
    }

    function play() {
        window.clearInterval(timer);
        timer = window.setInterval(function () {
            goTo(current + 1);
        }, slideDuration);
    }

    function pause() {
        window.clearInterval(timer);
    }

    prevButton.addEventListener("click", function () {
        goTo(current - 1);
        play();
    });

    nextButton.addEventListener("click", function () {
        goTo(current + 1);
        play();
    });

    dots.forEach(function (dot, index) {
        dot.addEventListener("click", function () {
            goTo(index);
            play();
        });
    });

    // Don't cycle while someone is filling out the estimate form
    hero.addEventListener("focusin", function (event) {
        if (event.target.closest(".estimate-form")) pause();
    });
    hero.addEventListener("focusout", function (event) {
        if (!hero.contains(event.relatedTarget)) play();
    });

    document.addEventListener("visibilitychange", function () {
        if (document.hidden) pause();
        else play();
    });

    startZoom(slides[current]);
    play();
})();

// Before & after gallery: drag-to-compare slider, category tabs, prev / next
(function () {
    const gallery = document.querySelector(".gallery");
    if (!gallery) return;

    const items = Array.from(gallery.querySelectorAll(".ba-item"));
    const tabs = gallery.querySelectorAll(".pill-tab");
    const prevButton = gallery.querySelector("[data-gallery-prev]");
    const nextButton = gallery.querySelector("[data-gallery-next]");
    const currentLabel = gallery.querySelector("[data-gallery-current]");
    const totalLabel = gallery.querySelector("[data-gallery-total]");

    let visible = items;
    let current = 0;

    function setPosition(item, value) {
        const range = item.querySelector(".ba-range");
        range.value = value;
        item.querySelector(".ba-compare").style.setProperty("--pos", value + "%");
    }

    function show(index) {
        current = (index + visible.length) % visible.length;
        items.forEach(function (item) {
            item.classList.remove("is-active");
        });
        const item = visible[current];
        setPosition(item, 50);
        item.classList.add("is-active");

        currentLabel.textContent = current + 1;
        totalLabel.textContent = visible.length;
        prevButton.disabled = visible.length < 2;
        nextButton.disabled = visible.length < 2;
    }

    items.forEach(function (item) {
        const range = item.querySelector(".ba-range");
        range.addEventListener("input", function () {
            setPosition(item, range.value);
        });
    });

    tabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
            const filter = tab.dataset.filter;
            tabs.forEach(function (other) {
                const isActive = other === tab;
                other.classList.toggle("is-active", isActive);
                other.setAttribute("aria-pressed", String(isActive));
            });
            visible = items.filter(function (item) {
                return filter === "all" || item.dataset.category === filter;
            });
            show(0);
        });
    });

    prevButton.addEventListener("click", function () {
        show(current - 1);
    });

    nextButton.addEventListener("click", function () {
        show(current + 1);
    });

    show(0);
})();

// Contact form: field checks and a thank-you message (not connected to a form service yet)
(function () {
    const form = document.querySelector("#contact-form");
    if (!form) return;

    const errorBox = form.querySelector("#contact-error");
    const success = document.querySelector("[data-contact-success]");

    function clearError() {
        errorBox.textContent = "";
        form.querySelectorAll('[aria-invalid="true"]').forEach(function (field) {
            field.removeAttribute("aria-invalid");
            field.removeAttribute("aria-describedby");
        });
    }

    form.addEventListener("input", function (event) {
        if (event.target.getAttribute("aria-invalid")) clearError();
    });

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        clearError();

        const invalid = Array.from(form.querySelectorAll("[required]")).find(function (field) {
            return !field.checkValidity();
        });
        if (invalid) {
            errorBox.textContent = invalid.dataset.error;
            invalid.setAttribute("aria-invalid", "true");
            invalid.setAttribute("aria-describedby", "contact-error");
            invalid.focus();
            return;
        }
        if (form.elements["company-website"].value) return; // bot

        // TODO: send to the form service once it's connected.
        form.hidden = true;
        success.hidden = false;
        success.querySelector(".contact-success-title").focus();
    });
})();

// Reviews wall: copies each lane so the drift loops seamlessly, plus a pause button (WCAG 2.2.2)
(function () {
    const wall = document.querySelector("[data-reviews-wall]");
    if (!wall) return;

    const pauseButton = wall.querySelector("[data-reviews-pause]");
    const pauseLabel = wall.querySelector("[data-reviews-pause-label]");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // No motion: lanes stay still (and scroll sideways by hand on phones)
    if (reducedMotion.matches) {
        wall.querySelectorAll(".reviews-lane").forEach(function (lane, index) {
            lane.setAttribute("tabindex", "0");
            lane.setAttribute("role", "region");
            lane.setAttribute("aria-label", "Reviews, group " + (index + 1));
        });
        return;
    }

    wall.querySelectorAll("[data-reviews-track]").forEach(function (track) {
        Array.from(track.children).forEach(function (card) {
            const copy = card.cloneNode(true);
            copy.setAttribute("aria-hidden", "true");
            copy.inert = true;
            track.append(copy);
        });
    });

    wall.classList.add("is-animated");
    pauseButton.hidden = false;

    pauseButton.addEventListener("click", function () {
        const paused = pauseButton.getAttribute("aria-pressed") !== "true";
        pauseButton.setAttribute("aria-pressed", String(paused));
        pauseLabel.textContent = paused ? "Play reviews" : "Pause reviews";
        wall.classList.toggle("is-paused", paused);
    });
})();

// FAQ: answers slide open and closed instead of snapping (instant with reduced motion)
(function () {
    const items = document.querySelectorAll(".faq-item");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    items.forEach(function (item) {
        const summary = item.querySelector(".faq-question");
        const answer = item.querySelector(".faq-answer");
        let animation = null;

        item.classList.toggle("is-open", item.open);

        // Keeps the chevron in sync when the browser opens an item itself (find in page, reduced motion)
        item.addEventListener("toggle", function () {
            if (!animation) item.classList.toggle("is-open", item.open);
        });

        summary.addEventListener("click", function (event) {
            if (reducedMotion.matches) return;
            event.preventDefault();

            const opening = !item.classList.contains("is-open");
            // If it's mid-animation, start from wherever it is right now
            const startHeight = animation ? answer.getBoundingClientRect().height : (opening ? 0 : answer.offsetHeight);
            if (animation) animation.cancel();

            item.classList.toggle("is-open", opening);
            if (opening) item.open = true;
            const endHeight = opening ? answer.scrollHeight : 0;

            animation = answer.animate([
                { height: startHeight + "px", opacity: opening ? 0 : 1 },
                { height: endHeight + "px", opacity: opening ? 1 : 0 }
            ], { duration: 420, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });

            animation.onfinish = function () {
                animation = null;
                if (!opening) item.open = false;
            };
        });
    });
})();

// Services tabs: pick a service, its card shows. Arrow keys move between tabs (WAI-ARIA tabs pattern).
(function () {
    const list = document.querySelector("[data-services-tablist]");
    if (!list) return;

    const container = list.closest(".services-tabs");
    const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
    const panels = tabs.map(function (tab) {
        return document.getElementById(tab.getAttribute("aria-controls"));
    });
    const wide = window.matchMedia("(min-width: 64rem)");

    function select(index, moveFocus) {
        tabs.forEach(function (tab, i) {
            const isActive = i === index;
            tab.classList.toggle("is-active", isActive);
            tab.setAttribute("aria-selected", String(isActive));
            tab.tabIndex = isActive ? 0 : -1;
            panels[i].hidden = !isActive;
        });
        if (moveFocus) tabs[index].focus();
        // Phones: keep the chosen pill in view inside the swipeable row
        if (!wide.matches) {
            const tab = tabs[index];
            list.scrollTo({ left: tab.offsetLeft - list.offsetLeft - 16, behavior: "smooth" });
        }
    }

    function setOrientation() {
        list.setAttribute("aria-orientation", wide.matches ? "vertical" : "horizontal");
    }

    tabs.forEach(function (tab, index) {
        tab.addEventListener("click", function () {
            select(index, false);
        });
    });

    list.addEventListener("keydown", function (event) {
        const current = tabs.indexOf(document.activeElement);
        if (current === -1) return;
        let next = null;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % tabs.length;
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + tabs.length) % tabs.length;
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = tabs.length - 1;
        if (next === null) return;
        event.preventDefault();
        select(next, true);
    });

    wide.addEventListener("change", setOrientation);
    setOrientation();

    // Phones: previous / next buttons around the swipeable pill row (hidden on desktop by CSS)
    const nav = document.createElement("div");
    nav.className = "services-tabs-nav";
    list.before(nav);
    function arrow(direction) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "scroll-arrow services-tabs-arrow";
        button.setAttribute("aria-label", direction < 0 ? "Previous service" : "Next service");
        button.innerHTML = direction < 0
            ? '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m15 6-6 6 6 6" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
            : '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9 6 6 6-6 6" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        button.addEventListener("click", function () {
            const current = tabs.findIndex(function (tab) {
                return tab.classList.contains("is-active");
            });
            const next = current + direction;
            if (next >= 0 && next < tabs.length) select(next, false);
        });
        return button;
    }
    const prevArrow = arrow(-1);
    const nextArrow = arrow(1);
    nav.append(prevArrow, list, nextArrow);
    function updateArrows() {
        const current = tabs.findIndex(function (tab) {
            return tab.classList.contains("is-active");
        });
        prevArrow.disabled = current <= 0;
        nextArrow.disabled = current >= tabs.length - 1;
    }
    tabs.forEach(function (tab) {
        tab.addEventListener("click", updateArrows);
    });
    list.addEventListener("keydown", function () {
        window.requestAnimationFrame(updateArrows);
    });
    prevArrow.addEventListener("click", updateArrows);
    nextArrow.addEventListener("click", updateArrows);
    updateArrows();

    list.hidden = false;
    container.classList.add("is-enhanced");
    tabs.forEach(function (tab, i) {
        panels[i].hidden = !tab.classList.contains("is-active");
    });
})();

// Service area map: the Google Map is a heavy embed, so it loads only when the visitor scrolls near it
(function () {
    const map = document.querySelector("[data-map-src]");
    if (!map) return;

    function load() {
        const frame = document.createElement("iframe");
        frame.src = map.dataset.mapSrc;
        frame.title = "Map of Houston, Texas, the Bright Haven Cleaning service area";
        frame.loading = "lazy";
        frame.referrerPolicy = "no-referrer-when-downgrade";
        frame.addEventListener("load", function () {
            map.classList.add("is-loaded");
        });
        map.prepend(frame);
    }

    if (!("IntersectionObserver" in window)) {
        load();
        return;
    }

    const observer = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
            observer.disconnect();
            load();
        }
    }, { rootMargin: "400px 0px" });
    observer.observe(map);
})();

// FAQ topic filters: show only the questions in the chosen topic
(function () {
    const filters = document.querySelector("[data-faq-filters]");
    if (!filters) return;

    const buttons = filters.querySelectorAll(".filter-pill");
    const items = document.querySelectorAll(".faq-item[data-category]");
    const status = document.querySelector("[data-faq-status]");

    buttons.forEach(function (button) {
        button.addEventListener("click", function () {
            const filter = button.dataset.filter;
            buttons.forEach(function (other) {
                const isActive = other === button;
                other.classList.toggle("is-active", isActive);
                other.setAttribute("aria-pressed", String(isActive));
            });

            let shown = 0;
            items.forEach(function (item) {
                const match = filter === "all" || item.dataset.category === filter;
                item.hidden = !match;
                item.classList.remove("is-filtered-in");
                if (match) {
                    shown += 1;
                    void item.offsetWidth; // restart the fade-in
                    item.classList.add("is-filtered-in");
                }
            });

            status.textContent = "Showing " + shown + " question" + (shown === 1 ? "" : "s") +
                (filter === "all" ? "" : " about " + button.dataset.label);
        });
    });

    filters.hidden = false;
    // The bar itself (previous / next buttons, fades, arrow keys) is set up by global.js
})();

// Openings teaser (end of Services): the next three open slots from openings-data.js
(function () {
    const list = document.querySelector("[data-teaser-list]");
    if (!list || typeof BHOpenings === "undefined") return;

    BHOpenings.list().slice(0, 3).forEach(function (opening) {
        const item = document.createElement("li");
        item.className = "openings-teaser-item";

        const when = document.createElement("strong");
        when.textContent = BHOpenings.dayLabel(opening.date) + " · " + opening.windowLabel;
        const where = document.createElement("span");
        where.textContent = opening.area;
        item.append(when, where);

        if (opening.isDeal) {
            const deal = document.createElement("span");
            deal.className = "openings-teaser-deal";
            deal.textContent = "Save " + Math.round(opening.discount * 100) + "%";
            item.append(deal);
        }
        list.append(item);
    });
})();
