// ==========================================================================
// Package builder (build-your-clean/): live price range + downloadable PDF
// Prices come from javascript/pricing.js (shared with the homepage quiz).
// ==========================================================================
(function () {
    const form = document.querySelector("[data-builder]");
    if (!form || typeof BHPricing === "undefined") return;

    const settings = BHPricing.settings;
    const labels = BHPricing.labels;
    const summary = document.querySelector(".builder-summary");
    const priceLabel = summary.querySelector("[data-price-label]");
    const priceText = summary.querySelector("[data-price]");
    const priceNote = summary.querySelector("[data-price-note]");
    const lineList = summary.querySelector("[data-lines]");
    const bookLink = summary.querySelector("[data-book]");
    const downloadButton = summary.querySelector("[data-download]");
    const downloadStatus = summary.querySelector("[data-download-status]");
    const nameInput = summary.querySelector("#builder-name");
    const bar = document.querySelector("[data-builder-bar]");
    const barPrice = document.querySelector("[data-bar-price]");

    const counts = { bedrooms: 2, bathrooms: 2 };
    const limits = { bedrooms: [0, 6], bathrooms: [1, 5] };
    let latest = null;

    function money(value) {
        return "$" + Math.abs(value).toLocaleString("en-US");
    }

    function checkedValue(name) {
        const input = form.querySelector('input[name="' + name + '"]:checked');
        return input ? input.value : null;
    }

    function answers() {
        return {
            service: checkedValue("service"),
            bedrooms: counts.bedrooms,
            bathrooms: counts.bathrooms,
            size: checkedValue("size"),
            condition: checkedValue("condition"),
            pets: checkedValue("pets") === "yes",
            frequency: checkedValue("frequency") || "once",
            extras: Array.from(form.querySelectorAll('input[name="extras"]:checked')).map(function (box) {
                return box.value;
            })
        };
    }

    // ---------- Steppers ----------
    function bedroomText(value) {
        return value === 0 ? "Studio" : String(value);
    }

    function bathroomText(value) {
        return value >= limits.bathrooms[1] ? value + "+" : String(value);
    }

    function renderCounts() {
        form.querySelector('[data-value-for="bedrooms"]').textContent =
            counts.bedrooms >= limits.bedrooms[1] ? counts.bedrooms + "+" : bedroomText(counts.bedrooms);
        form.querySelector('[data-value-for="bathrooms"]').textContent = bathroomText(counts.bathrooms);
        form.querySelectorAll("[data-step-for]").forEach(function (button) {
            const name = button.dataset.stepFor;
            const step = parseFloat(button.dataset.step);
            button.disabled = step < 0 ? counts[name] <= limits[name][0] : counts[name] >= limits[name][1];
        });
    }

    form.querySelectorAll("[data-step-for]").forEach(function (button) {
        button.addEventListener("click", function () {
            const name = button.dataset.stepFor;
            const range = limits[name];
            counts[name] = Math.min(range[1], Math.max(range[0], counts[name] + parseFloat(button.dataset.step)));
            renderCounts();
            update();
        });
    });

    // ---------- Show / hide cards for the chosen service ----------
    function syncCards(a) {
        const service = settings.services[a.service];
        const isOffice = a.service === "office";
        form.querySelectorAll("[data-home-only]").forEach(function (el) {
            el.hidden = isOffice;
        });
        form.querySelectorAll("[data-recurring-only]").forEach(function (el) {
            el.hidden = !(service && service.recurring);
        });
        // Renumber the visible cards 1, 2, 3...
        let number = 0;
        form.querySelectorAll(".builder-card").forEach(function (card) {
            if (card.hidden) return;
            number += 1;
            card.querySelector(".builder-step").textContent = number;
        });
    }

    // ---------- Summary ----------
    function sizeSummary(a) {
        if (a.service === "office") return labels.sizes[a.size];
        return bedroomText(a.bedrooms) + (a.bedrooms ? " bed" : "") + ", " + a.bathrooms + " bath, " + labels.sizes[a.size];
    }

    function update() {
        const a = answers();
        syncCards(a);
        const estimate = BHPricing.calculate(a);
        latest = { answers: a, estimate: estimate };

        lineList.replaceChildren();
        if (estimate) {
            priceLabel.textContent = estimate.recurring ? "Estimated price per visit" : "Estimated price";
            priceText.textContent = money(estimate.low) + " – " + money(estimate.high);
            priceNote.textContent = estimate.discount
                ? "Includes your " + Math.round(estimate.discount * 100) + "% recurring savings."
                : "For " + sizeSummary(a) + ".";
            barPrice.textContent = priceText.textContent;

            estimate.lines.forEach(function (line) {
                const item = document.createElement("li");
                if (line.saving) item.className = "is-saving";
                const name = document.createElement("span");
                name.textContent = line.label;
                const amount = document.createElement("span");
                amount.textContent = (line.amount < 0 ? "−" : "") + money(line.amount);
                item.append(name, amount);
                lineList.append(item);
            });
            const total = document.createElement("li");
            total.className = "is-total";
            total.innerHTML = "<span>Expected price</span><span></span>";
            total.lastChild.textContent = money(estimate.expected);
            lineList.append(total);
        } else {
            priceLabel.textContent = "Your estimate";
            priceText.textContent = "Custom quote";
            priceNote.textContent = "Spaces this size get a personal walkthrough quote at your consultation.";
            barPrice.textContent = "Custom quote";
            const item = document.createElement("li");
            item.innerHTML = "<span>We’ll price this one in person.</span>";
            lineList.append(item);
        }

        bookLink.href = "../?service=" + encodeURIComponent(a.service) + "#estimate";
        downloadStatus.textContent = "";
    }

    form.addEventListener("change", update);
    form.addEventListener("submit", function (event) {
        event.preventDefault();
    });

    // ---------- PDF download (jsPDF loads only when someone clicks) ----------
    function loadPdfLibrary() {
        return new Promise(function (resolve, reject) {
            if (window.jspdf) {
                resolve(window.jspdf);
                return;
            }
            const script = document.createElement("script");
            script.src = "../javascript/vendor/jspdf.umd.min.js";
            script.onload = function () {
                resolve(window.jspdf);
            };
            script.onerror = reject;
            document.head.append(script);
        });
    }

    function referenceNumber() {
        const now = new Date();
        const pad = function (n) {
            return String(n).padStart(2, "0");
        };
        return "BH-" + String(now.getFullYear()).slice(2) + pad(now.getMonth() + 1) + pad(now.getDate()) +
            "-" + Math.floor(1000 + Math.random() * 9000);
    }

    // The PDF's built-in font has no en dash or curly quotes
    function plain(text) {
        return String(text).replace(/[–—−]/g, "-").replace(/[‘’]/g, "'");
    }

    function buildPdf(jspdf) {
        const doc = new jspdf.jsPDF({ unit: "pt", format: "letter" });
        const a = latest.answers;
        const estimate = latest.estimate;
        const ref = referenceNumber();
        const today = new Date();
        const valid = new Date(today.getTime() + settings.estimateValidDays * 86400000);
        const dateText = function (d) {
            return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
        };
        const left = 48;
        const right = 564;
        let y;

        // Header band
        doc.setFillColor(11, 42, 111);
        doc.rect(0, 0, 612, 100, "F");
        doc.setFillColor(58, 160, 255);
        doc.rect(0, 100, 612, 4, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.text("Bright Haven Cleaning", left, 50);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(11);
        doc.text("Preliminary Cleaning Estimate", left, 72);
        doc.setFontSize(10);
        doc.text("Estimate " + ref, right, 50, { align: "right" });
        doc.text(dateText(today), right, 66, { align: "right" });

        y = 140;
        doc.setTextColor(11, 20, 38);
        const name = nameInput.value.trim();
        if (name) {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.text("Prepared for: " + plain(name), left, y);
            y += 24;
        }

        // Price box
        doc.setFillColor(234, 243, 254);
        doc.roundedRect(left, y, right - left, 96, 10, 10, "F");
        doc.setTextColor(29, 95, 209);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text((estimate && estimate.recurring ? "ESTIMATED PRICE PER VISIT" : "ESTIMATED PRICE"), left + 20, y + 26);
        doc.setTextColor(11, 20, 38);
        doc.setFontSize(30);
        doc.text(estimate ? money(estimate.low) + " - " + money(estimate.high) : "Custom quote", left + 20, y + 62);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(75, 86, 114);
        doc.text(plain(priceNote.textContent), left + 20, y + 82);
        y += 130;

        // Package details
        function heading(text) {
            doc.setTextColor(11, 42, 111);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(13);
            doc.text(text, left, y);
            doc.setDrawColor(207, 227, 251);
            doc.setLineWidth(1);
            doc.line(left, y + 8, right, y + 8);
            y += 28;
        }

        function row(label, value, options) {
            const opts = options || {};
            doc.setFont("helvetica", opts.bold ? "bold" : "normal");
            doc.setFontSize(opts.size || 11);
            doc.setTextColor(75, 86, 114);
            if (opts.bold) doc.setTextColor(11, 20, 38);
            doc.text(plain(label), left, y);
            if (opts.color) doc.setTextColor(opts.color[0], opts.color[1], opts.color[2]);
            else doc.setTextColor(11, 20, 38);
            doc.text(plain(value), right, y, { align: "right" });
            y += opts.gap || 20;
        }

        heading("Your package");
        row("Service", labels.services[a.service]);
        if (a.service !== "office") row("Bedrooms / bathrooms", bedroomText(a.bedrooms) + " / " + a.bathrooms);
        row("Square footage", labels.sizes[a.size]);
        row("Condition", labels.conditions[a.condition]);
        row("Pets", a.pets ? "Yes" : "No");
        if (settings.services[a.service].recurring) row("How often", labels.frequencies[a.frequency]);
        if (a.extras.length) row("Extras", a.extras.length + " added (listed below)");
        y += 14;

        heading("Price breakdown");
        if (estimate) {
            estimate.lines.forEach(function (line) {
                row(line.label, (line.amount < 0 ? "-" : "") + money(line.amount), line.saving ? { color: [19, 122, 67] } : null);
            });
            doc.setDrawColor(207, 227, 251);
            doc.line(left, y - 8, right, y - 8);
            y += 6;
            row("Expected price", money(estimate.expected), { bold: true });
            row("Estimated range", money(estimate.low) + " - " + money(estimate.high), { bold: true, size: 12 });
        } else {
            row("Custom quote", "Priced at your consultation");
        }
        y += 20;

        // Bring-it-along note
        doc.setFillColor(11, 42, 111);
        doc.roundedRect(left, y, right - left, 86, 10, 10, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text("Bring this estimate to your consultation.", left + 20, y + 28);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        const note = "This is a preliminary range based on your answers. Your final price is confirmed after we see your space. " +
            "Valid until " + dateText(valid) + ".";
        doc.text(doc.splitTextToSize(note, right - left - 40), left + 20, y + 48);

        // Footer
        doc.setTextColor(75, 86, 114);
        doc.setFontSize(10);
        doc.text("Bright Haven Cleaning  |  (555) 010-7788  |  hello@brighthavencleaning.com", 306, 760, { align: "center" });

        doc.save("bright-haven-estimate-" + ref + ".pdf");
        return ref;
    }

    downloadButton.addEventListener("click", function () {
        downloadButton.disabled = true;
        downloadStatus.textContent = "Preparing your estimate…";
        loadPdfLibrary()
            .then(function (jspdf) {
                const ref = buildPdf(jspdf);
                downloadStatus.textContent = "Downloaded estimate " + ref + ". Bring it to your consultation.";
            })
            .catch(function () {
                downloadStatus.textContent = "Sorry, the download didn’t work. Please try again or call us at (555) 010-7788.";
            })
            .finally(function () {
                downloadButton.disabled = false;
            });
    });

    // ---------- Phone price bar: shows while the estimate card is off screen ----------
    if (bar && "IntersectionObserver" in window) {
        const wide = window.matchMedia("(min-width: 64rem)");
        let summaryVisible = false;
        function syncBar() {
            const show = !wide.matches && !summaryVisible;
            bar.classList.toggle("is-visible", show);
            document.body.classList.toggle("has-mobile-bar", show);
        }
        new IntersectionObserver(function (entries) {
            summaryVisible = entries[0].isIntersecting;
            syncBar();
        }).observe(summary);
        wide.addEventListener("change", syncBar);
    }

    // ---------- Start ----------
    // Extra prices and recurring savings come from pricing.js
    form.querySelectorAll("[data-extra-price]").forEach(function (label) {
        label.textContent = "+$" + settings.extras[label.dataset.extraPrice];
    });
    form.querySelectorAll("[data-discount]").forEach(function (label) {
        const discount = settings.frequencyDiscount[label.dataset.discount];
        if (discount) label.textContent = "Save " + Math.round(discount * 100) + "% every visit";
    });

    // ?service=deep (from a service card on the homepage) pre-selects that service
    const urlService = new URLSearchParams(window.location.search).get("service");
    if (urlService) {
        const option = form.querySelector('input[name="service"][value="' + urlService.replace(/[^a-z]/g, "") + '"]');
        if (option) option.checked = true;
    }

    renderCounts();
    update();
})();
