"""Claude API analysis service for intelligent note processing."""

import json
from dataclasses import dataclass
from enum import Enum

from anthropic import Anthropic

from src.config import get_settings

settings = get_settings()


class NoteClassification(str, Enum):
    """Classification types for notes."""
    MEETING = "meeting"
    IDEA = "idea"
    FEATURE_REQUEST = "feature_request"
    GENERAL = "general"


class Priority(str, Enum):
    """Priority levels."""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


@dataclass
class ActionItemResult:
    """Extracted action item."""
    content: str
    assignee: str | None = None
    due_date: str | None = None  # ISO format date string
    priority: str = "medium"


@dataclass
class CustomerMention:
    """Detected customer/company mention."""
    name: str
    company: str | None = None
    role: str | None = None
    confidence: float = 1.0


@dataclass
class ReminderResult:
    """Extracted reminder/follow-up."""
    content: str
    due_date: str | None = None
    context: str | None = None


@dataclass
class AnalysisResult:
    """Complete analysis result from Claude."""
    summary: str
    note_type: str
    action_items: list[ActionItemResult]
    key_information: list[str]
    customers: list[CustomerMention]
    companies: list[str]
    tags_suggested: list[str]
    sentiment: str | None = None
    reminders: list[ReminderResult] | None = None


# Default prompt (no user context)
ANALYSIS_PROMPT = """Analyze the following note content and extract structured information.

The note has been extracted from a handwritten or printed document and is formatted in Markdown.

<note_content>
{content}
</note_content>

Please analyze this note and provide:

1. **Summary**: A concise 2-3 sentence summary of the main points
2. **Classification**: Classify as one of: "meeting", "idea", "feature_request", or "general"
3. **Action Items**: Extract any tasks, todos, or follow-ups. For each include:
   - The action/task description
   - Who it's assigned to (if mentioned)
   - Due date (if mentioned, in YYYY-MM-DD format)
   - Priority (low/medium/high/urgent based on context)
4. **Key Information**: Important facts, decisions, dates, or numbers mentioned
5. **Customers/People**: Any customer names, company names, or people mentioned
6. **Suggested Tags**: Relevant tags for categorization

Additional context for extracted notes:
- Text marked as [unclear: ...] indicates portions that were difficult to read - interpret based on context
- [diagram: ...] markers indicate visual elements that were present in the original document
- The Markdown formatting reflects the original structure of the handwritten/printed note

Respond with a JSON object in this exact format:
{{
    "summary": "Brief summary of the note content...",
    "note_type": "meeting|idea|feature_request|general",
    "action_items": [
        {{
            "content": "Description of the task",
            "assignee": "Person name or null",
            "due_date": "YYYY-MM-DD or null",
            "priority": "low|medium|high|urgent"
        }}
    ],
    "key_information": [
        "Key point 1",
        "Key point 2"
    ],
    "customers": [
        {{
            "name": "Person or company name",
            "company": "Company name or null",
            "role": "Their role or null"
        }}
    ],
    "companies": ["Company A", "Company B"],
    "tags_suggested": ["tag1", "tag2"],
    "sentiment": "positive|neutral|negative"
}}

Important:
- Only include action items that are clearly actionable tasks
- Be conservative with priority - only mark as "urgent" or "high" if explicitly indicated
- Extract actual names mentioned, don't infer or guess
- If no action items exist, return an empty array
- Respond ONLY with the JSON object, no additional text"""


# Context-aware prompt (when user provides context)
CONTEXT_AWARE_PROMPT = """The user captured this note and provided the following context about what it is:

<user_context>
{user_context}
</user_context>

<note_content>
{content}
</note_content>

Based on the user's context, analyze this note and extract relevant information.
{extraction_instructions}

Additional context for extracted notes:
- Text marked as [unclear: ...] indicates portions that were difficult to read - interpret based on context
- [diagram: ...] markers indicate visual elements that were present in the original document
- Use the user's context to understand what matters - focus on information relevant to their stated purpose

Respond with a JSON object in this exact format:
{{
    "summary": "Brief summary focused on the user's context...",
    "note_type": "meeting|idea|feature_request|general",
    "action_items": [
        {{
            "content": "Description of the task",
            "assignee": "Person name or null",
            "due_date": "YYYY-MM-DD or null",
            "priority": "low|medium|high|urgent"
        }}
    ],
    "reminders": [
        {{
            "content": "What to remember or follow up on",
            "due_date": "YYYY-MM-DD or null",
            "context": "Why this is important"
        }}
    ],
    "key_information": [
        "Key point 1",
        "Key point 2"
    ],
    "customers": [
        {{
            "name": "Person or company name",
            "company": "Company name or null",
            "role": "Their role or null"
        }}
    ],
    "companies": ["Company A", "Company B"],
    "tags_suggested": ["tag1", "tag2"],
    "sentiment": "positive|neutral|negative"
}}

Important:
- Focus extraction on what's relevant to the user's stated context
- Only include action items that are clearly actionable tasks
- Be conservative with priority - only mark as "urgent" or "high" if explicitly indicated
- If something is unclear, note it in key_information rather than guessing
- Respond ONLY with the JSON object, no additional text"""


