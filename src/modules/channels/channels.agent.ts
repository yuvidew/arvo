// Factory for the chat agent behind a channel: every channel gets the same model, tools, memory and limits.

import { anthropic } from '@ai-sdk/anthropic'
import { chat, defaultStorage } from '@trigger.dev/sdk/ai'
import { pruneMessages, stepCountIs, type ToolSet } from 'ai'
import { SANDBOX_INSTRUCTIONS } from '../daytona/index.js'
import { GOOGLE_INSTRUCTIONS } from '../google/index.js'
import { PIPEDREAM_INSTRUCTIONS } from '../pipedream/index.js'
import { LIVE_DATA_INSTRUCTIONS, liveDataTools } from '../firecrawl/index.js'
import { AI_MODEL_ID, MAX_AGENT_STEPS } from './channels.constants.js'

/** Channel connector accepted by chat.agent (what chat.channels.custom returns). */
type ChannelConnector = ReturnType<typeof chat.channels.custom>

/** Inputs of createChannelAgent. */
export interface ChannelAgentOptions<TOOLS extends ToolSet> {
  /** Trigger.dev agent id, e.g. "telegram-agent". */
  id: string
  /** The channel connector that feeds this agent. */
  channel: ChannelConnector
  /** The channel's own tools (computer + file tools); live-web tools are added here. */
  channelTools: TOOLS
  /** Short description of where the user is chatting, e.g. "a Telegram chat". */
  surfaceName: string
}

/**
 * Builds the system prompt for a channel.
 * @param surfaceName - Where the user is chatting, e.g. "an iMessage chat".
 * @returns Base persona plus the computer and live-web instructions.
 */
export const buildSystemPrompt = (surfaceName: string): string =>
  `You are a helpful assistant in ${surfaceName}. Keep replies short and plain text (no markdown tables or headings).
Current date and time (UTC): ${new Date().toISOString()}

${SANDBOX_INSTRUCTIONS}

${GOOGLE_INSTRUCTIONS}

${PIPEDREAM_INSTRUCTIONS}

${LIVE_DATA_INSTRUCTIONS}`

/**
 * Creates the chat agent that answers a channel's messages.
 * Each agent keeps one durable session per Clerk user (the connector's session key), and every
 * channel's tools use the same per-Clerk-user computer, so a person's files follow them across channels.
 * `defaultStorage` saves the transcript after each turn and reloads it when a new run boots.
 * @param options - Agent id, connector, tools and surface name.
 * @returns The Trigger.dev chat agent.
 */
export const createChannelAgent = <TOOLS extends ToolSet>({
  id,
  channel,
  channelTools,
  surfaceName
}: ChannelAgentOptions<TOOLS>) => {
  const tools = { ...liveDataTools, ...channelTools }

  return chat.agent({
    id,
    channels: [channel],
    storage: defaultStorage,
    // Declared here too so each tool's schema survives history re-conversion on later turns
    tools,
    // Anthropic binds each stored thinking block to the system prompt + tools it was made with.
    // Old transcripts survive deploys, so any prompt/tool edit would make them fail with
    // "Invalid signature in thinking block". Drop past reasoning from history before each call.
    // Old desktop screenshots are large images the model no longer needs once it has acted on them.
    prepareMessages: ({ messages }) =>
      pruneMessages({
        messages,
        reasoning: 'all',
        toolCalls: [{ type: 'before-last-6-messages', tools: ['computerUse'] }]
      }),
    run: async ({ messages, tools, signal, streamText }) =>
      // streamText comes from the run argument so transcript/system-prompt options are applied
      streamText({
        model: anthropic(AI_MODEL_ID),
        // Built per turn so "now" is current even when the worker has been alive for hours
        system: buildSystemPrompt(surfaceName),
        messages,
        tools,
        // Cap tool loops so one question cannot burn unbounded credits
        stopWhen: stepCountIs(MAX_AGENT_STEPS),
        abortSignal: signal
      })
  })
}
