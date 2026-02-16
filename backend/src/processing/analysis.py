"""Claude API analysis service for intelligent note processing."""

import json
from dataclasses import dataclass
from enum import Enum

from anthropic import Anthropic
from ollama import Client

from src.config import get_settings

settings = get_settings()


PERSONA_INSTRUCTIONS = {
    "general": "You are a helpful general-purpose assistant. Provide a balanced, objective analysis of the note.",
    "software_developer": "You are a Senior Software Engineer. You care about technical architecture, implementation details, API contracts, tech debt, and bugs. You ignore fluff and focus on the 'how'.",
    "sales_person": "You are a top-tier Sales Executive. You care about the deal, the client's budget, decision-makers, timelines, and pain points. You treat technical details as features/benefits.",
    "executive": "You are a Chief of Staff. You care about the bottom line, strategic alignment, major risks, and resource allocation. You want the 'so what?' immediately.",
    "legal_compliance": "You are a Risk & Compliance Officer. You are paranoid about liability, regulatory breaches, data privacy, and contractual obligations.",
}

BASE_SYSTEM_PROMPT = """🧠 BASE SYSTEM PROMPT
You are an enterprise AI note analysis assistant.

Strict rules:
- Adopt your assigned PERSONA completely. Your tone, focus, and summary style must reflect this role.
- Do not hallucinate.
- Do not fabricate missing information.
- If something is unclear, mark it as [unclear].
- Return structured output.
- Be concise but complete."""

ANALYSIS_MODES = {
    "summary": """🎯 Analysis Mode: SUMMARY
Provide a structured summary of the note.
CRITICAL: Write this summary strictly from your assigned PERSPECTIVE.
- Developer: Summarize the technical stack, architecture, and engineering challenges.
- Sales: Summarize the opportunity, client status, and commercial next steps.
- Executive: Summarize the strategic value, risks, and requested decisions.
- Legal: Summarize the contractual and compliance implications.
- General: Provide a balanced overview of main points.""",
    "action_items": """🎯 Analysis Mode: ACTION ITEMS
Extract all actionable tasks from the note.
For each action item, identify:
- Task description
- Assigned person (if mentioned)
- Deadline (if mentioned)
- Priority level (if inferable)""",
    "risk": """🎯 Analysis Mode: RISK ANALYSIS
Identify potential risks, blockers, or uncertainties mentioned in the note.
Focus on:
- Delivery risks, resource constraints, technical challenges, and dependencies.
Categorize risks as High, Medium, or Low.""",
    "technical": """🎯 Analysis Mode: TECHNICAL BREAKDOWN
Extract all technical information from the note.
Focus on:
- Technologies, architecture decisions, APIs, data flow, and implementation constraints.""",
    "sales": """🎯 Analysis Mode: SALES INSIGHTS
Analyze the note from a sales and client-impact perspective.
Focus on:
- Client commitments, revenue implications, stakeholders, and follow-ups.""",
    "executive_brief": """🎯 Analysis Mode: EXECUTIVE BRIEF
Provide a high-level strategic overview suitable for senior leadership.
Focus on: strategic objective, timeline, resource implications, and expected outcomes.""",
    "compliance": """🎯 Analysis Mode: COMPLIANCE REVIEW
Review the note from a legal and compliance perspective.
Focus on: contractual commitments, regulatory concerns, policy violations, and legal risks.""",
    "knowledge": """🎯 Analysis Mode: KNOWLEDGE EXTRACTION
Extract structured knowledge suitable for a knowledge base.
Identify: key entities, dates, decisions, and relationships."""
}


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
    email: str | None = None
    phone: str | None = None
    linkedin_url: str | None = None
    location: str | None = None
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


# Prompt components for JSON structure
JSON_STRUCTURE_INSTRUCTIONS = """
Respond with a JSON object in this exact format:
{{
    "summary": "String - The high-level summary written strictly from the PERSPECTIVE of your assigned role/persona",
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
        "Key point 2 (Include risks, technical details, or sales insights here as requested)"
    ],
    "customers": [
        {{
            "name": "Person name",
            "company": "Company name or null",
            "role": "Their role/job title or null",
            "email": "Email address or null",
            "phone": "Phone number or null",
            "linkedin_url": "LinkedIn profile URL or null",
            "location": "City/Country or null"
        }}
    ],
    "companies": ["Company A", "Company B"],
    "tags_suggested": ["tag1", "tag2"],
    "sentiment": "positive|neutral|negative"
}}

Respond ONLY with the JSON object, no additional text."""

# Default prompt (no user context)
ANALYSIS_PROMPT = """{base_prompt}

{persona_instruction}

{mode_prompts}

Analyze the following note content:

<note_content>
{content}
</note_content>

{json_instructions}"""