class ClaudeAnalysisService:
    """Service for analyzing note content using Claude API."""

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

    def analyze(
        self,
        content: str,
        user_context: str | None = None,
        output_preferences: dict | None = None,
    ) -> AnalysisResult:
        """
        Analyze note content and extract structured information.

        Args:
            content: The note text to analyze
            user_context: User-provided context about what this note is about
            output_preferences: What to extract (action_items, reminders, key_information)

        Returns:
            AnalysisResult with extracted information
        """
        if not content or not content.strip():
            return AnalysisResult(
                summary="Empty note",
                note_type="general",
                action_items=[],
                key_information=[],
                customers=[],
                companies=[],
                tags_suggested=[],
            )

        # Truncate very long content to stay within token limits
        max_content_length = 15000
        if len(content) > max_content_length:
            content = content[:max_content_length] + "\n\n[Content truncated...]"

        # Build prompt based on whether user provided context
        if user_context:
            # Build extraction instructions based on preferences
            extraction_parts = []
            prefs = output_preferences or {}

            if prefs.get("action_items", True):
                extraction_parts.append(
                    "- **Action Items**: Tasks, todos, or follow-ups with assignee, due date, and priority"
                )
            if prefs.get("reminders", True):
                extraction_parts.append(
                    "- **Reminders**: Things to remember or follow up on, with dates if mentioned"
                )
            if prefs.get("key_information", True):
                extraction_parts.append(
                    "- **Key Information**: Important facts, decisions, dates, or numbers"
                )

            extraction_instructions = (
                "The user wants you to extract:\n" + "\n".join(extraction_parts)
                if extraction_parts
                else "Extract all relevant information based on the context."
            )

            prompt = CONTEXT_AWARE_PROMPT.format(
                user_context=user_context,
                content=content,
                extraction_instructions=extraction_instructions,
            )
        else:
            prompt = ANALYSIS_PROMPT.format(content=content)

        try:
            response = self.client.messages.create(
                model="claude-sonnet-4-20250514",
                max_tokens=2000,
                messages=[
                    {"role": "user", "content": prompt}
                ],
            )

            # Extract the response text
            response_text = response.content[0].text.strip()

            # Parse JSON response
            result = self._parse_response(response_text)
            return result

        except Exception as e:
            # Return a minimal result on error
            print(f"Claude analysis error: {e}")
            return AnalysisResult(
                summary=content[:200] + "..." if len(content) > 200 else content,
                note_type="general",
                action_items=[],
                key_information=[],
                customers=[],
                companies=[],
                tags_suggested=[],
            )

    def _parse_response(self, response_text: str) -> AnalysisResult:
        """Parse the JSON response from Claude."""
        # Try to extract JSON from the response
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

            data = json.loads(response_text)

            # Parse action items
            action_items = []
            for item in data.get("action_items", []):
                action_items.append(ActionItemResult(
                    content=item.get("content", ""),
                    assignee=item.get("assignee"),
                    due_date=item.get("due_date"),
                    priority=item.get("priority", "medium"),
                ))

            # Parse customers
            customers = []
            for cust in data.get("customers", []):
                if isinstance(cust, dict):
                    customers.append(CustomerMention(
                        name=cust.get("name", ""),
                        company=cust.get("company"),
                        role=cust.get("role"),
                    ))
                elif isinstance(cust, str):
                    customers.append(CustomerMention(name=cust))

            # Parse reminders
            reminders = []
            for rem in data.get("reminders", []):
                if isinstance(rem, dict):
                    reminders.append(ReminderResult(
                        content=rem.get("content", ""),
                        due_date=rem.get("due_date"),
                        context=rem.get("context"),
                    ))

            return AnalysisResult(
                summary=data.get("summary", ""),
                note_type=data.get("note_type", "general"),
                action_items=action_items,
                key_information=data.get("key_information", []),
                customers=customers,
                companies=data.get("companies", []),
                tags_suggested=data.get("tags_suggested", []),
                sentiment=data.get("sentiment"),
                reminders=reminders if reminders else None,
            )

        except json.JSONDecodeError as e:
            print(f"Failed to parse Claude response: {e}")
            print(f"Response was: {response_text[:500]}")
            # Return minimal result
            return AnalysisResult(
                summary=response_text[:200] if response_text else "",
                note_type="general",
                action_items=[],
                key_information=[],
                customers=[],
                companies=[],
                tags_suggested=[],
            )


# Singleton instance
_analysis_service: ClaudeAnalysisService | None = None


def get_analysis_service() -> ClaudeAnalysisService:
    """Get or create analysis service instance."""
    global _analysis_service
    if _analysis_service is None:
        _analysis_service = ClaudeAnalysisService()
    return _analysis_service
