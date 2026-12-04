# Design tokens

Source of truth: `app/globals.css`. This page explains them; if the two disagree, the CSS wins and this page needs fixing.

Brand (D11, default): neutral palette, IBM Plex Sans Arabic + Inter, text logo. To rebrand, change the variables in `:root` and `.dark`; components use the semantic names only, never raw colours.

## Colour (semantic, OKLCH)

Use these as Tailwind classes (`bg-primary`, `text-muted-foreground`, `border-border` …). Never use raw palette classes (`bg-zinc-900`) or hex values in components.

| Token | Use for |
| --- | --- |
| `background` / `foreground` | Page surface and body text |
| `card`, `popover` (+ `-foreground`) | Raised surfaces |
| `primary` (+ `-foreground`) | Main action on a screen (one per view) |
| `secondary` (+ `-foreground`) | Secondary actions |
| `muted` / `muted-foreground` | Quiet backgrounds, helper text, metadata |
| `accent` (+ `-foreground`) | Hover and selected states |
| `destructive` | Delete, reject, errors |
| `border`, `input`, `ring` | Borders, form fields, focus ring |
| `chart-1` … `chart-5` | Dashboard series (A5) |

Contrast: text tokens on their surfaces meet WCAG 2.2 AA (4.5:1). `muted-foreground` on `background` is the lowest pair; don't put it on `muted` for body-size text.

## Type

- `--app-font-sans` resolves per language: Arabic pages (`lang="ar"`) lead with IBM Plex Sans Arabic, English pages with Inter; each falls back to the other for mixed text.
- Fonts load through `next/font` in `app/[locale]/layout.tsx` (self-hosted, no third-party request).
- Use Tailwind sizes (`text-sm` … `text-4xl`). Arabic needs looser leading: prefer `leading-relaxed` for paragraphs.

## Shape and spacing

- `--radius` = 0.625rem; `rounded-sm` … `rounded-4xl` scale from it.
- Spacing: Tailwind's 4px scale. Page gutters `px-4`, content max width `max-w-5xl`.

## Direction (RTL)

- `<html dir>` is set from the locale; Arabic is RTL.
- Logical properties only: `ms-/me-/ps-/pe-/start-/end-/text-start/text-end`. `ml-/mr-/pl-/pr-/left-/right-/text-left/text-right` are not allowed.
- Directional icons (arrows, chevrons) flip with `rtl:rotate-180`.
- Numbers, phone numbers and URLs inside Arabic text: wrap in `<bdi>` or `dir="ltr"` spans.

## Dark mode

`.dark` tokens exist (shadcn default) but dark mode is not wired to a toggle in the MVP.
