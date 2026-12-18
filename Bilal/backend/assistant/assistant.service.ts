import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger } from '@nestjs/common';
import { MarketplaceService } from '../marketplace/marketplace.service';
import { ASSISTANT_TOOLS, type SalonSuggestion, runTool } from './assistant.tools';
import { REFUSAL, SCOPE_CLASSIFIER_PROMPT, answerSystemPrompt, keywordScope, looksLikeInjection, screenOutput } from './guardrails';
import { offlineAnswer } from './offline-assistant';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };
export type ChatReply = {
  reply: string;
  mode: 'ai' | 'offline';
  guardrail: 'passed' | 'injection' | 'out_of_scope' | 'output_blocked';
  salons: SalonSuggestion[];
};

const MAX_TOOL_ROUNDS = 3;

@Injectable()
export class AssistantService {
  private readonly logger = new Logger('Assistant');
  private readonly client = process.env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) : null;
  private readonly model = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';
  private readonly appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');

  constructor(private readonly marketplace: MarketplaceService) {}

  async chat(history: ChatMessage[]): Promise<ChatReply> {
    const latest = history[history.length - 1].content;

    // Layer 2 — deterministic prompt-injection screen.
    if (looksLikeInjection(latest)) return this.refuse('injection');

    if (!this.client) {
      if (!keywordScope(latest)) return this.refuse('out_of_scope', 'offline');
      return { ...(await offlineAnswer(this.marketplace, latest, this.appUrl)), mode: 'offline', guardrail: 'passed' };
    }

    try {
      // Layer 3 — model-based scope classification with a strict JSON schema.
      if (!(await this.inScope(history))) return this.refuse('out_of_scope');
      // Layer 4 — grounded answer with read-only tools.
      const { text, salons } = await this.answer(history);
      // Layer 5 — output screening.
      const screened = screenOutput(text, this.appUrl);
      if (!screened.ok) return this.refuse('output_blocked');
      return { reply: screened.text, mode: 'ai', guardrail: 'passed', salons: dedupe(salons) };
    } catch (error) {
      this.logger.warn(`AI unavailable, using offline assistant: ${error instanceof Error ? error.message : error}`);
      if (!keywordScope(latest)) return this.refuse('out_of_scope', 'offline');
      return { ...(await offlineAnswer(this.marketplace, latest, this.appUrl)), mode: 'offline', guardrail: 'passed' };
    }
  }

  private async inScope(history: ChatMessage[]): Promise<boolean> {
    const recent = history.slice(-4).map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n');
    const response = await this.client!.messages.create({
      model: this.model,
      max_tokens: 100,
      system: SCOPE_CLASSIFIER_PROMPT,
      messages: [{ role: 'user', content: `Conversation (classify the last USER message):\n<conversation>\n${recent}\n</conversation>` }],
      output_config: {
        format: {
          type: 'json_schema',
          schema: {
            type: 'object',
            properties: { in_scope: { type: 'boolean' }, reason: { type: 'string' } },
            required: ['in_scope', 'reason'],
            additionalProperties: false,
          },
        },
      },
    });
    const block = response.content.find((b) => b.type === 'text');
    const verdict = JSON.parse(block && block.type === 'text' ? block.text : '{}') as { in_scope?: boolean };
    return verdict.in_scope === true;
  }

  /** Agentic loop: the model may call tools up to MAX_TOOL_ROUNDS times before answering. */
  private async answer(history: ChatMessage[]) {
    const messages: Anthropic.MessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
    const salons: SalonSuggestion[] = [];

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const response = await this.client!.messages.create({
        model: this.model,
        max_tokens: 600,
        system: answerSystemPrompt(this.appUrl),
        tools: ASSISTANT_TOOLS,
        tool_choice: round === MAX_TOOL_ROUNDS ? { type: 'none' } : { type: 'auto' },
        messages,
      });

      const toolCalls = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
      if (response.stop_reason !== 'tool_use' || !toolCalls.length) {
        const text = response.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('\n');
        return { text: text || REFUSAL, salons };
      }

      messages.push({ role: 'assistant', content: response.content });
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const call of toolCalls) {
        const output = await runTool(this.marketplace, call.name, call.input, salons).catch(() => ({ error: 'Invalid tool input' }));
        results.push({ type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(output) });
      }
      messages.push({ role: 'user', content: results });
    }
    return { text: REFUSAL, salons };
  }

  private refuse(guardrail: ChatReply['guardrail'], mode: ChatReply['mode'] = this.client ? 'ai' : 'offline'): ChatReply {
    return { reply: REFUSAL, mode, guardrail, salons: [] };
  }
}

const dedupe = (salons: SalonSuggestion[]) => [...new Map(salons.map((s) => [s.slug, s])).values()].slice(0, 4);
