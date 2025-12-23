# Git Capabilities MCP Server

A Model Context Protocol (MCP) server that provides Git repository capabilities to Claude and other MCP clients using isomorphic-git.

## What This Does

This MCP server gives Claude the ability to:
- **Clone** any Git repository (public or private)
- **List files** in cloned repositories
- **Read file contents** from repositories
- **Analyze repository structure** (stats, file types, largest files)
- **Search** across repository files with pattern matching
- **List** all locally cloned repositories

## Installation

### Prerequisites
- Node.js >= 18.0.0
- npm or yarn

### Setup

1. Install dependencies:
```bash
cd mcp-server
npm install
```

2. The server is now ready to use!

## Configuration

Add this server to your Claude Desktop or MCP client configuration:

### Claude Desktop (MacOS)
Edit: `~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "git-capabilities": {
      "command": "node",
      "args": ["/home/user/Acode-Clone-repository/mcp-server/index.js"]
    }
  }
}
```

### Claude Desktop (Windows)
Edit: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "git-capabilities": {
      "command": "node",
      "args": ["C:\\path\\to\\Acode-Clone-repository\\mcp-server\\index.js"]
    }
  }
}
```

### Using with Claude Code

Add to your workspace settings or global MCP configuration.

## Available Tools

### 1. `git_clone`
Clone a Git repository to local storage.

**Parameters:**
- `url` (required): Git repository URL (e.g., https://github.com/user/repo.git)
- `branch` (optional): Branch to clone (defaults to main branch)
- `depth` (optional): Shallow clone depth for faster cloning
- `username` (optional): Username for private repository authentication
- `token` (optional): Access token for private repository authentication

**Example:**
```json
{
  "url": "https://github.com/torvalds/linux.git",
  "branch": "master",
  "depth": 1
}
```

**Returns:**
- Success message with repository statistics
- Location where repository was cloned

---

### 2. `git_list_files`
List all files in a cloned repository.

**Parameters:**
- `repo_name` (required): Repository name (e.g., "torvalds/linux")
- `directory` (optional): Subdirectory to list (defaults to root)

**Example:**
```json
{
  "repo_name": "torvalds/linux",
  "directory": "drivers"
}
```

**Returns:**
- JSON array of files with path, size, type, and modification time

---

### 3. `git_read_file`
Read the contents of a specific file from a cloned repository.

**Parameters:**
- `repo_name` (required): Repository name
- `file_path` (required): Path to file within repository (e.g., "src/main.js")

**Example:**
```json
{
  "repo_name": "facebook/react",
  "file_path": "packages/react/index.js"
}
```

**Returns:**
- File metadata (size, modified date)
- Complete file contents

---

### 4. `git_analyze_structure`
Analyze repository structure and get detailed statistics.

**Parameters:**
- `repo_name` (required): Repository name

**Example:**
```json
{
  "repo_name": "microsoft/vscode"
}
```

**Returns:**
- Total files and directories count
- Total repository size
- File types distribution (breakdown by extension)
- Top 10 largest files
- Directory structure overview

---

### 5. `git_search`
Search for text patterns across all files in a repository.

**Parameters:**
- `repo_name` (required): Repository name
- `pattern` (required): Search pattern (supports regex)
- `file_pattern` (optional): File pattern to filter (e.g., "*.js", "*.py")
- `case_sensitive` (optional): Case sensitive search (defaults to false)

**Example:**
```json
{
  "repo_name": "nodejs/node",
  "pattern": "async function",
  "file_pattern": "*.js",
  "case_sensitive": false
}
```

**Returns:**
- Array of matches with file path, line number, and matched content

---

### 6. `git_list_repos`
List all cloned repositories available locally.

**Parameters:** None

**Returns:**
- List of all cloned repositories with names, paths, and statistics

---

## Usage Examples

### Clone a Public Repository
```javascript
// Claude can now say:
"Let me clone the React repository"
// Uses: git_clone({ url: "https://github.com/facebook/react.git" })
```

### Clone a Private Repository
```javascript
// With authentication:
git_clone({
  url: "https://github.com/myorg/private-repo.git",
  username: "myusername",
  token: "ghp_xxxxxxxxxxxx"
})
```

### Analyze a Codebase
```javascript
// Claude can analyze structure:
"Analyze the structure of the Express.js repository"
// 1. git_clone({ url: "https://github.com/expressjs/express.git" })
// 2. git_analyze_structure({ repo_name: "expressjs/express" })
```

### Search for Code Patterns
```javascript
// Find all async functions in a repo:
git_search({
  repo_name: "expressjs/express",
  pattern: "async function",
  file_pattern: "*.js"
})
```

### Read Specific Files
```javascript
// Read the main entry point:
git_read_file({
  repo_name: "expressjs/express",
  file_path: "index.js"
})
```

## Storage

Cloned repositories are stored in:
```
mcp-server/repos/
├── user/repo1/
├── org/repo2/
└── another/repo3/
```

Each repository is stored under its owner/name structure.

## Features

✅ Pure JavaScript implementation (isomorphic-git)
✅ No system Git installation required
✅ Works with both public and private repositories
✅ Supports shallow cloning for performance
✅ Regex-based search capabilities
✅ Repository analysis and statistics
✅ Cross-platform compatible (Windows, Mac, Linux)
✅ Fast file operations

## Troubleshooting

### "Repository not found" error
Make sure you've cloned the repository first using `git_clone` before trying to list/read/search files.

### Authentication failures
For private repositories, use a Personal Access Token (PAT) instead of your password:
- GitHub: Settings → Developer settings → Personal access tokens
- GitLab: Preferences → Access Tokens
- Bitbucket: Personal settings → App passwords

### Memory issues with large repositories
Use the `depth` parameter in `git_clone` to perform shallow clones:
```json
{
  "url": "https://github.com/large/repo.git",
  "depth": 1
}
```

## Development

### Running the server directly:
```bash
npm start
```

### Development mode with auto-reload:
```bash
npm run dev
```

### Testing the server:
The server communicates via stdio following the MCP protocol. Test it using an MCP client or the MCP inspector.

## Technical Details

- **MCP SDK Version:** 1.0.4
- **isomorphic-git Version:** 1.24.5
- **Protocol:** Model Context Protocol (stdio transport)
- **Node Version:** >= 18.0.0

## License

MIT License - Same as the parent Acode Clone repository.

## Contributing

This MCP server was built from the Acode Clone repository's isomorphic-git integration. Contributions welcome!

## Links

- [Model Context Protocol](https://modelcontextprotocol.io/)
- [isomorphic-git Documentation](https://isomorphic-git.org/)
- [Acode Clone Repository](https://github.com/Chaos-19/Acode-Clone-repository)
