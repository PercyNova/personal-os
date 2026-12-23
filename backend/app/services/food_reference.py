"""Open Food Facts reference search adapter.

Search is performed against the hosted Search-a-licious API. Results are
returned as reference data only; they are not copied into a user's library
until the user chooses to save them.
"""

from typing import Any

import httpx

OPEN_FOOD_FACTS_SEARCH_URL = "https://search.openfoodfacts.org/search"
OPEN_FOOD_FACTS_PRODUCT_URL = "https://world.openfoodfacts.org/product"
OPEN_FOOD_FACTS_USER_AGENT = "PersonalOS/0.1 (self-hosted personal nutrition app)"
OPEN_FOOD_FACTS_LICENSE = "ODbL-1.0"


def _number(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _first_number(values: dict[str, Any], *keys: str) -> float | None:
    for key in keys:
        value = _number(values.get(key))
        if value is not None:
            return value
    return None


def _document(hit: dict[str, Any]) -> dict[str, Any]:
    source = hit.get("_source")
    return source if isinstance(source, dict) else hit


def _map_product(hit: dict[str, Any]) -> dict[str, Any] | None:
    product = _document(hit)
    code = str(product.get("code") or "").strip()
    name = str(
        product.get("product_name_en")
        or product.get("product_name")
        or product.get("product_name_fr")
        or ""
    ).strip()
    if not code or not name:
        return None

    nutriments = product.get("nutriments")
    if not isinstance(nutriments, dict):
        nutriments = {}

    energy_kj = _first_number(
        nutriments, "energy-kj_100g", "energy_kj_100g", "energy-kj_value"
    )
    energy_kcal = _first_number(
        nutriments, "energy-kcal_100g", "energy_kcal_100g", "energy-kcal_value"
    )
    if energy_kj is None and energy_kcal is not None:
        energy_kj = energy_kcal * 4.184
    if energy_kcal is None and energy_kj is not None:
        energy_kcal = energy_kj / 4.184

    brands = product.get("brands")
    if isinstance(brands, list):
        brands = ", ".join(str(item) for item in brands if item)
    countries = product.get("countries_tags") or []
    if isinstance(countries, str):
        countries = [countries]

    return {
        "barcode": code,
        "name": name,
        "brand": str(brands).strip() or None if brands else None,
        "quantity": product.get("quantity"),
        "energy_kj_per_100g": energy_kj,
        "energy_kcal_per_100g": energy_kcal,
        "protein_g_per_100g": _first_number(
            nutriments, "proteins_100g", "proteins_value"
        ),
        "carbs_g_per_100g": _first_number(
            nutriments, "carbohydrates_100g", "carbohydrates_value"
        ),
        "fat_g_per_100g": _first_number(nutriments, "fat_100g", "fat_value"),
        "fibre_g_per_100g": _first_number(
            nutriments, "fiber_100g", "fibre_100g", "fiber_value"
        ),
        "countries": [str(item) for item in countries if item],
        "image_url": product.get("image_front_small_url") or product.get("image_url"),
        "source": "Open Food Facts",
        "source_license": OPEN_FOOD_FACTS_LICENSE,
        "source_url": f"{OPEN_FOOD_FACTS_PRODUCT_URL}/{code}",
    }


async def search_open_food_facts(
    term: str, page: int = 1, page_size: int = 12
) -> dict[str, Any]:
    """Search the hosted Open Food Facts index and normalize product results."""
    payload = {
        "q": term,
        "page": page,
        "page_size": page_size,
        "langs": ["en"],
        "fields": [
            "code",
            "product_name",
            "product_name_en",
            "brands",
            "quantity",
            "nutriments",
            "countries_tags",
            "image_front_small_url",
            "image_url",
        ],
    }
    timeout = httpx.Timeout(10.0, connect=5.0)
    async with httpx.AsyncClient(
        timeout=timeout,
        headers={"User-Agent": OPEN_FOOD_FACTS_USER_AGENT},
    ) as client:
        response = await client.post(OPEN_FOOD_FACTS_SEARCH_URL, json=payload)
        response.raise_for_status()
        data = response.json()

    if not isinstance(data, dict):
        raise ValueError("Open Food Facts returned an unexpected response")

    raw_hits = data.get("hits", [])
    if isinstance(raw_hits, dict):
        raw_hits = raw_hits.get("hits", [])
    products = [
        mapped
        for hit in raw_hits
        if isinstance(hit, dict)
        if (mapped := _map_product(hit)) is not None
    ]
    return {
        "data": products,
        "count": int(data.get("count") or len(products)),
        "page": int(data.get("page") or page),
        "page_count": int(data.get("page_count") or 0),
        "page_size": int(data.get("page_size") or page_size),
        "source": "Open Food Facts",
        "source_license": OPEN_FOOD_FACTS_LICENSE,
        "attribution": "Open Food Facts contributors",
    }
