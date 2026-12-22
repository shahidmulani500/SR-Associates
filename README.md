# SR Associates — Land Surveying Website

Production-ready, responsive website for **SR Associates** (owner: **Amir Mulani**, `+91 99757 65600`) designed around the **"From Field to Drawing"** concept.

Built with **Vite, React, TypeScript, Tailwind CSS, React Three Fiber, drei, and GSAP ScrollTrigger**. All 3D instruments (Total Station, GNSS/RTK, Auto Level, Prism, Tripod) and terrain meshes are procedurally generated from TypeScript — zero third-party glTF or watermarked stock image dependencies.

---

## Features

- **3D Hero Plot:** Undulating terrain with a Total Station on tripod, survey pegs, and self-drawing boundary lines. Toggle between **Field Terrain** and **CAD Plan** view.
- **Scroll-Driven Survey Journey:** 6 plain-language steps (*Site Visit → Control Points → Setup & Levelling → Measurement → Data Processing → Final Drawing*) with GSAP ScrollTrigger camera choreography and progressive terrain-to-CAD morphing.
- **Interactive Instrument Lab:** Inspect Total Station, GNSS/RTK, and Auto Level with tappable part hotspots and 3 labeled **Demonstration** simulations:
  - Total Station prism placement with live `HD = SD × sin(Z)`, `VD = SD × cos(Z)`, and local `(E, N, RL)` coordinates.
  - GNSS/RTK base, rover, satellites, and sky/radio toggles (`FIXED` / `FLOAT` / `SINGLE` / `NO FIX`).
  - Auto Level movable staff profile with live `HI = BM + BS`, `RL = HI − FS`, and a live Level-Book table with arithmetic check.
- **Services:** Ruled specification sheets for Boundary, Topographic/Contour, Layout Marking, Road & Canal Levelling, Subdivision Plans, and Construction Stakeout.
- **Tools:** Interactive Shoelace **Area Calculator**, bidirectional **Unit Converter** (`sq m`, `sq ft`, `guntha`, `acre`, `hectare`), and **Quote Estimator** with editable rates (estimate only).
- **Sample Deliverables Viewer:** Zoom/pan viewer for synthetic **Contour Map**, **Boundary Plan**, and **Level Sheet** SVG drawings, clearly marked `SAMPLE`.
- **Honest Placeholders:** Team names (**Amir Mulani**, **Sohel Shaikh**, **Anwar Shaikh**, **Sahil Mulani**) with clearly marked role, project, and review placeholder slots. No fabricated licences, awards, or reviews.
- **Booking Form & Direct Contact:** Validation, honeypot + time-based spam check, optional file attachment check, configurable email/form provider via `.env`, WhatsApp deep link, and click-to-call.
- **Accessibility & Performance:** Lazy-loaded 3D scenes, `IntersectionObserver` gating, adaptive DPR/shadows, `prefers-reduced-motion` support, automatic 2D SVG fallback when WebGL is unavailable, and touch-safe scroll wrappers (`Unlock 3D` toggles).

---

## Local Setup

> **Windows PowerShell tip:** If `npm.ps1` is blocked by execution policy, use `npm.cmd`.

```bash
npm.cmd install
npm.cmd run dev
```

Build and preview production output:

```bash
npm.cmd run typecheck
npm.cmd run build
npm.cmd run preview
```

---

## Configuring the Booking Form (`.env`)

Copy `.env.example` to `.env` and fill in your chosen provider:

```env
# Options: formspree | web3forms | webhook | none
VITE_FORM_PROVIDER=formspree
VITE_FORM_ENDPOINT=https://formspree.io/f/yourFormId

# Or for Web3Forms:
# VITE_FORM_PROVIDER=web3forms
# VITE_WEB3FORMS_KEY=your-public-access-key
```

When `VITE_FORM_PROVIDER=none` (default), the form validates user details honestly and guides them to tap **Send via WhatsApp** or call **+91 99757 65600** — it never pretends an email was sent.

---

## Editing Content & Business Details

All copy, prices, contacts, team roles, FAQs, services, and legal drafts live in editable TypeScript modules under `src/content/locales/en/`:

| File | What to Edit |
|---|---|
| `site.ts` | Brand name, owner, phone/WhatsApp, email, office address, working hours, disclaimer |
| `services.ts` | 6 survey services, deliverables, prep checklists |
| `rates.ts` | Quote Estimator base fee, rate per guntha, minimum charge, terrain factors |
| `instruments.ts` | Instrument descriptions & 3D hotspot notes |
| `journey.ts` | 6 scroll journey captions & camera keyframes |
| `people.ts` | Team roles, completed project case studies, verified testimonials |
| `faqs.ts` | FAQ questions & answers |
| `legal.ts` | Privacy Policy & Terms of Use (review before going live) |

### Unit Conversion Assumption

`src/lib/units.ts` uses the standard Maharashtra guntha definition:
- `1 guntha = 33 ft × 33 ft = 1,089 sq ft ≈ 101.1714 sq m`
- `40 guntha = 1 acre = 43,560 sq ft`

Update `GUNTHA_SQM` in `src/lib/units.ts` if your region uses a different standard.

### Adding Hindi (`hi`) & Marathi (`mr`)

1. Copy `src/content/locales/en/` to `src/content/locales/hi/` and/or `src/content/locales/mr/`.
2. Translate the strings inside each file.
3. Import and enable them in `src/content/index.ts`.

---

## Deployment

Before deploying, update:
- `public/robots.txt` and `public/sitemap.xml` with your live domain URL.
- `index.html` JSON-LD `LocalBusiness` schema with verified address, hours, and domain.
- Replace placeholder roles, office details, project items, and sample estimator rates.

Deploy the `dist/` folder directly to **Netlify**, **Vercel**, or **Cloudflare Pages**:
- Build command: `npm run build`
- Publish / Output directory: `dist`
- Add your `VITE_FORM_*` variables in the hosting provider's environment settings.
