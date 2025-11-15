# GHES Contributor Reporter

A TypeScript tool for counting the number of contributors over a specified period across all organizations on GitHub Enterprise Server (GHES) or a user-supplied subset.

## Features

- Count unique contributors across all organizations or specific ones
- Configurable time period (defaults to 90 days)
- Detailed reporting showing:
  - Total unique contributors across all organizations
  - Per-organization statistics
  - Top contributors by commit count
  - Repository counts

## Prerequisites

- Docker (recommended) OR
- Node.js (v18 or higher) and pnpm
- Access to a GitHub Enterprise Server instance
- A GitHub personal access token with appropriate permissions

## Quick Start with Docker (Recommended)

1. Create a `config.json` file:
   ```json
   {
     "ghesUrl": "https://your-ghes-instance.com",
     "ghesToken": "your-personal-access-token",
     "outputDir": "./output"
   }
   ```

2. Run the reporter:
   ```bash
   docker run -v $(pwd)/config.json:/app/config.json -v $(pwd)/output:/app/output ghes-reporter
   ```

The report will be saved to `./output/ghes-report-YYYY-MM-DD.json`

## Installation (Development)

1. Clone the repository
2. Install dependencies:
   ```bash
   pnpm install
   ```

3. Build the project:
   ```bash
   pnpm build
   ```

## Usage

### Using Docker

Build the Docker image:
```bash
docker build -t ghes-reporter .
```

Run with config file:
```bash
docker run -v $(pwd)/config.json:/app/config.json -v $(pwd)/output:/app/output ghes-reporter
```

### Using Node.js Directly

Run in development mode (no build required):
```bash
pnpm dev
```

Or build and run:
```bash
pnpm build
pnpm start
```

## Configuration

### Environment Variables

- `GHES_URL` (required): Your GitHub Enterprise Server URL
- `GHES_TOKEN` (required): Personal access token with repo and org read permissions
- `ORGANIZATIONS` (optional): Comma-separated list of organizations to analyze. If not set, analyzes all organizations
- `DAYS` (optional): Number of days to look back (default: 90)

### Required Permissions

Your GitHub token needs the following scopes:
- `repo` - to access repository data
- `read:org` - to read organization information

## Output

The tool generates a detailed report showing:

```
CONTRIBUTOR REPORT
================================================================================

Period: MM/DD/YYYY - MM/DD/YYYY (90 days)

Total Unique Contributors: 42
Total Organizations Analyzed: 5

--------------------------------------------------------------------------------
Organization: example-org
--------------------------------------------------------------------------------
Contributors: 15
Repositories: 25

Top Contributors:
  - username1 (John Doe): 150 commits across 5 repo(s)
  - username2 (Jane Smith): 120 commits across 3 repo(s)
  ...
```

## How It Works

1. Connects to your GHES instance using the Octokit SDK
2. Fetches all organizations (or uses the specified subset)
3. For each organization:
   - Retrieves all repositories
   - Fetches commits since the specified date
   - Aggregates contributor statistics
4. Generates a comprehensive report with unique contributor counts

## License

ISC
