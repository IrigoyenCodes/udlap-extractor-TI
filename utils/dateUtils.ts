/**
 * Parses a date string in one of the supported formats and returns a comparable timestamp.
 * Returns Infinity if the date cannot be parsed (pushes unknown dates to the end of sorted lists).
 *
 * Supported formats:
 *   - MM/DD/YY  (e.g. "03/15/25")
 *   - DD-MM-YY  (e.g. "15-03-25")
 */
export const parseSortableDate = (dateString: string): number => {
    if (!dateString) return Infinity;

    // Try parsing MM/DD/YY
    if (/^\d{2}\/\d{2}\/\d{2}$/.test(dateString)) {
        const parts = dateString.split('/');
        if (parts.length === 3) {
            const isoDateString = `20${parts[2]}-${parts[0]}-${parts[1]}`;
            const date = new Date(isoDateString);
            if (!isNaN(date.getTime())) return date.getTime();
        }
    }

    // Try parsing DD-MM-YY
    if (/^\d{2}-\d{2}-\d{2}$/.test(dateString)) {
        const parts = dateString.split('-');
        if (parts.length === 3) {
            const isoDateString = `20${parts[2]}-${parts[1]}-${parts[0]}`;
            const date = new Date(isoDateString);
            if (!isNaN(date.getTime())) return date.getTime();
        }
    }

    return Infinity;
};
