---
name: syncpro-uiux
description: >-
  Apply the SyncPro x TexERP component-based UI/UX design system to any page,
  screenshot, or URL in account-app. Enforces 100% responsive layouts across
  mobile/tablet/desktop, full Light & Dark mode semantic tokens, theme-tinted
  cards, shared component consistency, and complete HTML/component standards.
---

# SyncPro x TexERP UI/UX Design System (account-app)

Use this skill whenever the user provides a **screenshot**, **URL**, or **page name** and asks to restyle, fix, or upgrade its UI/UX in `account-app`.

---

## 1. Workflow When User Gives a Screenshot or URL

1. **Locate the Page & Shared Components:**
   - Map the URL (e.g., `/finance/production`, `/finance/purchase/invoices/new`) to `app/.../page.tsx`.
   - Identify shared components used by that page in `components/`:
     - `@/components/MainLayout` (`Sidebar` + `Header`)
     - `@/components/Combobox`
     - `@/components/DataTable`
     - `@/components/CompanySwitcher`
     - `@/components/VoucherTabs`
     - `@/components/ui/button`
   - If a shared component has hardcoded light/dark colors or breaks mobile responsiveness, update the shared component cleanly without breaking other pages.
2. **Audit Light & Dark Mode Tokens:** Replace hardcoded light/dark colors (`bg-white`, `bg-slate-50`, `bg-slate-100`, `bg-slate-900`, `bg-slate-950`, `text-slate-900`, `text-slate-700`, `border-slate-200`, `border-slate-800`) with semantic tokens from `app/globals.css`. *(Preserve `print:*` overrides like `print:!bg-white print:!text-black` for PDF/print views.)*
3. **Audit Full Responsiveness:** Ensure clean layout at Mobile (`360px+`), Tablet (`640px–1023px`), and Desktop (`1024px–1600px+`).
4. **Verify:** Run `npx tsc --noEmit` and confirm exit code `0`.

---

## 2. Strict Light & Dark Mode Semantic Tokens (`app/globals.css`)

**FORBIDDEN** on app surfaces/text/borders: `bg-white`, `bg-slate-50`, `bg-slate-100`, `bg-slate-900`, `bg-slate-950`, `text-slate-900`, `text-slate-800`, `text-slate-700`, `border-slate-200`, `border-slate-300`, `border-slate-800`, `divide-slate-100` *(exception: `text-white` on solid primary/emerald/destructive buttons, and `print:*` print rules)*.

**REQUIRED SEMANTIC TOKENS:**
- **Page Canvas:** `bg-background`
- **Cards / Tables / Inputs / Modals:** `bg-card text-card-foreground border-border` (or theme-tinted `bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] border-primary/20`)
- **KPI Metric Cards:** `bg-gradient-to-br from-card via-primary/[0.05] to-primary/[0.13] border-primary/20 rounded-2xl` with icon box `size-10 rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:scale-110 group-hover:rotate-3`
- **Dropdowns / Popovers:** `bg-popover text-popover-foreground border-border`
- **Subtle Strips / Table Headers / Hover:** `bg-muted/20`, `bg-muted/40`, `divide-border/60`, `hover:bg-primary/[0.04]`
- **Text:** `text-foreground`, `text-muted-foreground`, `text-primary`
- **Borders:** `border-border`, `border-primary/20`, `border-primary/25`
- **Primary Actions:** `bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm`
- **Status Pills:**
  - Success / Posted: `bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25`
  - Info / Validated: `bg-primary/10 text-primary border-primary/25`
  - Warning / Draft / Partial: `bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25`
  - Error / Pending / Failed: `bg-destructive/10 text-destructive border-destructive/25`

---

## 3. Typography & HTML Tag Hierarchy

