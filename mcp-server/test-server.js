#!/usr/bin/env node

/**
 * Simple test script to verify MCP server functionality
 * Run with: node test-server.js
 */

import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('Testing Git Capabilities MCP Server...\n');

const server = spawn('node', [path.join(__dirname, 'index.js')]);

let output = '';
let errorOutput = '';

server.stdout.on('data', (data) => {
  output += data.toString();
  console.log('STDOUT:', data.toString());
});

server.stderr.on('data', (data) => {
  errorOutput += data.toString();
  console.log('STDERR:', data.toString());
});

// Send MCP protocol initialization
const initRequest = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: {
      name: 'test-client',
      version: '1.0.0',
    },
  },
};

// Send list tools request
const listToolsRequest = {
  jsonrpc: '2.0',
  id: 2,
  method: 'tools/list',
  params: {},
};

setTimeout(() => {
  console.log('\n--- Sending initialize request ---');
  server.stdin.write(JSON.stringify(initRequest) + '\n');

  setTimeout(() => {
    console.log('\n--- Sending list tools request ---');
    server.stdin.write(JSON.stringify(listToolsRequest) + '\n');

    setTimeout(() => {
      console.log('\n--- Test complete ---');
      console.log('Server is working if you see tool definitions above.');
      server.kill();
      process.exit(0);
    }, 2000);
  }, 1000);
}, 1000);

server.on('close', (code) => {
  console.log(`\nServer process exited with code ${code}`);
});

// Handle cleanup
process.on('SIGINT', () => {
  server.kill();
  process.exit(0);
});
