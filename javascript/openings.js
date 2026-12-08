// ==========================================================================
// Openings page (openings/): board of open slots, request dialog,
// the 2-field waitlist form. Data comes from javascript/openings-data.js.
// Forms are front end only for now (not connected to a form service).
// ==========================================================================

// ---------- Openings board ----------
(function () {
    const board = document.querySelector("[data-openings-board]");
    if (!board || typeof BHOpenings === "undefined") return;

    const filters = document.querySelector("[data-openings-filters]");
    const count = document.querySelector("[data-openings-count]");
    const dialog = document.querySelector("[data-claim-dialog]");
    const openings = BHOpenings.list();
    let filter = "all";

    // Filters: one horizontal row. All, Deals only | each area with its number of openings.
    const areas = Array.from(new Set(openings.map(function (o) {
        return o.area;
    }))).sort();
    const dealCount = openings.filter(function (o) {
        return o.isDeal;
    }).length;
    const filterItems = [
        { key: "all", label: "All", count: openings.length },
        { key: "deals", label: "Deals only", badge: "%", count: dealCount },
        { divider: true }
    ].concat(areas.map(function (area) {
        return {
            key: area,
            label: area,
            count: openings.filter(function (o) {
                return o.area === area;
            }).length
        };
    }));

    const track = document.createElement("div");
    track.className = "openings-filters-track";

    filterItems.forEach(function (item) {
        if (item.divider) {
            const line = document.createElement("span");
            line.className = "openings-filters-divider";
            line.setAttribute("aria-hidden", "true");
            track.append(line);
            return;
        }
        const button = document.createElement("button");
        const isFirst = item.key === "all";
        button.type = "button";
        button.className = "openings-filter" + (isFirst ? " is-active" : "");
        button.dataset.filter = item.key;
        button.setAttribute("aria-pressed", String(isFirst));
        if (item.badge) {
            const badge = document.createElement("span");
            badge.className = "openings-filter-badge";
            badge.setAttribute("aria-hidden", "true");
            badge.textContent = item.badge;
            button.append(badge);
        }
        button.append(document.createTextNode(item.label));
        const count = document.createElement("span");
        count.className = "openings-filter-count";
        count.textContent = item.count;
        const countText = document.createElement("span");
        countText.className = "visually-hidden";
        countText.textContent = item.count === 1 ? " opening" : " openings";
        count.append(countText);
        button.append(count);

        button.addEventListener("click", function () {
            filter = item.key;
            track.querySelectorAll(".openings-filter").forEach(function (other) {
                const isActive = other === button;
                other.classList.toggle("is-active", isActive);
                other.setAttribute("aria-pressed", String(isActive));
            });
            // Keep the chosen pill fully in view inside the scrolling row
            track.scrollTo({ left: button.offsetLeft - track.clientWidth / 2 + button.offsetWidth / 2, behavior: "smooth" });
            render();
        });
        track.append(button);
    });
    filters.append(track);
    filters.hidden = false;

    // Fade whichever edge has more pills hidden past it
    function updateEdges() {
        const max = track.scrollWidth - track.clientWidth;
        filters.classList.toggle("fade-start", track.scrollLeft > 4);
        filters.classList.toggle("fade-end", track.scrollLeft < max - 4);
    }
    track.addEventListener("scroll", updateEdges, { passive: true });
    window.addEventListener("resize", updateEdges);
    updateEdges();

    function matches(opening) {
        if (filter === "all") return true;
        if (filter === "deals") return opening.isDeal;
        return opening.area === filter;
    }

    // ---------- Helpers ----------
    const WINDOWS = ["morning", "midday", "afternoon"];
    const dayKey = function (date) {
        return date.toDateString();
    };
    const today = new Date();
    today.setHours(12, 0, 0, 0);

    function percent(opening) {
        return Math.round(opening.discount * 100) + "%";
    }

    function slotLabel(opening) {
        return BHOpenings.dayLabel(opening.date) + ", " +
            opening.date.toLocaleDateString("en-US", { month: "long", day: "numeric" }) + ", " +
            opening.windowLabel + " " + opening.time + ", " + opening.area +
            (opening.isDeal ? ", save " + percent(opening) : "");
    }

    // ---------- Spotlight: next available + best deal ----------
    const spotlight = document.createElement("div");
    spotlight.className = "spotlight";

    function spotlightCard(opening, kind) {
        const cardEl = document.createElement("article");
        cardEl.className = "spotlight-card spotlight-card-" + kind;
        const kicker = document.createElement("p");
        kicker.className = "spotlight-kicker";
        kicker.textContent = kind === "next" ? "Next available" : "Best deal";

        const when = document.createElement("h3");
        when.className = "spotlight-when";
        when.textContent = BHOpenings.dayLabel(opening.date) + " · " + opening.time;

        const meta = document.createElement("p");
        meta.className = "spotlight-meta";
        meta.textContent = BHOpenings.dateLabel(opening.date) + " · " + opening.windowLabel + " · " + opening.area;

        const tags = document.createElement("p");
        tags.className = "opening-tags";
        const reason = document.createElement("span");
        reason.className = "opening-tag opening-tag-" + opening.reason;
        reason.textContent = opening.reasonLabel;
        tags.append(reason);

        const button = document.createElement("button");
        button.type = "button";
        button.className = "button spotlight-button";
        button.innerHTML = 'Request This Slot <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 6 6-6 6M12 6l6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        button.setAttribute("aria-label", "Request " + slotLabel(opening));
        button.addEventListener("click", function () {
            openClaim(opening, button);
        });

        cardEl.append(kicker, when, meta, tags, button);
        if (opening.isDeal) {
            const stamp = document.createElement("span");
            stamp.className = "deal-stamp";
            stamp.setAttribute("aria-hidden", "true");
            stamp.textContent = "−" + percent(opening);
            cardEl.append(stamp);
        }
        return cardEl;
    }

    function renderSpotlight(shown) {
        spotlight.replaceChildren();
        if (!shown.length) return;
        const next = shown[0];
        spotlight.append(spotlightCard(next, "next"));
        const deals = shown.filter(function (o) {
            return o.isDeal;
        });
        if (deals.length) {
            const best = deals.slice().sort(function (x, y) {
                return y.discount - x.discount || x.date - y.date;
            })[0];
            if (best !== next) spotlight.append(spotlightCard(best, "deal"));
        }
    }

    // ---------- Schedule board: Mon-Sat x morning / midday / afternoon ----------
    const schedule = document.createElement("div");
    schedule.className = "schedule";
    board.replaceChildren(spotlight, schedule);

    const firstMonday = new Date(today);
    firstMonday.setDate(firstMonday.getDate() - ((firstMonday.getDay() + 6) % 7));
    const lastDate = openings.length ? openings[openings.length - 1].date : today;
    const weekCount = Math.max(1, Math.floor((lastDate - firstMonday) / (7 * 86400000)) + 1);
    let week = 0;

    function weekDays(index) {
        const days = [];
        for (let i = 0; i < 6; i += 1) {
            const d = new Date(firstMonday);
            d.setDate(d.getDate() + index * 7 + i);
            days.push(d);
        }
        return days;
    }

    function weekOf(date) {
        return Math.floor((date - firstMonday) / (7 * 86400000));
    }

    function renderSchedule() {
        const days = weekDays(week);
        const bySlot = {};
        openings.forEach(function (opening) {
            bySlot[dayKey(opening.date) + "|" + opening.window] = opening;
        });

        schedule.replaceChildren();

        // Week switcher
        const head = document.createElement("div");
        head.className = "schedule-head";
        const prev = document.createElement("button");
        prev.type = "button";
        prev.className = "schedule-arrow";
        prev.setAttribute("aria-label", "Previous week");
        prev.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        prev.disabled = week === 0;
        prev.addEventListener("click", function () {
            week -= 1;
            renderSchedule();
            schedule.querySelector(".schedule-arrow:not(:disabled)").focus();
        });
        const next = prev.cloneNode(true);
        next.setAttribute("aria-label", "Next week");
        next.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        next.disabled = week >= weekCount - 1;
        next.addEventListener("click", function () {
            week += 1;
            renderSchedule();
            const arrows = schedule.querySelectorAll(".schedule-arrow:not(:disabled)");
            arrows[arrows.length - 1].focus();
        });
        const label = document.createElement("p");
        label.className = "schedule-week";
        label.setAttribute("aria-live", "polite");
        label.innerHTML = "<strong></strong> <span></span>";
        label.firstChild.textContent = week === 0 ? "This week" : week === 1 ? "Next week" : "In " + week + " weeks";
        label.lastChild.textContent = BHOpenings.dateLabel(days[0]) + " – " + BHOpenings.dateLabel(days[5]);
        const legend = document.createElement("ul");
        legend.className = "schedule-legend";
        legend.setAttribute("aria-hidden", "true");
        legend.innerHTML = '<li><span class="legend-swatch is-open"></span>Open</li><li><span class="legend-swatch is-deal"></span>Deal</li><li><span class="legend-swatch is-booked"></span>Booked</li>';
        head.append(prev, label, next, legend);

        // Grid: corner + time labels first, then each day (header + 3 slots).
        // Desktop flows it in columns (days across); phones flow it in rows (days down).
        const grid = document.createElement("div");
        grid.className = "schedule-grid";
        const corner = document.createElement("span");
        corner.className = "schedule-corner";
        corner.setAttribute("aria-hidden", "true");
        grid.append(corner);
        WINDOWS.forEach(function (key) {
            const rowLabel = document.createElement("span");
            rowLabel.className = "schedule-label";
            rowLabel.setAttribute("aria-hidden", "true");
            rowLabel.innerHTML = "<strong></strong><small></small>";
            rowLabel.firstChild.textContent = BHOpenings.windows[key].label;
            rowLabel.lastChild.textContent = BHOpenings.windows[key].time;
            grid.append(rowLabel);
        });

        days.forEach(function (date) {
            const isToday = dayKey(date) === dayKey(today);
            const dayHead = document.createElement("span");
            dayHead.className = "schedule-day" + (isToday ? " is-today" : "");
            dayHead.setAttribute("aria-hidden", "true");
            dayHead.innerHTML = "<small></small><strong></strong>";
            dayHead.firstChild.textContent = date.toLocaleDateString("en-US", { weekday: "short" });
            dayHead.lastChild.textContent = date.getDate();
            grid.append(dayHead);

            WINDOWS.forEach(function (key) {
                const opening = bySlot[dayKey(date) + "|" + key];
                const isPast = date < today && !isToday;
                let cell;
                if (opening) {
                    cell = document.createElement("button");
                    cell.type = "button";
                    cell.className = "slot is-open" + (opening.isDeal ? " is-deal" : "") + (matches(opening) ? "" : " is-dimmed");
                    cell.setAttribute("aria-label", "Request " + slotLabel(opening));
                    cell.innerHTML = '<span class="slot-status">Open</span><span class="slot-area"></span>';
                    cell.lastChild.textContent = opening.area;
                    if (opening.isDeal) {
                        const stamp = document.createElement("span");
                        stamp.className = "deal-stamp deal-stamp-small";
                        stamp.textContent = "−" + percent(opening);
                        cell.append(stamp);
                    }
                    cell.addEventListener("click", function () {
                        openClaim(opening, cell);
                    });
                } else {
                    cell = document.createElement("span");
                    cell.className = "slot " + (isPast ? "is-past" : "is-booked");
                    cell.setAttribute("aria-hidden", "true");
                    cell.textContent = isPast ? "" : "Booked";
                }
                grid.append(cell);
            });
        });

        schedule.append(head, grid);
    }

    function render() {
        const shown = openings.filter(matches);
        // Show the week with the first matching opening if this week has none
        if (shown.length && !shown.some(function (o) {
            return weekOf(o.date) === week;
        })) {
            week = Math.min(weekCount - 1, Math.max(0, weekOf(shown[0].date)));
        }
        renderSpotlight(shown);
        renderSchedule();

        const deals = shown.filter(function (o) {
            return o.isDeal;
        }).length;
        count.textContent = shown.length + " opening" + (shown.length === 1 ? "" : "s") +
            (deals ? " · " + deals + " deal" + (deals === 1 ? "" : "s") : "");
        if (!shown.length) {
            const empty = document.createElement("p");
            empty.className = "openings-empty";
            empty.innerHTML = 'No openings match right now. <a class="text-link" href="#waitlist">Join the waitlist</a> and we&rsquo;ll text you when one opens.';
            spotlight.append(empty);
        }
    }

    // ---------- Request dialog ----------
    let returnFocus = null;

    function openClaim(opening, trigger) {
        returnFocus = trigger;
        dialog.querySelector("[data-claim-title]").textContent =
            BHOpenings.dayLabel(opening.date) + ", " + BHOpenings.dateLabel(opening.date) + " · " + opening.windowLabel;
        dialog.querySelector("[data-claim-meta]").textContent = opening.time + " in " + opening.area +
            (opening.isDeal ? " · Save " + Math.round(opening.discount * 100) + "% (crew nearby)" : "");
        dialog.querySelector("[data-claim-id]").value = opening.id;

        // Fresh form each time; reuse anything already typed on this page (WCAG 3.3.7 Redundant Entry)
        const form = dialog.querySelector("form");
        const visitor = window.BHVisitor || {};
        ["name", "phone"].forEach(function (field) {
            if (visitor[field] && !form.elements[field].value) form.elements[field].value = visitor[field];
        });
        form.hidden = false;
        dialog.querySelector("[data-form-success]").hidden = true;
        if (window.lenis) window.lenis.stop();
        dialog.showModal();
        form.querySelector("input:not([type=hidden])").focus();
    }

    function closeClaim() {
        dialog.close();
    }

    dialog.addEventListener("close", function () {
        if (window.lenis) window.lenis.start();
        if (returnFocus) returnFocus.focus();
    });
    dialog.querySelectorAll("[data-claim-close]").forEach(function (button) {
        button.addEventListener("click", closeClaim);
    });
    // Click on the dimmed backdrop closes it
    dialog.addEventListener("click", function (event) {
        if (event.target === dialog) closeClaim();
    });

    render();
})();