| Element / Tag | Purpose | Standard Classes |
| :--- | :--- | :--- |
| `<h1>` | Page Title | `text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground` |
| `<h2>` | Card / Section Title | `text-base sm:text-xl font-bold text-foreground` |
| `<h3>` | Modal / Sub-card Title | `text-base sm:text-lg font-bold text-foreground` |
| `<h4>` | Compact Widget Title | `text-sm font-bold text-foreground` |
| `<p>` (Subtitle) | Page / Card Description | `text-xs sm:text-sm text-muted-foreground` |
| `<p>` (Body) | General Copy / Alert Text | `text-sm leading-relaxed text-foreground` |
| `<label>` | Form Field Label | `text-xs sm:text-sm font-semibold text-foreground` |
| `<span>` (Eyebrow) | Section Eyebrow / Pill | `text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em]` |
| Numeric / Codes | Money, HS Code, Qty, Dates | `font-mono tabular-nums` |

---

## 4. 100% Responsive Multi-Device Checklist

Every page and shared component must work cleanly on Mobile (`360px+`), Tablet (`640px–1023px`), and Desktop (`1024px–1600px+`):

1. **Page Container & Spacing:** `w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-7`.
2. **Headers:** Stack vertically on mobile, align horizontally on desktop (`flex-col sm:flex-row sm:items-end justify-between gap-4`), with `w-full sm:w-auto` on primary CTAs.
3. **KPI Grids:** `grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-4`.
4. **Filter Bars:** `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3` with clear reset button when filters are active.
5. **Form Grids:** `grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3` (never force multi-column forms on narrow phones).
6. **Prevent Overflow:** Use `min-w-0` and `truncate` / `break-words` inside flex and grid children.
7. **Tables + Mobile Card View:**
   - Desktop (`hidden md:block overflow-x-auto`): `<table>` with themed header (`border-b border-primary/20 bg-primary/10 text-[11px] font-bold uppercase tracking-wider text-foreground`), crisp rows (`text-[13px]` or `text-sm`, `py-3.5`, `hover:bg-primary/[0.04]`), and `<tfoot>` filtered totals.
   - Mobile (`md:hidden space-y-3`): Every data table should provide a stacked mobile card list (`p-4 rounded-xl border border-border bg-card space-y-2.5`) so phone users never fight horizontal table scrolling.

---

## 5. Interactive Controls, Modals & Shared Components

- **Shared `<Combobox />` (`@/components/Combobox`):** Use for searchable dropdowns; ensure `z-[70]` popover (`bg-popover text-popover-foreground border-border shadow-xl`), toggle-close on re-click/`Escape`, and no text clipping.
- **Shared `<DataTable />` (`@/components/DataTable`):** Keep aligned with semantic tokens (`bg-card`, `border-border`, `text-foreground`, `bg-muted/40`) and responsive `overflow-x-auto` / mobile layout.
- **Buttons:** `cursor-pointer rounded-xl font-semibold transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed`.
- **Inputs / Textareas:** `h-10` or `h-11 rounded-xl border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary`.
- **Segmented Toggles:** Container `bg-primary/10 p-1 rounded-xl border border-primary/20 gap-1`; active `bg-primary text-primary-foreground shadow-sm rounded-lg`.
- **Modals / Dialogs:** Backdrop `fixed inset-0 z-50 bg-black/60 backdrop-blur-sm p-2 sm:p-4 lg:p-6`; container `bg-card border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]`; responsive footer `flex-col-reverse sm:flex-row`.
- **Icons (`lucide-react`):** `size-3.5` / `size-4` inline, `size-5` in header boxes, always `shrink-0`.
- **Charts (`recharts`):** Wrap in `<ResponsiveContainer width="100%" height="100%">` with CSS variable ticks/grid (`var(--border)`, `var(--muted-foreground)`) and theme-aware `bg-popover` tooltips.
- **Print PDF:** Preserve `print:*` rules and A4 landscape `@page` layout for reports/ledgers.

---

## 6. Verification

After editing any page or shared component:
1. Run `npx tsc --noEmit` and confirm exit code `0`.
2. Check **Light Mode** and **Dark Mode** contrast.
3. Check **Mobile (`390px`)**, **Tablet (`768px`)**, and **Desktop (`1440px`)** layouts.
