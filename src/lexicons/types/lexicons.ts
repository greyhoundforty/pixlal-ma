/**
 * GENERATED CODE - DO NOT MODIFY
 */
import { LexiconDoc, Lexicons } from '@atproto/lexicon'

export const schemaDict = {
  ComPixlalimaSnippet: {
    lexicon: 1,
    id: 'com.pixlalima.snippet',
    defs: {
      main: {
        type: 'record',
        description:
          'A stored code snippet. The rkey is a TID, so lexical rkey order is creation order.',
        key: 'tid',
        record: {
          type: 'object',
          required: ['title', 'lang', 'code', 'createdAt'],
          properties: {
            title: {
              type: 'string',
              maxGraphemes: 200,
              maxLength: 2000,
            },
            filename: {
              type: 'string',
              maxGraphemes: 120,
              maxLength: 1200,
            },
            lang: {
              type: 'string',
              description:
                "Display name of the language, matching the app's picker.",
              knownValues: [
                'TypeScript',
                'JavaScript',
                'Python',
                'Go',
                'Rust',
                'Bash',
                'SQL',
              ],
            },
            description: {
              type: 'string',
              maxGraphemes: 500,
              maxLength: 5000,
            },
            code: {
              type: 'string',
              maxLength: 65536,
            },
            notes: {
              type: 'string',
              description: 'Markdown.',
              maxLength: 20000,
            },
            tags: {
              type: 'array',
              maxLength: 16,
              items: {
                type: 'string',
                maxGraphemes: 40,
                maxLength: 400,
              },
            },
            createdAt: {
              type: 'string',
              format: 'datetime',
            },
            updatedAt: {
              type: 'string',
              format: 'datetime',
            },
          },
        },
      },
    },
  },
} as const satisfies Record<string, LexiconDoc>

export const schemas = Object.values(schemaDict)
export const lexicons: Lexicons = new Lexicons(schemas)
export const ids = { ComPixlalimaSnippet: 'com.pixlalima.snippet' }