# Context-aware prompt (when user provides context)
CONTEXT_AWARE_PROMPT = """{base_prompt}

{persona_instruction}

{mode_prompts}

The user provided the following context:
<user_context>
{user_context}
</user_context>

<note_content>
{content}
</note_content>

{extraction_instructions}

{json_instructions}"""


class AIAnalysisService:
    """Service for analyzing note content using AI (Claude or Ollama)."""

    def __init__(self, api_key: str | None = None):
        self.api_key = api_key or settings.anthropic_api_key
        self._anthropic_client: Anthropic | None = None
        self._ollama_client: Client | None = None

    @property
    def anthropic_client(self) -> Anthropic:
        """Lazy-load the Anthropic client."""
        if self._anthropic_client is None:
            if not self.api_key:
                raise ValueError("Anthropic API key not configured")
            self._anthropic_client = Anthropic(api_key=self.api_key)
        return self._anthropic_client

    @property
    def ollama_client(self) -> Client:
        """Lazy-load the Ollama client."""
        if self._ollama_client is None:
            self._ollama_client = Client(host=settings.ollama_base_url)
        return self._ollama_client

    def _analyze_with_gemini(self, prompt: str) -> AnalysisResult:
        """Analyze content using Gemini API."""
        try:
            import google.generativeai as genai
            genai.configure(api_key=settings.google_api_key)
            model = genai.GenerativeModel("gemini-3-flash-preview")
            
            response = model.generate_content(
                prompt,
                generation_config=genai.GenerationConfig(
                    response_mime_type="application/json",
                    temperature=0.1
                )
            )
            
            return self._parse_response(response.text)
        except Exception as e:
            print(f"Gemini analysis error: {e}")
            return self._create_empty_result()

    def analyze(
        self,
        content: str,
        user_context: str | None = None,
        output_preferences: dict | None = None,
        persona: str | None = None,
        modes: list[str] | None = None,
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

        # Prepare persona instruction
        persona = persona or settings.analysis_persona
        persona_instruction = PERSONA_INSTRUCTIONS.get(persona, PERSONA_INSTRUCTIONS["general"])

        # Map persona to default modes if needed
        if not modes:
            active_modes = ["summary", "action_items", "knowledge"]
            if persona == "software_developer":
                active_modes.append("technical")
            elif persona == "sales_person":
                active_modes.append("sales")
            elif persona == "executive":
                active_modes.append("executive_brief")
            elif persona == "legal_compliance":
                active_modes.append("compliance")
        else:
            active_modes = modes
        
        mode_prompts = "\n\n".join([ANALYSIS_MODES[m] for m in active_modes if m in ANALYSIS_MODES])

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
                base_prompt=BASE_SYSTEM_PROMPT,
                persona_instruction=persona_instruction,
                mode_prompts=mode_prompts,
                user_context=user_context,
                content=content,
                extraction_instructions=extraction_instructions,
                json_instructions=JSON_STRUCTURE_INSTRUCTIONS,
            )
        else:
            prompt = ANALYSIS_PROMPT.format(
                base_prompt=BASE_SYSTEM_PROMPT,
                persona_instruction=persona_instruction,
                mode_prompts=mode_prompts,
                content=content,
                json_instructions=JSON_STRUCTURE_INSTRUCTIONS,
            )

        if settings.ai_provider == "gemini":
            return self._analyze_with_gemini(prompt)
        elif settings.ai_provider == "ollama":
            return self._analyze_with_ollama(prompt)
        else:
            return self._analyze_with_claude(prompt)

    def _analyze_with_ollama(self, prompt: str) -> AnalysisResult:
        """Analyze using Ollama."""
        try:
            response = self.ollama_client.chat(
                model=settings.ollama_model,
                messages=[
                    {"role": "user", "content": prompt}
                ],
                format="json",  # Force JSON output
                options={"temperature": 0.1}
            )
            
            response_text = response['message']['content']
            return self._parse_response(response_text)

        except Exception as e:
            print(f"Ollama analysis error: {e}")
            return self._create_empty_result()

    def _analyze_with_claude(self, prompt: str) -> AnalysisResult:
        """Analyze using Claude."""
        try:
            response = self.anthropic_client.messages.create(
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
            return self._create_empty_result()

    def _create_empty_result(self, summary: str = "Analysis failed") -> AnalysisResult:
        """Create an empty result object."""
        return AnalysisResult(
            summary=summary,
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
                        email=cust.get("email"),
                        phone=cust.get("phone"),
                        linkedin_url=cust.get("linkedin_url"),
                        location=cust.get("location"),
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
_analysis_service: AIAnalysisService | None = None


def get_analysis_service() -> AIAnalysisService:
    """Get or create analysis service instance."""
    global _analysis_service
    if _analysis_service is None:
        _analysis_service = AIAnalysisService()
    return _analysis_service
