# Food reference search

The authenticated `POST /api/v1/food/reference-search` endpoint accepts a JSON body with `query`, optional `page` and optional `page_size`. The search term is sent in the request body rather than the URL.\n\nThe Personal OS Food Library remains the user's own saved catalogue. External
reference results are queried on demand and are not bulk-copied into the
Personal OS database.

## Current provider

- **Open Food Facts** via its hosted Search-a-licious API.
- Search endpoint: `POST https://search.openfoodfacts.org/search`.
- Product details link to the corresponding Open Food Facts product page.
- Results expose per-100 g energy, protein, carbohydrates, fat and fibre when
  the source has supplied those values. Missing values remain `null`; they
  must not be interpreted as zero.
- Results include the barcode, brand, quantity, countries, source URL and
  attribution metadata.

## Licensing and attribution

Open Food Facts data is made available under the Open Database License
(ODbL). Its terms include attribution and share-alike requirements. The API
response identifies the source as Open Food Facts, includes the product
source URL, and labels the database license as `ODbL-1.0`. Read the
[Open Food Facts reuse conditions](https://support.openfoodfacts.org/help/en-gb/12-api-data-reuse/94-are-there-conditions-to-use-the-api)
before redistributing or combining imported records with other datasets.

## Boundaries

- Search results are reference data, not diary entries or saved ingredients.
- No Open Food Facts dump is downloaded or imported into the user's database.
- The endpoint limits page size and query length and uses POST so the search
  term is not placed in the provider request URL.
- The provider is community-maintained; local product coverage and nutrition
  completeness vary. Verify package labels when available.
- USDA FoodData Central and other licensed nutrient datasets can be added as
  separate providers later. They should not be merged into an ODbL-derived
  dataset without reviewing the relevant license compatibility.
