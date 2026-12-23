/* PDF export deferred to V2 — stub so SummaryModal / SummaryStrip render
   their "Export" buttons without crashing. Clicking shows a toast-equivalent
   console note instead of producing a PDF. */
export function exportReport(summary) {
  console.info('[AutoMaintenance] PDF export deferred to V2.', { summary })
}
