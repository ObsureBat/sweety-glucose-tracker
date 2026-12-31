export const slots = ["Morning (fasting)", "After breakfast", "After lunch", "After dinner"];

export function today() {
    return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
}

export function shiftDate(date, days) {
    const day = new Date(date);
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
}

export function displayDate(date) {
    return new Date(date).toLocaleDateString("en-GB", {
        weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
    });
}
