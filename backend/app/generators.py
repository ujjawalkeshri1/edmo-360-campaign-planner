import os
from abc import ABC, abstractmethod


class TextGenerator(ABC):
    @abstractmethod
    def generate_ad_copy(self, campaign, channel, variant=1): pass
    @abstractmethod
    def generate_landing_page(self, campaign, variant=1): pass
    @abstractmethod
    def generate_registration_form(self, campaign, variant=1): pass
    @abstractmethod
    def regenerate_asset(self, campaign, asset_type, channel, version): pass


class TemplateGenerator(TextGenerator):
    def generate_ad_copy(self, campaign, channel, variant=1):
        shift = "" if variant == 1 else ("Take the next step" if variant == 2 else "See what is possible")
        headline = {
            "Google Search": f"Explore {campaign.program}",
            "Meta Ads": f"{campaign.program}: Discover More",
            "LinkedIn Ads": f"Advance with {campaign.program}",
            "Retargeting": f"Revisit {campaign.event_type}",
            "Organic Social": f"{campaign.program} {campaign.event_type}",
            "Email Marketing": f"You are invited: {campaign.program}",
        }.get(channel, f"Discover {campaign.program}")
        if variant != 1:
            headline = f"{shift}: {campaign.program}"
        headline = headline[:30]
        description = f"Learn about {campaign.program} and join {campaign.title}. {shift or 'Reserve your place'}."
        description = description[:90]
        return {"headline": headline, "description": description,
                "primary_text": f"{campaign.title} is designed for {campaign.audience}.",
                "subject": f"Invitation: {campaign.title}",
                "body": f"Explore {campaign.program} at {campaign.institution}.",
                "call_to_action": "Register now"}

    def generate_landing_page(self, campaign, variant=1):
        intro = "Meet faculty and explore a learning experience built around you." if variant == 1 else "Ask questions and discover how the program fits your goals."
        return {"hero_title": campaign.title,
                "subtitle": "A new perspective. A world of possibilities.",
                "description": intro,
                "benefits": "Meet expert faculty\nExplore flexible learning\nGet your questions answered",
                "event_details": f"{campaign.event_datetime.isoformat()} · {campaign.timezone}",
                "call_to_action": "Reserve your place"}

    def generate_registration_form(self, campaign, variant=1):
        return {"name": "Event registration", "label": "Email consent", "type": "checkbox",
                "required": "false", "default_checked": "false",
                "consent_purpose": "Optional updates about this event and related programs",
                "first_name": "true", "last_name": "true", "email": "true",
                "program_interest": "true", "email_consent": "true", "consent_default": "false"}

    def regenerate_asset(self, campaign, asset_type, channel, version):
        variant = (version % 3) + 1
        if asset_type == "AD":
            return self.generate_ad_copy(campaign, channel, variant)
        if asset_type == "LANDING_PAGE":
            return self.generate_landing_page(campaign, variant)
        return self.generate_registration_form(campaign, variant)


class LLMGenerator(TextGenerator):
    def generate_ad_copy(self, campaign, channel, variant=1):
        raise RuntimeError("LLM_GENERATOR_NOT_CONFIGURED")
    def generate_landing_page(self, campaign, variant=1):
        raise RuntimeError("LLM_GENERATOR_NOT_CONFIGURED")
    def generate_registration_form(self, campaign, variant=1):
        raise RuntimeError("LLM_GENERATOR_NOT_CONFIGURED")
    def regenerate_asset(self, campaign, asset_type, channel, version):
        raise RuntimeError("LLM_GENERATOR_NOT_CONFIGURED")


def get_generator():
    if os.getenv("GENERATOR_PROVIDER", "template").lower() == "llm":
        raise RuntimeError("LLM provider adapter is not configured")
    return TemplateGenerator()
