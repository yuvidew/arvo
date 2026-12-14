// AI SDK tool definitions that let a chat agent look things up on the live web.
import { tool } from 'ai';
import { z } from 'zod';
import { safely } from '../../shared/utils/safely.js';
import { MAX_WEB_RESULT_LIMIT } from './firecrawl.constants.js';
import { findDataTools, readPage, runDataTool, searchWeb } from './firecrawl.service.js';
/** Tools exposed to the chat agent. Declared once and reused on chat.agent and streamText. */
export const liveDataTools = {
    findDataTools: tool({
        description: 'Find structured live-data sources for a request: prices, deals, listings, availability (tables, classes, rentals, flights, hotels), odds, reviews, jobs, rankings, leads. Pass the customer\'s request in plain words with location and constraints. Returns tool contracts to use with runDataTool. Call this before searchWeb for these topics.',
        inputSchema: z.object({
            query: z.string().describe('The customer request in plain words, keeping place, dates, sizes and budget.')
        }),
        execute: ({ query }) => safely(() => findDataTools(query))
    }),
    runDataTool: tool({
        description: 'Run a data tool returned by findDataTools. Use the exact provider, capability and option names from its contract; never guess option names.',
        inputSchema: z.object({
            provider: z.string().describe('Provider id exactly as returned by findDataTools.'),
            capability: z.string().describe('Capability id exactly as returned by findDataTools.'),
            options: z.record(z.string(), z.unknown()).optional().describe('Inputs matching the tool contract.')
        }),
        execute: (call) => safely(() => runDataTool(call))
    }),
    searchWeb: tool({
        description: 'Search the live web for current information, news, how-tos or anything with no fitting data tool. Returns titles, links and snippets.',
        inputSchema: z.object({
            query: z.string().describe('A specific search query.'),
            limit: z.number().int().min(1).max(MAX_WEB_RESULT_LIMIT).optional().describe('Number of results (default 5).')
        }),
        execute: ({ query, limit }) => safely(() => searchWeb(query, limit))
    }),
    readPage: tool({
        description: 'Read the main content of one web page as text. Use for a URL the customer gave, or a promising searchWeb result.',
        inputSchema: z.object({
            url: z.url().describe('Full page address.')
        }),
        execute: ({ url }) => safely(() => readPage(url))
    })
};
