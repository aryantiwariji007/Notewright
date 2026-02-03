"""Email draft generation service using Claude API."""

from dataclasses import dataclass
from enum import Enum

from anthropic import Anthropic

from src.config import get_settings

settings = get_settings()


class EmailStyle(str, Enum):
    """Email style options."""
    FORMAL = "formal"
    PROFESSIONAL = "professional"
    CASUAL = "casual"


@dataclass
class EmailDraftRequest:
    """Request for generating an email draft."""
    recipients: list[str]
    style: EmailStyle = EmailStyle.PROFESSIONAL
    greeting_template: str = "Hi {name},"
    signature_template: str = "Best regards,"
    user_name: str = ""
    note_summary: str = ""
    action_items: list[str] | None = None
    key_points: list[str] | None = None


@dataclass
class EmailDraftResponse:
    """Response containing the generated email draft."""
    subject: str
    body: str
    recipients: list[str]


# Style-specific templates
STYLE_TEMPLATES = {
    EmailStyle.FORMAL: {
        "greeting_options": ["Dear {name},", "Dear Mr./Ms. {name},"],
        "signature_options": ["Sincerely,", "Respectfully,", "Yours faithfully,"],
        "tone": "formal and professional, using complete sentences and proper business language",
    },
    EmailStyle.PROFESSIONAL: {
        "greeting_options": ["Hi {name},", "Hello {name},"],
        "signature_options": ["Best regards,", "Kind regards,", "Best,"],
        "tone": "professional but friendly, clear and concise",
    },
    EmailStyle.CASUAL: {
        "greeting_options": ["Hey {name},", "Hi {name}!"],
        "signature_options": ["Thanks,", "Cheers,", "Talk soon,"],
        "tone": "casual and friendly, conversational style",
    },
}


EMAIL_DRAFT_PROMPT = """Generate a professional email draft based on the following note summary and details.

<note_summary>
{note_summary}
</note_summary>

{action_items_section}

{key_points_section}

Email Configuration:
- Style: {style} ({tone})
- Recipients: {recipients}
- Greeting: {greeting}
- Signature: {signature}
- Sender name: {user_name}

Instructions:
1. Create a clear, concise subject line that captures the main topic
2. Use the specified greeting with the first recipient's name
3. Write 2-4 paragraphs maximum:
   - Opening: Brief context or thank you if appropriate
   - Body: Key points from the summary (use bullet points for multiple items)
   - If there are action items, include them clearly
   - Closing: Any next steps or call to action
4. End with the specified signature and sender name
5. Match the {style} tone throughout

Respond with a JSON object in this exact format:
{{
    "subject": "Clear subject line here",
    "body": "Full email body with proper formatting\\n\\nUse double newlines for paragraphs"
}}

Important:
- Keep the email concise (under 300 words ideally)
- Use bullet points (•) for lists within the body
- Include action items if provided
- Make it ready to copy/paste into an email client
- Respond ONLY with the JSON object, no additional text"""


class EmailDraftService:
    """Service for generating email drafts using Claude API."""

    def __init__(self, api_key: str | None = None):
        self.api_key = api_key or settings.anthropic_api_key
        self._client: Anthropic | None = None

    @property
    def client(self) -> Anthropic:
        """Lazy-load the Anthropic client."""
        if self._client is None:
            if not self.api_key:
                raise ValueError("Anthropic API key not configured")
            self._client = Anthropic(api_key=self.api_key)
        return self._client

    def generate_draft(self, request: EmailDraftRequest) -> EmailDraftResponse:
        """
        Generate an email draft from note content.

        Args:
            request: EmailDraftRequest with recipients, style, and note content

        Returns:
            EmailDraftResponse with subject and body
        """
        if not request.note_summary:
            raise ValueError("Note summary is required to generate email draft")

        if not request.recipients:
            raise ValueError("At least one recipient is required")

        # Get style-specific settings
        style_config = STYLE_TEMPLATES.get(request.style, STYLE_TEMPLATES[EmailStyle.PROFESSIONAL])

        # Build action items section
        action_items_section = ""
        if request.action_items:
            items_list = "\n".join(f"- {item}" for item in request.action_items)
            action_items_section = f"<action_items>\n{items_list}\n</action_items>"

        # Build key points section
        key_points_section = ""
        if request.key_points:
            points_list = "\n".join(f"- {point}" for point in request.key_points)
            key_points_section = f"<key_points>\n{points_list}\n</key_points>"

        # Format greeting with first recipient name
        first_recipient = request.recipients[0] if request.recipients else "there"
        greeting = request.greeting_template.format(name=first_recipient)

        # Format signature
        signature = request.signature_template
        if request.user_name:
            signature = f"{signature}\n{request.user_name}"

        prompt = EMAIL_DRAFT_PROMPT.format(
            note_summary=request.note_summary,
            action_items_section=action_items_section or "No specific action items.",
            key_points_section=key_points_section or "No additional key points.",
            style=request.style.value,
            tone=style_config["tone"],
            recipients=", ".join(request.recipients),
            greeting=greeting,
            signature=signature,
            user_name=request.user_name or "[Your name]",
        )

        try:
            response = self.client.messages.create(
                model="claude-sonnet-4-20250514",
                max_tokens=1000,
                messages=[
                    {"role": "user", "content": prompt}
                ],
            )

            response_text = response.content[0].text.strip()
            result = self._parse_response(response_text)

            return EmailDraftResponse(
                subject=result.get("subject", "Follow-up"),
                body=result.get("body", ""),
                recipients=request.recipients,
            )

        except Exception as e:
            print(f"Email draft generation error: {e}")
            # Return a basic template on error
            return EmailDraftResponse(
                subject="Follow-up",
                body=f"{greeting}\n\nRegarding our recent discussion:\n\n{request.note_summary[:500]}\n\n{signature}",
                recipients=request.recipients,
            )

    def _parse_response(self, response_text: str) -> dict:
        """Parse the JSON response from Claude."""
        import json

        try:
            # Handle case where response might have markdown code blocks
            if "```json" in response_text:
                start = response_text.find("```json") + 7
                end = response_text.find("```", start)
                response_text = response_text[start:end].strip()
            elif "```" in response_text:
                start = response_text.find("```") + 3
                end = response_text.find("```", start)
                response_text = response_text[start:end].strip()

            return json.loads(response_text)

        except json.JSONDecodeError as e:
            print(f"Failed to parse email draft response: {e}")
            return {"subject": "Follow-up", "body": response_text}


# Singleton instance
_email_draft_service: EmailDraftService | None = None


def get_email_draft_service() -> EmailDraftService:
    """Get or create email draft service instance."""
    global _email_draft_service
    if _email_draft_service is None:
        _email_draft_service = EmailDraftService()
    return _email_draft_service
