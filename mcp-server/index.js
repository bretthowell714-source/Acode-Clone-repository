#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import git from 'isomorphic-git';
import http from 'isomorphic-git/http/node';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Working directory for cloned repositories
const REPOS_DIR = path.join(__dirname, 'repos');

// Ensure repos directory exists
if (!fs.existsSync(REPOS_DIR)) {
  fs.mkdirSync(REPOS_DIR, { recursive: true });
}

class GitCapabilitiesMCPServer {
  constructor() {
    this.server = new Server(
      {
        name: 'git-capabilities-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();

    this.server.onerror = (error) => console.error('[MCP Error]', error);
    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'git_clone',
          description: 'Clone a Git repository to local storage. Supports both public and private repositories with authentication.',
          inputSchema: {
            type: 'object',
            properties: {
              url: {
                type: 'string',
                description: 'Git repository URL (https://github.com/user/repo.git)',
              },
              branch: {
                type: 'string',
                description: 'Branch to clone (defaults to main branch)',
              },
              depth: {
                type: 'number',
                description: 'Shallow clone depth (optional, for faster cloning)',
              },
              username: {
                type: 'string',
                description: 'Username for private repository authentication',
              },
              token: {
                type: 'string',
                description: 'Access token for private repository authentication',
              },
            },
            required: ['url'],
          },
        },
        {
          name: 'git_list_files',
          description: 'List all files in a cloned repository with their paths and metadata.',
          inputSchema: {
            type: 'object',
            properties: {
              repo_name: {
                type: 'string',
                description: 'Repository name (extracted from URL, e.g., "user/repo")',
              },
              directory: {
                type: 'string',
                description: 'Subdirectory to list (defaults to root)',
              },
            },
            required: ['repo_name'],
          },
        },
        {
          name: 'git_read_file',
          description: 'Read the contents of a specific file from a cloned repository.',
          inputSchema: {
            type: 'object',
            properties: {
              repo_name: {
                type: 'string',
                description: 'Repository name (e.g., "user/repo")',
              },
              file_path: {
                type: 'string',
                description: 'Path to file within repository (e.g., "src/main.js")',
              },
            },
            required: ['repo_name', 'file_path'],
          },
        },
        {
          name: 'git_analyze_structure',
          description: 'Analyze repository structure, providing statistics and insights about the codebase.',
          inputSchema: {
            type: 'object',
            properties: {
              repo_name: {
                type: 'string',
                description: 'Repository name (e.g., "user/repo")',
              },
            },
            required: ['repo_name'],
          },
        },
        {
          name: 'git_search',
          description: 'Search for text patterns across all files in a repository.',
          inputSchema: {
            type: 'object',
            properties: {
              repo_name: {
                type: 'string',
                description: 'Repository name (e.g., "user/repo")',
              },
              pattern: {
                type: 'string',
                description: 'Search pattern (supports regex)',
              },
              file_pattern: {
                type: 'string',
                description: 'File pattern to filter (e.g., "*.js", "*.py")',
              },
              case_sensitive: {
                type: 'boolean',
                description: 'Case sensitive search (defaults to false)',
              },
            },
            required: ['repo_name', 'pattern'],
          },
        },
        {
          name: 'git_list_repos',
          description: 'List all cloned repositories available locally.',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
      ],
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const { name, arguments: args } = request.params;

        switch (name) {
          case 'git_clone':
            return await this.handleClone(args);
          case 'git_list_files':
            return await this.handleListFiles(args);
          case 'git_read_file':
            return await this.handleReadFile(args);
          case 'git_analyze_structure':
            return await this.handleAnalyzeStructure(args);
          case 'git_search':
            return await this.handleSearch(args);
          case 'git_list_repos':
            return await this.handleListRepos(args);
          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error.message}`,
            },
          ],
        };
      }
    });
  }

  async handleClone(args) {
    const { url, branch, depth, username, token } = args;

    // Extract repo name from URL
    const repoName = this.extractRepoName(url);
    const dir = path.join(REPOS_DIR, repoName);

    // Check if already cloned
    if (fs.existsSync(dir)) {
      return {
        content: [
          {
            type: 'text',
            text: `Repository already cloned: ${repoName}\nLocation: ${dir}`,
          },
        ],
      };
    }

    // Prepare clone options
    const cloneOptions = {
      fs,
      http,
      dir,
      url,
      singleBranch: true,
      depth: depth || undefined,
    };

    if (branch) {
      cloneOptions.ref = branch;
    }

    if (username && token) {
      cloneOptions.onAuth = () => ({ username, password: token });
    }

    try {
      await git.clone(cloneOptions);

      const stats = await this.getRepoStats(dir);

      return {
        content: [
          {
            type: 'text',
            text: `Successfully cloned: ${repoName}\nLocation: ${dir}\n\nStats:\n- Files: ${stats.fileCount}\n- Directories: ${stats.dirCount}\n- Total size: ${stats.totalSize} bytes`,
          },
        ],
      };
    } catch (error) {
      // Clean up on failure
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
      throw new Error(`Clone failed: ${error.message}`);
    }
  }

  async handleListFiles(args) {
    const { repo_name, directory = '' } = args;
    const dir = path.join(REPOS_DIR, repo_name);

    if (!fs.existsSync(dir)) {
      throw new Error(`Repository not found: ${repo_name}. Use git_clone first.`);
    }

    const targetDir = path.join(dir, directory);
    const files = await this.listFilesRecursive(targetDir, dir);

    const fileList = files.map(f => {
      const stats = fs.statSync(f.fullPath);
      return {
        path: f.relativePath,
        size: stats.size,
        type: stats.isDirectory() ? 'directory' : 'file',
        modified: stats.mtime,
      };
    });

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(fileList, null, 2),
        },
      ],
    };
  }

  async handleReadFile(args) {
    const { repo_name, file_path } = args;
    const dir = path.join(REPOS_DIR, repo_name);
    const filePath = path.join(dir, file_path);

    if (!fs.existsSync(dir)) {
      throw new Error(`Repository not found: ${repo_name}`);
    }

    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${file_path}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const stats = fs.statSync(filePath);

    return {
      content: [
        {
          type: 'text',
          text: `File: ${file_path}\nSize: ${stats.size} bytes\nModified: ${stats.mtime}\n\n--- Content ---\n${content}`,
        },
      ],
    };
  }

  async handleAnalyzeStructure(args) {
    const { repo_name } = args;
    const dir = path.join(REPOS_DIR, repo_name);

    if (!fs.existsSync(dir)) {
      throw new Error(`Repository not found: ${repo_name}`);
    }

    const files = await this.listFilesRecursive(dir, dir);
    const analysis = {
      repo_name,
      total_files: 0,
      total_directories: 0,
      total_size: 0,
      file_types: {},
      largest_files: [],
      directory_structure: {},
    };

    for (const file of files) {
      const stats = fs.statSync(file.fullPath);

      if (stats.isDirectory()) {
        analysis.total_directories++;
      } else {
        analysis.total_files++;
        analysis.total_size += stats.size;

        const ext = path.extname(file.relativePath) || 'no-extension';
        analysis.file_types[ext] = (analysis.file_types[ext] || 0) + 1;

        analysis.largest_files.push({
          path: file.relativePath,
          size: stats.size,
        });
      }
    }

    // Sort and limit largest files
    analysis.largest_files.sort((a, b) => b.size - a.size);
    analysis.largest_files = analysis.largest_files.slice(0, 10);

    return {
      content: [
        {
          type: 'text',
          text: `Repository Analysis: ${repo_name}\n\n${JSON.stringify(analysis, null, 2)}`,
        },
      ],
    };
  }

  async handleSearch(args) {
    const { repo_name, pattern, file_pattern, case_sensitive = false } = args;
    const dir = path.join(REPOS_DIR, repo_name);

    if (!fs.existsSync(dir)) {
      throw new Error(`Repository not found: ${repo_name}`);
    }

    const files = await this.listFilesRecursive(dir, dir);
    const results = [];
    const regex = new RegExp(pattern, case_sensitive ? 'g' : 'gi');

    for (const file of files) {
      const stats = fs.statSync(file.fullPath);

      if (stats.isDirectory()) continue;

      // Filter by file pattern if provided
      if (file_pattern) {
        const filePatternRegex = new RegExp(file_pattern.replace(/\*/g, '.*'));
        if (!filePatternRegex.test(file.relativePath)) continue;
      }

      try {
        const content = fs.readFileSync(file.fullPath, 'utf-8');
        const lines = content.split('\n');

        lines.forEach((line, lineNum) => {
          if (regex.test(line)) {
            results.push({
              file: file.relativePath,
              line: lineNum + 1,
              content: line.trim(),
            });
          }
        });
      } catch (error) {
        // Skip binary or unreadable files
        continue;
      }
    }

    return {
      content: [
        {
          type: 'text',
          text: `Search Results (${results.length} matches):\n\n${JSON.stringify(results, null, 2)}`,
        },
      ],
    };
  }

  async handleListRepos(args) {
    const repos = fs.readdirSync(REPOS_DIR)
      .filter(name => {
        const dir = path.join(REPOS_DIR, name);
        return fs.statSync(dir).isDirectory();
      });

    const repoList = [];
    for (const repo of repos) {
      const dir = path.join(REPOS_DIR, repo);
      const stats = await this.getRepoStats(dir);
      repoList.push({
        name: repo,
        path: dir,
        ...stats,
      });
    }

    return {
      content: [
        {
          type: 'text',
          text: `Cloned Repositories (${repoList.length}):\n\n${JSON.stringify(repoList, null, 2)}`,
        },
      ],
    };
  }

  // Helper methods
  extractRepoName(url) {
    const match = url.match(/([^\/]+\/[^\/]+?)(\.git)?$/);
    return match ? match[1].replace('.git', '') : 'unknown-repo';
  }

  async listFilesRecursive(dir, baseDir) {
    const files = [];

    const walk = (currentDir) => {
      const entries = fs.readdirSync(currentDir, { withFileTypes: true });

      for (const entry of entries) {
        // Skip .git directory
        if (entry.name === '.git') continue;

        const fullPath = path.join(currentDir, entry.name);
        const relativePath = path.relative(baseDir, fullPath);

        files.push({ fullPath, relativePath });

        if (entry.isDirectory()) {
          walk(fullPath);
        }
      }
    };

    walk(dir);
    return files;
  }

  async getRepoStats(dir) {
    const files = await this.listFilesRecursive(dir, dir);
    let fileCount = 0;
    let dirCount = 0;
    let totalSize = 0;

    for (const file of files) {
      const stats = fs.statSync(file.fullPath);
      if (stats.isDirectory()) {
        dirCount++;
      } else {
        fileCount++;
        totalSize += stats.size;
      }
    }

    return { fileCount, dirCount, totalSize };
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Git Capabilities MCP Server running on stdio');
  }
}

const server = new GitCapabilitiesMCPServer();
server.run().catch(console.error);
