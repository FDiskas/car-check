---
name: for-sale-banner
description: The car.coders.lt project is for sale; a bilingual banner above the header links to the domreg.lt WHOIS contact form.
keywords: [business, for-sale, banner, domreg, frontend, i18n]
updated: 2026-11-30
---

### Rule / Fact

The developer is selling the project (2026-11-30). `SaleBanner` in public/index.tsx sits above the sticky `Header` and shows "Projektas parduodamas. Dėl pasiūlymų kreipkitės: kontaktai domenų registre" (EN + LT keys `saleBannerTitle`, `saleBannerOffers`, `saleBannerContactLink`), linking to `DOMAIN_CONTACT_URL` = https://www.domreg.lt/paslaugos/whois-contact/?cname=car.coders.lt.

### Context & Why

Contact goes through the domain registry's WHOIS contact form, so no personal email or phone is published on the site.

### Practical Impact

Remove the banner and the three translation keys once the project is sold or the sale is called off.
