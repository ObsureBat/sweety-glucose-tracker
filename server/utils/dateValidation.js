function dateError(date) {
    if (typeof date !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) {
        return "Please enter a date in YYYY-MM-DD format.";
    }
    const parsed = new Date(date);
    if (isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
        return "Please enter a valid calendar date.";
    }
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
    if (date > today) return "Date cannot be in the future.";
}

module.exports = dateError;
