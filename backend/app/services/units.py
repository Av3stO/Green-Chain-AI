from app.methodology import METRIC_DEFINITIONS


class UnitError(ValueError):
    pass


def normalize(metric_key: str, value: float | None, unit: str, value_text: str, is_missing: bool) -> dict:
    definition = METRIC_DEFINITIONS.get(metric_key)
    if definition is None:
        raise UnitError(f"Unknown metric '{metric_key}'.")
    if is_missing or (value is None and definition["kind"] != "yes_no" and not value_text):
        return {
            "value": None,
            "value_text": "unknown" if definition["kind"] == "yes_no" else "",
            "unit": unit or definition["canonical_unit"],
            "normalized_value": None,
            "normalized_unit": definition["canonical_unit"],
            "is_missing": True,
        }
    if definition["kind"] == "yes_no":
        token = (value_text or "").strip().lower()
        if token not in {"yes", "no", "unknown"}:
            raise UnitError(f"{definition['label']} must be yes, no, or unknown.")
        missing = token == "unknown"
        return {
            "value": None,
            "value_text": token,
            "unit": "",
            "normalized_value": None,
            "normalized_unit": "",
            "is_missing": missing,
        }

    if value is None:
        raise UnitError(f"{definition['label']} needs a number, or mark it as not available.")
    if value < 0:
        raise UnitError(f"{definition['label']} cannot be negative.")
    allowed = definition["units"]
    canonical = definition["canonical_unit"]
    given = (unit or canonical).strip()
    if given not in allowed:
        raise UnitError(
            f"{definition['label']} uses {', '.join(allowed)}. '{given}' is not compatible."
        )
    if definition["kind"] == "percent" and value > 100:
        raise UnitError(f"{definition['label']} must be between 0 and 100.")

    normalized = float(value)
    if metric_key == "electricity_kwh" and given == "MWh":
        normalized = value * 1000
    elif metric_key == "water_m3" and given == "L":
        normalized = value / 1000
    elif metric_key in {"waste_total_kg", "waste_recycled_kg"} and given == "t":
        normalized = value * 1000

    return {
        "value": float(value),
        "value_text": "",
        "unit": given,
        "normalized_value": normalized,
        "normalized_unit": canonical,
        "is_missing": False,
    }
