"""Prototype ESG and finance-readiness methodology (esg-prototype-v1).

Scores are normalized indicator-by-indicator onto 0–100. Missing indicators are
omitted from the performance score and reported through completeness. They are
never treated as zero or as perfect.

Overall score = weighted sum of available indicator scores / sum of their weights.
Weights below are percentage points of a 100-point score before renormalization.
"""

FORMULA_VERSION = "esg-prototype-v1"

# Illustrative screening constants. Not official emission factors.
EMPLOYEE_BAND_MIDPOINT = {
    "1-10": 5,
    "11-50": 30,
    "51-200": 100,
    "201-500": 300,
    "501-1000": 700,
    "1000+": 1500,
}
EMISSIONS_INTENSITY_BEST = 2.0  # tCO2e / employee / year -> score 100
EMISSIONS_INTENSITY_WORST = 20.0  # -> score 0
WATER_INTENSITY_BEST = 10.0  # m3 / employee / year -> score 100
WATER_INTENSITY_WORST = 150.0  # -> score 0
GRID_SCREENING_KG_PER_KWH = 0.71

ENVIRONMENTAL_WEIGHT = 50
SOCIAL_WEIGHT = 25
GOVERNANCE_WEIGHT = 25

INDICATORS = [
    {
        "key": "renewable_electricity",
        "metric": "renewable_electricity_pct",
        "label": "Renewable electricity share",
        "category": "environmental",
        "subcategory": "Energy",
        "weight": 20,
        "rule": "Percentage of electricity from renewable sources, already on a 0–100 scale. Higher is better.",
    },
    {
        "key": "emissions_intensity",
        "metric": "scope1_tco2e",
        "label": "Emissions intensity",
        "category": "environmental",
        "subcategory": "Emissions",
        "weight": 15,
        "rule": "Scope 1 + Scope 2 tCO2e divided by the midpoint of the employee band. 2 tCO2e/employee scores 100 and 20 scores 0, linear in between. Both scopes are required.",
    },
    {
        "key": "recycling_rate",
        "metric": "waste_recycled_kg",
        "label": "Waste recycling rate",
        "category": "environmental",
        "subcategory": "Waste",
        "weight": 10,
        "rule": "Recycled or reused waste divided by total waste, as a percentage. A rate above 100% is treated as inconsistent and is not scored.",
    },
    {
        "key": "water_intensity",
        "metric": "water_m3",
        "label": "Water intensity",
        "category": "environmental",
        "subcategory": "Water",
        "weight": 5,
        "rule": "Cubic metres withdrawn per employee (band midpoint). 10 m3/employee scores 100 and 150 scores 0, linear in between.",
    },
    {
        "key": "safety_training",
        "metric": "safety_training_pct",
        "label": "Workforce safety training coverage",
        "category": "social",
        "subcategory": "Workforce safety",
        "weight": 10,
        "rule": "Percentage of workers who completed safety training in the reporting period. Higher is better.",
    },
    {
        "key": "workforce_policy",
        "metric": "has_workforce_policy",
        "label": "Workforce policy",
        "category": "social",
        "subcategory": "Labour practices",
        "weight": 8,
        "rule": "Yes scores 100. No scores 15. Unknown is missing, not a failing score.",
    },
    {
        "key": "grievance_process",
        "metric": "has_grievance_process",
        "label": "Grievance process",
        "category": "social",
        "subcategory": "Labour practices",
        "weight": 7,
        "rule": "Yes scores 100. No scores 15. Unknown is missing.",
    },
    {
        "key": "sustainability_policy",
        "metric": "has_sustainability_policy",
        "label": "Sustainability policy",
        "category": "governance",
        "subcategory": "Policy",
        "weight": 10,
        "rule": "Yes scores 100. No scores 0. Unknown is missing.",
    },
    {
        "key": "compliance_process",
        "metric": "has_compliance_process",
        "label": "Compliance process",
        "category": "governance",
        "subcategory": "Compliance",
        "weight": 8,
        "rule": "Yes scores 100. No scores 15. Unknown is missing.",
    },
    {
        "key": "esg_oversight",
        "metric": "has_esg_oversight",
        "label": "ESG management oversight",
        "category": "governance",
        "subcategory": "Oversight",
        "weight": 7,
        "rule": "Yes scores 100. No scores 20. Unknown is missing.",
    },
]

REQUIRED_METRICS = [
    "electricity_kwh",
    "renewable_electricity_pct",
    "scope1_tco2e",
    "scope2_tco2e",
    "water_m3",
    "waste_total_kg",
    "waste_recycled_kg",
    "safety_training_pct",
    "has_workforce_policy",
    "has_grievance_process",
    "has_sustainability_policy",
    "has_compliance_process",
    "has_esg_oversight",
]

QUANTITATIVE_METRICS = [
    "electricity_kwh",
    "renewable_electricity_pct",
    "fuel_diesel_litres",
    "scope1_tco2e",
    "scope2_tco2e",
    "water_m3",
    "waste_total_kg",
    "waste_recycled_kg",
    "safety_training_pct",
]

