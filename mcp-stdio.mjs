import readline from 'node:readline';
import { handleRpcMessage } from './src/mcp.js';

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: invalid JSON.' } }) + '\n');
    return;
  }
  const reply = handleRpcMessage(msg);
  if (reply) process.stdout.write(JSON.stringify(reply) + '\n');
});
