import { Octokit } from 'octokit';
import { Config, ContributorStats, OrganizationReport } from './types';
import { withRetry } from './retry';

export class GitHubClient {
  private octokit: Octokit;
  private config: Config;

  constructor(config: Config) {
    this.config = config;
    this.octokit = new Octokit({
      auth: config.ghesToken,
      baseUrl: `${config.ghesUrl}/api/v3`,
    });
  }

  async getAllOrganizations(): Promise<string[]> {
    console.log('Fetching all organizations...');
    const orgs: string[] = [];
    let page = 1;
    const perPage = 100;

    while (true) {
      const response = await withRetry(async () =>
        this.octokit.request('GET /organizations', {
          per_page: perPage,
          page: page,
        })
      );

      if (response.data.length === 0) {
        break;
      }

      orgs.push(...response.data.map((org: any) => org.login));
      page++;

      if (response.data.length < perPage) {
        break;
      }
    }

    console.log(`Found ${orgs.length} organizations`);
    return orgs;
  }

  async getOrganizationRepositories(org: string): Promise<string[]> {
    console.log(`Fetching repositories for organization: ${org}`);
    const repos: string[] = [];
    let page = 1;
    const perPage = 100;

    try {
      while (true) {
        const response = await withRetry(async () =>
          this.octokit.request('GET /orgs/{org}/repos', {
            org,
            per_page: perPage,
            page: page,
            type: 'all',
          })
        );

        if (response.data.length === 0) {
          break;
        }

        repos.push(...response.data.map((repo: any) => repo.name));
        page++;

        if (response.data.length < perPage) {
          break;
        }
      }

      console.log(`Found ${repos.length} repositories in ${org}`);
      return repos;
    } catch (error: any) {
      console.error(`Error fetching repositories for ${org}:`, error.message);
      return [];
    }
  }

  async getRepositoryContributors(
    org: string,
    repo: string,
    since: Date
  ): Promise<ContributorStats[]> {
    const contributors = new Map<string, ContributorStats>();

    try {
      let page = 1;
      const perPage = 100;

      while (true) {
        const response = await withRetry(async () =>
          this.octokit.request(
            'GET /repos/{owner}/{repo}/commits',
            {
              owner: org,
              repo: repo,
              since: since.toISOString(),
              per_page: perPage,
              page: page,
            }
          )
        );

        if (response.data.length === 0) {
          break;
        }

        for (const commit of response.data) {
          const author = commit.author;
          const commitAuthor = commit.commit.author;

          if (!author && !commitAuthor) continue;

          const login = author?.login || commitAuthor?.email || 'unknown';
          const name = commitAuthor?.name || null;
          const email = commitAuthor?.email || null;

          if (!contributors.has(login)) {
            contributors.set(login, {
              login,
              name,
              email,
              contributions: 0,
              repositories: new Set(),
            });
          }

          const stats = contributors.get(login)!;
          stats.contributions++;
          stats.repositories.add(`${org}/${repo}`);
        }

        page++;

        if (response.data.length < perPage) {
          break;
        }
      }
    } catch (error: any) {
      // Repository might be empty or inaccessible
      console.error(`Error fetching commits for ${org}/${repo}:`, error.message);
    }

    return Array.from(contributors.values());
  }

  async getOrganizationContributors(
    org: string,
    since: Date
  ): Promise<OrganizationReport> {
    console.log(`\nAnalyzing organization: ${org}`);
    const repos = await this.getOrganizationRepositories(org);
    const allContributors = new Map<string, ContributorStats>();

    for (const repo of repos) {
      console.log(`  Analyzing repository: ${org}/${repo}`);
      const repoContributors = await this.getRepositoryContributors(
        org,
        repo,
        since
      );

      for (const contributor of repoContributors) {
        if (!allContributors.has(contributor.login)) {
          allContributors.set(contributor.login, contributor);
        } else {
          const existing = allContributors.get(contributor.login)!;
          existing.contributions += contributor.contributions;
          contributor.repositories.forEach((r) => existing.repositories.add(r));
        }
      }
    }

    return {
      organization: org,
      contributors: allContributors,
      totalContributors: allContributors.size,
      totalRepositories: repos.length,
    };
  }
}
