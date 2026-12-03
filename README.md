# Gayatri Super Speciality Hospital & Critical Care Centre — website

A static, four-page website for Gayatri Super Speciality Hospital, Latur, led by
Prof. Dr. Ramesh T. Bharate. No build step: upload the folder to any web host.

## Pages

| File | Page |
|---|---|
| `index.html` | Home: photo hero with the side navigation panel, specialities, about band, director and mission, facilities, recognition, breathing exercise, appointment form |
| `specialities.html` | All 11 conditions in detail, facilities, when to seek urgent care |
| `doctor.html` | Prof. Dr. Ramesh T. Bharate's full academic profile |
| `contact.html` | Appointment form, contact details, questions before a visit, map |

## Contact numbers

| Number | Shown as | Used in |
|---|---|---|
| Phone (landline) | `02382 224101` | Every call button and link, as `tel:+912382224101`, on all four pages, and `telephone` in the JSON-LD in `index.html` |
| WhatsApp | `+91 90499 40101` | `wa.me/919049940101` links on all four pages, and `WHATSAPP_NUMBER` at the top of `assets/js/main.js`, where the booking form sends requests |

To change a number, search the project for the old value in each of its forms (shown,
`tel:`/`wa.me` digits) and replace every occurrence.

## Before you publish

Confirm:

- **Address**: `Gayatri Nagar, opp. New Collector Office, Barshi Road, Latur 413531` (taken from insurer network listings).
- **Map**: the embed on `contact.html` searches Google Maps for the hospital name. If it lands on the wrong spot, open the hospital in Google Maps, choose *Share → Embed a map*, and paste that `src` into the iframe.
- **Social previews**: once the domain is known, make `og:image` absolute in each page head (for example `https://your-domain/assets/img/og-image.jpg`) and add a `url` to the JSON-LD in `index.html`.

## Hosting recommendations

- Serve the site over HTTPS.
- If the host lets you set response headers, add a Content Security Policy that allows only
  the services the site uses:

  ```
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://images.unsplash.com; frame-src https://www.google.com; base-uri 'self'; form-action 'self'
  ```

  `'unsafe-inline'` covers the small script in each page head that sets up page transitions.
- The booking form stores nothing. It opens WhatsApp with the request filled in, and the
  patient presses send.

## Preview locally

```powershell
python -m http.server 5190
```

Then open http://localhost:5190.

## How it is built

- **Colours** come from the hospital badge. Its ring is indigo `#393C7F`; the site uses
  the same hue with more saturation, `#35399E`, for the bands and buttons, so large areas
  feel lively. Aqua `#5FD2D7` and teal `#0E7C82` for accents, pink `#E8457D` for the heart
  icons and yellow `#FFD84D` for the small dot clusters, on a light mist `#F2F9F9`. Bands
  and the footer carry soft aqua and pink glows; the intro, page curtain and mobile menu
  use a stronger version (`--indigo-energy` in `style.css`).
- **Fonts**: Marcellus for headings, Mukta for text (Mukta also covers Marathi).
- **Layout**: light sections alternate with indigo bands joined by wave edges; capsule
  cards with round photos; a facilities showcase (a large photo beside a list that opens
  one facility at a time); a circular map in the footer. On phones and tablets the home
  photo sits in a rounded frame under the top bar so both people in it stay in view.
- **Headings**: Marcellus has a single weight, so headings get a hairline stroke in their
  own colour (`-webkit-text-stroke-width` in `style.css`) to read a little bolder.
- **Motion** (`assets/js/main.js`): an opening animation on the first visit to the home
  page each session (the badge pops onto a white plate, comets of light circle it, a
  heartbeat line is revealed, the badge beats, the name rises, then the indigo lifts away
  with a curved edge; about 2.8 seconds, skipped for visitors who ask for reduced motion),
  page transitions, headline words rising into place, cards and photos revealing as they
  scroll into view, photos and the hero drifting at a different speed from the page, a
  beating heart in each section label, counters, and a progress ring on the back-to-top
  button. On phones and tablets the top bar slides away while you scroll down and comes
  back as soon as you scroll up, so the page has the whole screen while reading.
- **Keeping it smooth**: the intro, menu, page curtain and reveals move only `transform`
  and `opacity`, which the phone's GPU runs even while the page is still loading; curved
  edges are part of each panel's shape rather than a clip redrawn every frame. Work the
  visitor cannot see yet (the lungs drawing, scroll-linked effects) starts once the
  browser is idle and the intro has lifted. Decorative loops pause while their section is
  off screen. Phones and touch screens also skip the smooth-scroll script, the swelling
  waves, the stroke-by-stroke lungs drawing and the blur filters, and download a smaller
  hero photo. Computers keep smooth wheel scrolling and every scroll effect.
- **`assets/js/lungs.js`** draws the glowing lungs in the "Breathe With Us" exercise,
  which expand and contract with the breathing count.
- **`assets/js/main.js`** also runs the mobile menu, the breathing exercise, the
  WhatsApp booking form and the facilities showcase. The showcase moves to the next
  facility every 6.5 seconds while it is on screen; it holds while the pointer or keyboard
  focus is in the list, stops when a visitor picks a facility, and has a pause button.
  Visitors who ask for reduced motion get no automatic tour.
- **Credit**: every footer ends with "Designed & developed by Boostimize" with the
  Boostimize mark (`assets/img/boostimize-mark.png`), linking to https://www.boostimize.in/.
- **Libraries** (loaded from jsDelivr): GSAP 3.12.5 with ScrollTrigger, and Lenis 1.1.13.
  Fonts come from Google Fonts. If any of these fail to load, the content stays fully
  visible and usable without the motion.
- **Accessibility**: keyboard-operable tabs, menu and forms, visible focus, skip link, and
  colour pairs that pass WCAG AA. Visitors who ask their device for reduced motion get a
  still version of the site.

## Images

`assets/img/` holds optimised WebP/JPEG versions of the supplied portrait and badge,
favicons and a 1200×630 share image (`og-image.jpg`).

The home hero uses the hospital's own photos: the building (`hospital-building-*.webp`,
900, 1400 and 2000 pixels wide) and the reception (`hospital-reception-*.webp`, 900 and
1360 wide). They cross-fade about every 5 seconds; phones load the 900-pixel versions.

The other photos are free images from [Unsplash](https://unsplash.com/license), loaded
directly from `images.unsplash.com`. They are stand-ins: replace them with real photos of
the ICU, procedure rooms and team as soon as they are available (search the pages for
`images.unsplash.com`).