METRIC_DEFINITIONS = {
    "electricity_kwh": {
        "label": "Electricity consumption",
        "help": "Total electricity used in the reporting period from all sites included in this assessment.",
        "units": ["kWh", "MWh"],
        "canonical_unit": "kWh",
        "kind": "number",
    },
    "renewable_electricity_pct": {
        "label": "Renewable electricity",
        "help": "Share of electricity consumption matched by on-site renewable generation or retired renewable energy certificates.",
        "units": ["%"],
        "canonical_unit": "%",
        "kind": "percent",
    },
    "fuel_diesel_litres": {
        "label": "Diesel consumption",
        "help": "Diesel used in owned or controlled equipment and vehicles. Optional in this prototype.",
        "units": ["L"],
        "canonical_unit": "L",
        "kind": "number",
    },
    "scope1_tco2e": {
        "label": "Scope 1 emissions",
        "help": "Direct greenhouse gas emissions from owned or controlled sources, in tonnes CO2e.",
        "units": ["tCO2e"],
        "canonical_unit": "tCO2e",
        "kind": "number",
    },
    "scope2_tco2e": {
        "label": "Scope 2 emissions",
        "help": "Indirect emissions from purchased electricity, using the company's chosen location- or market-based method. State the method in the evidence note.",
        "units": ["tCO2e"],
        "canonical_unit": "tCO2e",
        "kind": "number",
    },
    "water_m3": {
        "label": "Water withdrawal",
        "help": "Water withdrawn from all sources during the reporting period.",
        "units": ["m3", "L"],
        "canonical_unit": "m3",
        "kind": "number",
    },
    "waste_total_kg": {
        "label": "Total waste",
        "help": "Total solid waste generated, including recycled and disposed fractions.",
        "units": ["kg", "t"],
        "canonical_unit": "kg",
        "kind": "number",
    },
    "waste_recycled_kg": {
        "label": "Recycled or reused waste",
        "help": "Portion of total waste sent to recycling or reuse. Must not exceed total waste.",
        "units": ["kg", "t"],
        "canonical_unit": "kg",
        "kind": "number",
    },
    "safety_training_pct": {
        "label": "Safety training coverage",
        "help": "Percentage of employees who completed safety training in the reporting period.",
        "units": ["%"],
        "canonical_unit": "%",
        "kind": "percent",
    },
    "has_workforce_policy": {
        "label": "Workforce policy",
        "help": "A documented policy covering labour practices, non-discrimination, or working conditions.",
        "units": [],
        "canonical_unit": "",
        "kind": "yes_no",
    },
    "has_grievance_process": {
        "label": "Grievance process",
        "help": "A channel for workers to raise concerns without retaliation.",
        "units": [],
        "canonical_unit": "",
        "kind": "yes_no",
    },
    "has_sustainability_policy": {
        "label": "Sustainability policy",
        "help": "A board- or management-approved policy describing environmental commitments.",
        "units": [],
        "canonical_unit": "",
        "kind": "yes_no",
    },
    "has_compliance_process": {
        "label": "Compliance process",
        "help": "A process for tracking legal environmental and labour obligations.",
        "units": [],
        "canonical_unit": "",
        "kind": "yes_no",
    },
    "has_esg_oversight": {
        "label": "ESG oversight",
        "help": "A named manager or committee accountable for sustainability performance.",
        "units": [],
        "canonical_unit": "",
        "kind": "yes_no",
    },
    "has_reduction_target": {
        "label": "Sustainability target",
        "help": "A defined, time-bound target such as an energy or emissions reduction goal. Used for finance readiness, not the ESG performance score.",
        "units": [],
        "canonical_unit": "",
        "kind": "yes_no",
    },
}

FINANCE_WEIGHTS = {
    "data_completeness": 20,
    "evidence_coverage": 20,
    "verification_status": 20,
    "targets": 15,
    "project_information": 15,
    "business_profile": 10,
}

VERIFICATION_POINTS = {
    "none": 0,
    "draft": 10,
    "processing": 10,
    "needs_information": 25,
    "ready_for_review": 40,
    "more_info_required": 30,
    "rejected": 15,
    "approved": 80,
    "approved_chain_pending": 85,
    "anchored": 100,
    "revoked": 20,
}

MATCH_WEIGHTS = {
    "sector_fit": 30,
    "esg_compatibility": 25,
    "ticket_size_fit": 20,
    "impact_theme_fit": 15,
    "geography_fit": 10,
}

YES_NO_SCORES = {
    "workforce_policy": {"yes": 100, "no": 15},
    "grievance_process": {"yes": 100, "no": 15},
    "sustainability_policy": {"yes": 100, "no": 0},
    "compliance_process": {"yes": 100, "no": 15},
    "esg_oversight": {"yes": 100, "no": 20},
}
