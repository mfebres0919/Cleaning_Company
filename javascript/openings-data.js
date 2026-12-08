// ==========================================================================
// Openings data: shared by the openings page and the homepage teaser.
//
// [SAMPLE] Demo data. For a real client, the owner keeps an "openings board"
// Google Sheet with these same columns; a Netlify function reads it and returns
// rows in this shape, so only BH_OPENINGS_SAMPLE needs swapping.
//
// Columns (one row per opening):
//   id         unique id
//   dayOffset  days from today (demo only; the sheet has a real date column)
//   window     morning | midday | afternoon
//   area       neighborhood or city shown to visitors (never a customer address)
//   zip        ZIP code of the area (used to match waitlist sign-ups)
//   reason     cancellation | open | nearby (a crew is already working there)
//   discount   0.15 = 15% off. Only shown when approved is true.
//   approved   the owner's yes/no for the discount
// ==========================================================================
const BH_OPENINGS_SAMPLE = [
    { id: "op-101", dayOffset: 1, window: "morning", area: "Katy", zip: "77494", reason: "cancellation", discount: 0, approved: false },
    { id: "op-102", dayOffset: 1, window: "afternoon", area: "Sugar Land", zip: "77479", reason: "nearby", discount: 0.15, approved: true },
    { id: "op-103", dayOffset: 2, window: "midday", area: "Houston Heights", zip: "77008", reason: "open", discount: 0, approved: false },
    { id: "op-104", dayOffset: 3, window: "morning", area: "Pearland", zip: "77584", reason: "cancellation", discount: 0.1, approved: true },
    { id: "op-105", dayOffset: 3, window: "afternoon", area: "Bellaire", zip: "77401", reason: "nearby", discount: 0.15, approved: true },
    { id: "op-106", dayOffset: 4, window: "midday", area: "Cypress", zip: "77429", reason: "open", discount: 0, approved: false },
    { id: "op-107", dayOffset: 5, window: "morning", area: "The Woodlands", zip: "77380", reason: "nearby", discount: 0.2, approved: false },
    { id: "op-108", dayOffset: 6, window: "afternoon", area: "Katy", zip: "77494", reason: "cancellation", discount: 0, approved: false },
    { id: "op-109", dayOffset: 8, window: "morning", area: "Spring", zip: "77379", reason: "open", discount: 0, approved: false },
    { id: "op-110", dayOffset: 9, window: "midday", area: "Sugar Land", zip: "77479", reason: "nearby", discount: 0.15, approved: true },
    { id: "op-111", dayOffset: 10, window: "afternoon", area: "Houston Heights", zip: "77008", reason: "cancellation", discount: 0, approved: false },
    { id: "op-112", dayOffset: 12, window: "morning", area: "Pearland", zip: "77584", reason: "open", discount: 0, approved: false }
];

const BHOpenings = (function () {
    const windows = {
        morning: { label: "Morning", time: "8 – 11 am" },
        midday: { label: "Midday", time: "11 am – 2 pm" },
        afternoon: { label: "Afternoon", time: "2 – 6 pm" }
    };
    const reasons = {
        cancellation: "Just opened up",
        open: "Open slot",
        nearby: "Crew nearby"
    };

    // Open Monday to Saturday: a Sunday date moves to Monday
    function dateFor(offset) {
        const date = new Date();
        date.setHours(12, 0, 0, 0);
        date.setDate(date.getDate() + offset);
        if (date.getDay() === 0) date.setDate(date.getDate() + 1);
        return date;
    }

    // Upcoming openings, soonest first. Discounts only count when the owner approved them.
    function list() {
        return BH_OPENINGS_SAMPLE.map(function (row) {
            const discount = row.approved ? row.discount : 0;
            return {
                id: row.id,
                date: dateFor(row.dayOffset),
                window: row.window,
                windowLabel: windows[row.window].label,
                time: windows[row.window].time,
                area: row.area,
                zip: row.zip,
                reason: row.reason,
                reasonLabel: reasons[row.reason],
                discount: discount,
                isDeal: discount > 0
            };
        }).sort(function (a, b) {
            return a.date - b.date || Object.keys(windows).indexOf(a.window) - Object.keys(windows).indexOf(b.window);
        });
    }

    function dayLabel(date) {
        const today = new Date();
        today.setHours(12, 0, 0, 0);
        const days = Math.round((date - today) / 86400000);
        if (days === 1) return "Tomorrow";
        return date.toLocaleDateString("en-US", { weekday: "long" });
    }

    function dateLabel(date) {
        return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }

    return { list: list, dayLabel: dayLabel, dateLabel: dateLabel, windows: windows };
})();
