import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ currentPage, totalPages, totalReadings, limit, setPage, resize }) {
    const start = (currentPage - 1) * limit;
    const numbers = [...new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages])]
        .filter(n => n >= 1 && n <= totalPages);
    return <footer className="paging">
        <span>Showing {start + 1}–{Math.min(start + limit, totalReadings)} of {totalReadings}</span>
        <label>Rows <select value={limit} onChange={e => resize(Number(e.target.value))}>
            {[10,20,50].map(n => <option key={n}>{n}</option>)}</select></label>
        <div>
            <button aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={17} /></button>
            {numbers.map((n,i) => <React.Fragment key={n}>
                {n - numbers[i-1] > 1 && "…"}
                <button aria-current={n === currentPage ? "page" : undefined} onClick={() => setPage(n)}>{n}</button>
            </React.Fragment>)}
            <button aria-label="Next page" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}><ChevronRight size={17} /></button>
        </div>
    </footer>;
}
