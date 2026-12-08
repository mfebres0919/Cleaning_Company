// ==========================================================================
// Instant estimate quiz (hero card)
// ==========================================================================

// Prices and settings live in javascript/pricing.js (shared with the package builder).

(function () {
    const form = document.querySelector(".quiz");
    if (!form) return;

    const settings = BHPricing.settings;
    const card = form.closest(".hero-form-card");
    const steps = Array.from(form.querySelectorAll(".quiz-step"));
    const progress = card.querySelector("[data-quiz-progress]");
    const progressFill = card.querySelector("[data-quiz-fill]");
    const progressCurrent = card.querySelector("[data-quiz-current]");
    const progressTotal = card.querySelector("[data-quiz-total]");
    const backButton = form.querySelector("[data-quiz-back]");
    const nextButton = form.querySelector("[data-quiz-next]");
    const submitButton = form.querySelector("[data-quiz-submit]");
    const errorBox = form.querySelector("#quiz-error");
    const zipResult = form.querySelector("[data-zip-result]");
    const result = card.querySelector("[data-quiz-result]");

    let current = 0;

    // ---------- Reading answers ----------
    function checked(name) {
        return form.querySelector('input[name="' + name + '"]:checked:not(:disabled)');
    }

    function answers() {
        const service = checked("service");
        const bedrooms = checked("bedrooms");
        const bathrooms = checked("bathrooms");
        const size = checked("square-feet");
        const condition = checked("condition");
        const frequency = checked("frequency");
        const pets = checked("pets");

        return {
            service: service ? service.dataset.key : null,
            bedrooms: bedrooms ? parseFloat(bedrooms.dataset.count) : 0,
            bathrooms: bathrooms ? parseFloat(bathrooms.dataset.count) : 0,
            size: size ? size.dataset.key : null,
            condition: condition ? condition.dataset.key : null,
            pets: pets ? pets.dataset.key === "yes" : false,
            frequency: frequency ? frequency.dataset.key : "once",
            extras: Array.from(form.querySelectorAll('input[name="extras"]:checked:not(:disabled)')).map(function (box) {
                return box.dataset.key;
            })
        };
    }

    // ---------- Which steps apply ----------
    const stepRules = {
        frequency: function (a) {
            const service = settings.services[a.service];
            return Boolean(service && service.recurring);
        },
        extras: function (a) {
            return a.service !== "office";
        }
    };

    function applies(step) {
        const rule = stepRules[step.dataset.step];
        return rule ? rule(answers()) : true;
    }

    // Skipped steps are disabled so they are neither validated nor submitted
    function syncSteps() {
        const isOffice = answers().service === "office";
        form.querySelectorAll("[data-home-only]").forEach(function (group) {
            group.hidden = isOffice;
            group.disabled = isOffice;
        });
        steps.forEach(function (step) {
            step.disabled = !applies(step);
        });
    }

    function activeSteps() {
        return steps.filter(function (step) {
            return !step.disabled;
        });
    }

    // ---------- Showing a step ----------
    function show(index, moveFocus) {
        current = index;
        steps.forEach(function (step, i) {
            step.classList.toggle("is-active", i === index);
        });
        steps[index].scrollTop = 0;

        const active = activeSteps();
        const position = active.indexOf(steps[index]);
        const isLast = position === active.length - 1;

        progressCurrent.textContent = position + 1;
        progressTotal.textContent = active.length;
        progressFill.style.transform = "scaleX(" + (position + 1) / active.length + ")";

        backButton.hidden = position === 0;
        nextButton.hidden = isLast;
        submitButton.hidden = !isLast;
        clearError();

        if (moveFocus) {
            steps[index].querySelector(".quiz-question").focus({ preventScroll: true });
            const top = card.getBoundingClientRect().top;
            if (top < 0) card.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }

    function go(direction) {
        syncSteps();
        let index = current + direction;
        while (steps[index] && steps[index].disabled) index += direction;
        if (steps[index]) show(index, true);
    }

    // ---------- Validation ----------
    function clearError() {
        errorBox.textContent = "";
        form.querySelectorAll('[aria-invalid="true"]').forEach(function (field) {
            field.removeAttribute("aria-invalid");
            const ids = (field.getAttribute("aria-describedby") || "").replace("quiz-error", "").trim();
            if (ids) field.setAttribute("aria-describedby", ids);
            else field.removeAttribute("aria-describedby");
        });
    }

    function showError(field, message) {
        errorBox.textContent = message;
        const group = field.type === "radio"
            ? form.querySelectorAll('input[name="' + field.name + '"]')
            : [field];
        group.forEach(function (input) {
            input.setAttribute("aria-invalid", "true");
            const ids = input.getAttribute("aria-describedby");
            input.setAttribute("aria-describedby", ids ? ids + " quiz-error" : "quiz-error");
        });
        field.focus();
    }

    function digitCount(value) {
        return value.replace(/\D/g, "").length;
    }

    function zipIsServed(zip) {
        return settings.serviceZipPrefixes.some(function (prefix) {
            return zip.indexOf(prefix) === 0;
        });
    }

    function validateStep(step) {
        clearError();
        const fields = step.querySelectorAll("input, select, textarea");

        for (const field of fields) {
            if (field.disabled || field.name === "company-website") continue;

            const phoneTooShort = field.type === "tel" && field.required && digitCount(field.value) < 10;
            if (!field.checkValidity() || phoneTooShort) {
                // Radio groups: point to the first option so the message is read once
                const target = field.type === "radio"
                    ? form.querySelector('input[name="' + field.name + '"]')
                    : field;
                showError(target, target.dataset.error || field.dataset.error || "Please answer this question.");
                return false;
            }
        }

        if (step.dataset.step === "zip") {
            const zip = form.elements.zip.value.trim();
            if (!zipIsServed(zip)) {
                zipResult.classList.add("is-out");
                zipResult.textContent = "";
                showError(form.elements.zip, "Sorry, we don't serve " + zip + " yet. Call us at (555) 010-7788 and we'll see if we can make it work.");
                return false;
            }
        }
        return true;
    }

    // ---------- Price ----------
    function calculate(a) {
        return BHPricing.calculate(a);
    }

    // ---------- Result screen ----------
    function summaryItem(label, value) {
        const item = document.createElement("li");
        const term = document.createElement("span");
        term.textContent = label;
        const detail = document.createElement("strong");
        detail.textContent = value;
        item.append(term, detail);
        return item;
    }

    function showResult() {
        const a = answers();
        const estimate = calculate(a);
        const firstName = form.elements.name.value.trim().split(" ")[0];
        const photoCount = form.elements.photos.files.length;

        result.querySelector("[data-result-heading]").textContent = "Thanks, " + firstName + "! Here’s your estimate";

        const price = result.querySelector("[data-result-price]");
        const note = result.querySelector("[data-result-note]");
        const label = result.querySelector("[data-result-label]");

        if (estimate) {
            label.textContent = estimate.recurring ? "Estimated price per visit" : "Estimated price";
            price.textContent = "$" + estimate.low + " – $" + estimate.high;
            note.textContent = estimate.discount
                ? "Includes your " + Math.round(estimate.discount * 100) + "% recurring discount."
                : "Final price confirmed before we book.";
        } else {
            label.textContent = "Your estimate";
            price.textContent = "Custom quote";
            note.textContent = "Spaces this size get a personal walkthrough quote.";
        }

        const summary = result.querySelector("[data-result-summary]");
        summary.replaceChildren();
        const service = checked("service");
        const size = checked("square-feet");
        const frequency = checked("frequency");
        const date = form.elements["preferred-date"].value;
        summary.append(summaryItem("Service", service.value));
        if (a.service !== "office") {
            const beds = checked("bedrooms").value;
            summary.append(summaryItem("Size", (beds === "Studio" ? "Studio" : beds + " bed") + ", " + checked("bathrooms").value + " bath"));
        }
        summary.append(summaryItem("Square feet", size.value));
        if (frequency) summary.append(summaryItem("How often", frequency.value));
        if (a.extras.length) summary.append(summaryItem("Extras", a.extras.length + " added"));
        if (date) {
            const when = new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
            summary.append(summaryItem("Preferred day", when));
        }

        result.querySelector("[data-result-photos]").textContent = photoCount
            ? " and " + photoCount + " photo" + (photoCount > 1 ? "s" : "")
            : "";

        form.hidden = true;
        progress.hidden = true;
        card.querySelector(".hero-form-subtitle").hidden = true;
        card.querySelector(".hero-form-title").hidden = true;
        result.hidden = false;
        result.querySelector("[data-result-heading]").focus();
    }

    // ---------- Photo upload ----------
    // Photos show as thumbnails inside the dashed box. When new photos come in, a ring spins,
    // closes into a check mark, then the thumbnails pop in (instant with reduced motion).
    const photoInput = form.elements.photos;
    const upload = form.querySelector("[data-upload]");
    const uploadList = form.querySelector("[data-upload-list]");
    const addTile = uploadList.querySelector(".quiz-upload-add");
    const uploadStatus = form.querySelector("[data-upload-status]");
    const uploadProgress = form.querySelector("[data-upload-progress]");
    const progressText = form.querySelector("[data-upload-progress-text]");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let previews = [];
    let chosen = []; // every photo picked so far (the picker replaces the input's files each time)
    let timers = [];

    function setPhotos(files, animate) {
        const limit = settings.maxPhotoMegabytes * 1024 * 1024;
        const transfer = new DataTransfer();
        const before = chosen.length;
        let total = 0;
        let skipped = 0;

        files.forEach(function (file) {
            const tooMany = transfer.files.length >= settings.maxPhotos || total + file.size > limit;
            if (!file.type.startsWith("image/") || tooMany) {
                skipped += 1;
                return;
            }
            total += file.size;
            transfer.items.add(file);
        });

        photoInput.files = transfer.files;
        chosen = Array.from(transfer.files);

        const count = chosen.length;
        let message = count ? count + " photo" + (count > 1 ? "s" : "") + " added." : "No photos added.";
        if (skipped) {
            message += " " + skipped + " not added: up to " + settings.maxPhotos + " photos, " + settings.maxPhotoMegabytes + " MB total.";
        }

        const added = count > before;
        if (animate && added && !reducedMotion.matches) {
            playProgress(function () {
                renderPhotos(before);
                uploadStatus.textContent = message;
            });
        } else {
            renderPhotos(added ? before : count);
            uploadStatus.textContent = message;
        }
    }

    // Ring spins ~0.9s, then the check pops ~0.7s, then the overlay fades and thumbnails appear
    function playProgress(done) {
        timers.forEach(window.clearTimeout);
        uploadProgress.classList.remove("is-done", "is-leaving");
        progressText.textContent = "Adding photos\u2026";
        uploadProgress.hidden = false;

        timers = [
            window.setTimeout(function () {
                uploadProgress.classList.add("is-done");
                progressText.textContent = "Photos added";
            }, 900),
            window.setTimeout(function () {
                uploadProgress.classList.add("is-leaving");
                done();
            }, 1600),
            window.setTimeout(function () {
                uploadProgress.hidden = true;
                uploadProgress.classList.remove("is-done", "is-leaving");
            }, 1900)
        ];
    }

    // newFrom: index of the first new photo, so only new thumbnails get the pop-in
    function renderPhotos(newFrom) {
        previews.forEach(URL.revokeObjectURL);
        previews = [];
        uploadList.querySelectorAll(".quiz-upload-item").forEach(function (item) {
            item.remove();
        });

        chosen.forEach(function (file, index) {
            const url = URL.createObjectURL(file);
            previews.push(url);

            const item = document.createElement("li");
            item.className = "quiz-upload-item";
            if (index >= newFrom) {
                item.classList.add("is-new");
                item.style.setProperty("--i", index - newFrom);
            }

            const image = document.createElement("img");
            image.src = url;
            image.alt = "Photo " + (index + 1) + " of your space";
            image.width = 120;
            image.height = 120;
            image.decoding = "async";

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "quiz-upload-remove";
            remove.setAttribute("aria-label", "Remove photo " + (index + 1) + ", " + file.name);
            remove.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
            remove.addEventListener("click", function () {
                setPhotos(chosen.filter(function (_, i) {
                    return i !== index;
                }), false);
                photoInput.focus();
            });

            item.append(image, remove);
            uploadList.insertBefore(item, addTile);
        });

        upload.classList.toggle("has-photos", chosen.length > 0);
        upload.classList.toggle("is-full", chosen.length >= settings.maxPhotos);
    }

    photoInput.addEventListener("change", function () {
        setPhotos(chosen.concat(Array.from(photoInput.files)), true);
    });

    // Drag and drop anywhere on the box (tapping the add tile works everywhere)
    let dragDepth = 0;
    upload.addEventListener("dragenter", function (event) {
        event.preventDefault();
        dragDepth += 1;
        upload.classList.add("is-dragging");
    });
    upload.addEventListener("dragover", function (event) {
        event.preventDefault();
    });
    upload.addEventListener("dragleave", function () {
        dragDepth = Math.max(0, dragDepth - 1);
        if (!dragDepth) upload.classList.remove("is-dragging");
    });
    upload.addEventListener("drop", function (event) {
        event.preventDefault(); // stops the browser from also putting the files in the input
        dragDepth = 0;
        upload.classList.remove("is-dragging");
        setPhotos(chosen.concat(Array.from(event.dataTransfer.files)), true);
    });

    // ---------- Events ----------
    nextButton.addEventListener("click", function () {
        if (validateStep(steps[current])) go(1);
    });

    backButton.addEventListener("click", function () {
        go(-1);
    });

    // Enter in a text field moves to the next step instead of submitting early
    form.addEventListener("keydown", function (event) {
        if (event.key !== "Enter" || event.target.tagName === "TEXTAREA" || event.target.tagName === "BUTTON") return;
        if (!nextButton.hidden) {
            event.preventDefault();
            nextButton.click();
        }
    });

    form.addEventListener("change", function (event) {
        if (event.target.name === "service") syncSteps();
        if (event.target.closest('[aria-invalid="true"]') || event.target.getAttribute("aria-invalid")) clearError();
    });

    form.elements.zip.addEventListener("input", function () {
        const zip = form.elements.zip.value.replace(/\D/g, "").slice(0, 5);
        form.elements.zip.value = zip;
        zipResult.classList.remove("is-out");
        zipResult.textContent = zip.length === 5 && zipIsServed(zip) ? "Great news, we serve " + zip + "!" : "";
    });

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!validateStep(steps[current])) return;
        if (form.elements["company-website"].value) return; // bot
        // TODO: send to the form service (Netlify Forms) once it's connected.
        showResult();
    });

    // "Get a ... Quote" links elsewhere on the page pre-select that service in the quiz
    document.addEventListener("click", function (event) {
        const link = event.target.closest("[data-estimate-service]");
        if (!link) return;
        const option = form.querySelector('input[name="service"][data-key="' + link.dataset.estimateService + '"]');
        if (!option || form.hidden) return;
        option.checked = true;
        syncSteps();
        show(current, false);
    });

    // ---------- Start ----------
    // Recurring discounts and extra prices come from the settings above
    form.querySelectorAll("[data-discount]").forEach(function (label) {
        const discount = settings.frequencyDiscount[label.dataset.discount];
        if (discount) label.textContent = "Save " + Math.round(discount * 100) + "% every visit";
    });
    form.querySelectorAll("[data-extra-price]").forEach(function (label) {
        const price = settings.extras[label.dataset.extraPrice];
        if (price) label.textContent = "+$" + price;
    });

    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    form.elements["preferred-date"].min = today.toISOString().slice(0, 10);

    // ?service=deep (from the package builder or a service link) pre-selects that service
    const urlService = new URLSearchParams(window.location.search).get("service");
    if (urlService) {
        const option = form.querySelector('input[name="service"][data-key="' + urlService.replace(/[^a-z]/g, "") + '"]');
        if (option) option.checked = true;
    }

    form.noValidate = true;
    form.classList.add("is-enhanced");
    card.classList.add("is-quiz");
    progress.hidden = false;
    nextButton.hidden = false;
    syncSteps();
    show(0, false);
})();