// ---------- Forms: field checks + thank-you message ----------
(function () {
    const forms = document.querySelectorAll("[data-openings-form]");

    function digits(value) {
        return value.replace(/\D/g, "").length;
    }

    forms.forEach(function (form) {
        const errorBox = form.querySelector("[data-form-error]");
        const success = form.parentElement.querySelector("[data-form-success]");

        function clearError() {
            errorBox.textContent = "";
            form.querySelectorAll('[aria-invalid="true"]').forEach(function (field) {
                field.removeAttribute("aria-invalid");
                field.removeAttribute("aria-describedby");
            });
        }

        function fail(field, message) {
            if (!errorBox.id) errorBox.id = "error-" + form.dataset.openingsForm;
            errorBox.textContent = message;
            field.setAttribute("aria-invalid", "true");
            field.setAttribute("aria-describedby", errorBox.id);
            field.focus();
        }

        form.addEventListener("input", clearError);
        form.addEventListener("change", clearError);

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            clearError();

            const fields = Array.from(form.querySelectorAll("[required]"));
            for (const field of fields) {
                const phoneShort = field.type === "tel" && digits(field.value) < 10;
                if (!field.checkValidity() || phoneShort) {
                    const target = field.type === "radio" ? form.querySelector('input[name="' + field.name + '"]') : field;
                    fail(target, field.dataset.error || "Please fill in this field.");
                    return;
                }
            }

            // Checkbox groups that need at least one choice (waitlist days and times)
            for (const group of form.querySelectorAll("[data-require-one]")) {
                if (!group.querySelector("input:checked")) {
                    fail(group.querySelector("input"), group.dataset.requireOne);
                    return;
                }
            }

            if (form.elements["company-website"] && form.elements["company-website"].value) return; // bot

            // Remember name / phone so the request dialog doesn't ask again
            window.BHVisitor = window.BHVisitor || {};
            ["name", "phone"].forEach(function (field) {
                if (form.elements[field] && form.elements[field].value.trim()) window.BHVisitor[field] = form.elements[field].value.trim();
            });

            const detail = success.querySelector("[data-success-detail]");
            if (detail && form.elements.zip) {
                detail.textContent = "We\u2019ll text " + form.elements.phone.value.trim() +
                    " as soon as a slot opens near " + form.elements.zip.value.trim() + ".";
            }

            // TODO: send to the form service / Google Sheet once connected.
            form.hidden = true;
            success.hidden = false;
            success.querySelector("[tabindex='-1']").focus();
        });
    });
})();
