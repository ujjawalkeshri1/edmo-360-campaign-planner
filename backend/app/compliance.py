import re
import unicodedata


OUTCOME = r"(?:admission|acceptance|(?:a\s+)?job(?:\s+placement)?|placement|employment|salary|career\s+outcomes|success)"
GUARANTEE_PATTERNS = [
    rf"\b(?:guaranteed|assured|certain)\s+(?:your\s+|a\s+)?{OUTCOME}\b",
    rf"\b100\s*(?:%|percent)\s+{OUTCOME}\b",
    r"\byou(?:\s+will|'ll)\s+(?:definitely\s+)?(?:be\s+)?(?:admitted|accepted|hired|employed)\b",
    rf"\b(?:guarantees?|promises?|assures?)\s+(?:you\s+)?(?:a\s+|your\s+)?{OUTCOME}\b",
    rf"\b{OUTCOME}\s+(?:is\s+|will\s+be\s+|'s\s+)?(?:guaranteed|assured|promised|certain|a\s+certainty)\b",
    rf"\byou(?:\s+will|'ll)\s+(?:definitely\s+)?(?:get|receive|secure|land)\s+(?:a\s+|your\s+)?{OUTCOME}\b",
]


def normalized_claim_text(content: dict) -> str:
    text = unicodedata.normalize("NFKC", " ".join(str(value) for value in content.values())).casefold()
    text = re.sub(r"[\u200b-\u200d\ufeff]", "", text).replace("’", "'")
    return re.sub(r"[\s\-_]+", " ", text)


class ComplianceService:
    def validate_asset(self, asset_type: str, channel: str | None, content: dict) -> list[dict]:
        violations = []
        text = normalized_claim_text(content)
        matches = (match for pattern in GUARANTEE_PATTERNS
                   for match in re.finditer(pattern, text, flags=re.IGNORECASE))
        if any(not re.search(r"\b(?:no|not|never|cannot|can't|won't|don't|isn't|doesn't)\s+$",
                             text[:match.start()], flags=re.IGNORECASE)
               for match in matches):
            violations.append({
                "rule_code": "PROHIBITED_CLAIM",
                "field": "*",
                "message": "Copy must not promise admission or employment outcomes.",
                "severity": "blocking",
            })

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
        names += [("Explicit email consent", "EMAIL_CONSENT_REQUIRED"),
                  ("Email consent not preselected", "EMAIL_CONSENT_PRESELECTED")]
    names += [("No prohibited guarantees", "PROHIBITED_CLAIM")]
    codes = {v["rule_code"] for v in violations}
    return [{"name": name, "passed": code not in codes,
             "message": "Passed." if code not in codes else next(v["message"] for v in violations if v["rule_code"] == code)}
            for name, code in names]
