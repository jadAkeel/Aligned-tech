# Image sourcing

KicksGuide uses one real Pexels photograph for each of its 21 fictional products. The application does not generate images, scrape retailers, or use Google Images.

## Runtime behavior

Images are manually selected once and referenced through Pexels' image CDN. KicksGuide does not call a stock-photo search API at runtime. Product image records are stored in Supabase with:

- public image URL
- Pexels source page
- photographer name and profile URL when available
- source licence
- retrieval date
- alt text
- focal point
- primary-image status

The source mapping is maintained in `src/features/catalog/components/image-sources.ts`, and the deployed catalogue records are created by `supabase/seed.sql`.

## Selection criteria

An image is accepted only when:

- the sneaker is large enough to inspect
- colour, closure, sole, and visible materials are clear
- the crop works in a 4:3 product card
- no person is the main subject
- there is no watermark or text overlay
- the photo is not reused for another product
- the photographer and source page can be recorded
- the colour treatment fits the cream, terracotta, and olive interface

Images with hidden footwear, unverifiable sources, heavy filters, obvious synthetic artefacts, or misleading brand presentation are rejected.

## Recommendation evidence

The model cannot infer cushioning, support, weight, waterproofing, or fit from a photograph. Only owner-reviewed visible attributes may be used as image evidence:

- primary and secondary colours
- silhouette
- apparent materials
- closure type
- ankle profile
- style tags

Optional Gemini image analysis produces structured draft attributes for owner review. Those attributes do not become recommendation evidence until the owner approves them.

## Licence

Pexels permits use of its photographs in websites and applications under the [Pexels licence](https://www.pexels.com/license/). KicksGuide also shows photographer attribution and a link to the source photo on product surfaces.

The product names and technical specifications are fictional and do not claim endorsement by the people, photographers, or brands represented in the photographs.
