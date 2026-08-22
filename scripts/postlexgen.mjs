// lex-cli always emits a standalone XrpcClient in index.ts that references
// com.atproto.* types we never generated (we only feed it our own lexicon,
// since @atproto/api's Agent already covers the standard XRPC surface), and
// unused BlobRef/CID imports in the record type file — both fail typecheck
// under this project's strict tsconfig. Strip them after every regen.
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';

const indexPath = 'src/lexicons/types/index.ts';
if (existsSync(indexPath)) unlinkSync(indexPath);

const snippetPath = 'src/lexicons/types/types/com/pixlalima/snippet.ts';
const src = readFileSync(snippetPath, 'utf8');
const cleaned = src
  .replace("import { ValidationResult, BlobRef } from '@atproto/lexicon'", "import { ValidationResult } from '@atproto/lexicon'")
  .replace("import { CID } from 'multiformats/cid'\n", '');
writeFileSync(snippetPath, cleaned);
