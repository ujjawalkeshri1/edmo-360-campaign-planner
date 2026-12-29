import re
from typing import Iterable


GUARANTEE_PATTERNS = [
    r"\bguaranteed\s+(?:admission|acceptance|job\s+placement|employment|salary|career\s+outcomes)\b",
    r"\b100%\s+(?:acceptance|placement|employment|admission)\b",
    r"\byou\s+will\s+be\s+admitted\b",
    r"\bguarantees?\s+(?:admission|acceptance)\b",
]


class ComplianceService:
    def validate_asset(self, asset_type: str, channel: str | None, content: dict) -> list[dict]:
        violations = []
        normalized = " ".join(str(value) for value in content.values())
        for pattern in GUARANTEE_PATTERNS:
            if re.search(pattern, normalized, flags=re.IGNORECASE):
                if re.search(r"\b(?:not|isn't|doesn't)\s+(?:guaranteed|promise)", normalized, flags=re.IGNORECASE):
                    continue
                violations.append({
                    "rule_code": "PROHIBITED_CLAIM",
                    "field": "*",
                    "message": "Copy must not promise admission or employment outcomes.",
                    "severity": "blocking",
                })
                break

        if channel == "Google Search":
            headline = str(content.get("headline", ""))
            description = str(content.get("description", ""))
            if not 1 <= len(headline) <= 30:
                violations.append({"rule_code": "GOOGLE_HEADLINE_LENGTH", "field": "headline",
                                   "message": "Google headlines must contain 1-30 characters.", "severity": "blocking"})
            if not 1 <= len(description) <= 90:
                violations.append({"rule_code": "GOOGLE_DESCRIPTION_LENGTH", "field": "description",
                                   "message": "Google descriptions must contain 1-90 characters.", "severity": "blocking"})

        if asset_type == "REGISTRATION_FORM":
            if content.get("email_consent") != "true":
                violations.append({"rule_code": "EMAIL_CONSENT_REQUIRED", "field": "email_consent",
                                   "message": "The registration form must include explicit email consent.", "severity": "blocking"})
            if content.get("consent_default") == "true":
                violations.append({"rule_code": "EMAIL_CONSENT_PRESELECTED", "field": "consent_default",
                                   "message": "Email consent must not be preselected.", "severity": "blocking"})
        return violations


def compliance_checks(asset_type: str, channel: str | None, content: dict) -> list[dict]:
    violations = ComplianceService().validate_asset(asset_type, channel, content)
    names = []
    if channel == "Google Search":
        names += [("Headline length", "GOOGLE_HEADLINE_LENGTH"), ("Description length", "GOOGLE_DESCRIPTION_LENGTH")]
    if asset_type == "REGISTRATION_FORM":
        names += [("Explicit email consent", "EMAIL_CONSENT_REQUIRED")]
    names += [("No prohibited guarantees", "PROHIBITED_CLAIM")]
    codes = {v["rule_code"] for v in violations}
    return [{"name": name, "passed": code not in codes,
             "message": "Passed." if code not in codes else next(v["message"] for v in violations if v["rule_code"] == code)}
            for name, code in names]
