// ==========================================================================
// Bright Haven pricing: shared by the estimate quiz (homepage) and the
// package builder (build-your-clean/). Change prices here only.
// ==========================================================================

// --------------------------------------------------------------------------
// ESTIMATE SETTINGS: the business owner edits these numbers.
// [SAMPLE] Every price below is demo data. Replace with the client's real
// pricing before launch.
// --------------------------------------------------------------------------
const ESTIMATE_SETTINGS = {
    // ZIP codes we serve: any ZIP that starts with one of these.
    // Keep in sync with the service area shown on the map and in the FAQ (index.html).
    serviceZipPrefixes: ["770", "772", "773", "774", "775"],

    // Home cleaning: base price + price per bedroom + price per bathroom.
    // recurring: true means "How often?" is asked and discounts apply.
    services: {
        standard: { base: 90, perBedroom: 20, perBathroom: 25, recurring: true },
        deep: { base: 150, perBedroom: 30, perBathroom: 40, recurring: false },
        move: { base: 180, perBedroom: 35, perBathroom: 45, recurring: false },
        construction: { base: 250, perBedroom: 45, perBathroom: 55, recurring: false },
        // Offices are priced by size only. null = "we'll send a custom quote".
        office: { bySize: { xs: 140, s: 210, m: 290, l: 370, xl: null, unsure: null }, recurring: true }
    },

    // Square footage adjusts the home price up or down.
    sizeMultiplier: { xs: 0.9, s: 1, m: 1.2, l: 1.4, xl: 1.65, unsure: 1 },

    // How the space looks right now.
    conditionMultiplier: { tidy: 1, livedin: 1.1, needslove: 1.25, awhile: 1.45 },

    petFee: 15,

    // Recurring discount, taken off the cleaning price (not the extras).
    frequencyDiscount: { once: 0, monthly: 0.1, biweekly: 0.15, weekly: 0.2 },

    // Extras, added to every visit.
    extras: { oven: 35, fridge: 35, cabinets: 40, windows: 40, baseboards: 30, laundry: 25 },

    // The range shown is the calculated price x these numbers, rounded to roundTo.
    rangeLow: 0.9,
    rangeHigh: 1.15,
    roundTo: 5,

    // How long a downloaded estimate is good for, in days (builder PDF).
    estimateValidDays: 30,

    // Photo upload limits (Netlify Forms allows 8 MB per submission).
    maxPhotos: 6,
    maxPhotoMegabytes: 8
};

// Names shown on screen and in the PDF
const ESTIMATE_LABELS = {
    services: {
        standard: "Standard Cleaning",
        deep: "Deep Cleaning",
        move: "Move-In / Move-Out",
        construction: "Post-Construction",
        office: "Office & Commercial"
    },
    sizes: {
        xs: "Under 1,000 sq ft",
        s: "1,000 – 2,000 sq ft",
        m: "2,000 – 3,000 sq ft",
        l: "3,000 – 4,000 sq ft",
        xl: "4,000+ sq ft",
        unsure: "Size not sure"
    },
    conditions: {
        tidy: "Pretty tidy",
        livedin: "Lived-in",
        needslove: "Needs some love",
        awhile: "It's been a while"
    },
    frequencies: {
        once: "One time",
        monthly: "Every 4 weeks",
        biweekly: "Every 2 weeks",
        weekly: "Weekly"
    },
    extras: {
        oven: "Inside the oven",
        fridge: "Inside the fridge",
        cabinets: "Inside cabinets",
        windows: "Interior windows",
        baseboards: "Baseboards",
        laundry: "Laundry & folding"
    }
};

const BHPricing = (function () {
    const settings = ESTIMATE_SETTINGS;

    function roundPrice(value) {
        return Math.round(value / settings.roundTo) * settings.roundTo;
    }

    // answers: { service, bedrooms, bathrooms, size, condition, pets, frequency, extras: [] }
    // Returns null when the space needs a custom quote.
    function calculate(a) {
        const service = settings.services[a.service];
        if (!service) return null;

        const lines = [];
        let cleaning;

        if (a.service === "office") {
            cleaning = service.bySize[a.size];
            if (cleaning == null) return null;
            lines.push({ label: ESTIMATE_LABELS.services.office, amount: cleaning });
        } else {
            cleaning = (service.base + service.perBedroom * a.bedrooms + service.perBathroom * a.bathrooms) *
                (settings.sizeMultiplier[a.size] || 1);
            lines.push({ label: ESTIMATE_LABELS.services[a.service], amount: cleaning });
        }

        const conditionFactor = settings.conditionMultiplier[a.condition] || 1;
        if (conditionFactor !== 1) {
            lines.push({ label: "Condition: " + ESTIMATE_LABELS.conditions[a.condition], amount: cleaning * (conditionFactor - 1) });
        }
        let price = cleaning * conditionFactor;

        if (a.pets) {
            lines.push({ label: "Pet hair care", amount: settings.petFee });
            price += settings.petFee;
        }

        const recurring = Boolean(service.recurring && a.frequency && a.frequency !== "once");
        const discount = service.recurring ? settings.frequencyDiscount[a.frequency] || 0 : 0;
        if (discount) {
            lines.push({ label: "Recurring savings (" + Math.round(discount * 100) + "%)", amount: -price * discount, saving: true });
            price *= 1 - discount;
        }

        (a.extras || []).forEach(function (key) {
            const extra = settings.extras[key] || 0;
            lines.push({ label: ESTIMATE_LABELS.extras[key], amount: extra });
            price += extra;
        });

        return {
            low: roundPrice(price * settings.rangeLow),
            high: roundPrice(price * settings.rangeHigh),
            expected: roundPrice(price),
            discount: discount,
            recurring: recurring,
            lines: lines.map(function (line) {
                return { label: line.label, amount: Math.round(line.amount), saving: Boolean(line.saving) };
            })
        };
    }

    return { settings: settings, labels: ESTIMATE_LABELS, calculate: calculate };
})();
