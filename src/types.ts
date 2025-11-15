export interface Config {
  ghesUrl: string;
  ghesToken: string;
  organizations?: string[];
  days: number;
  outputDir?: string;
  outputFormat?: 'text' | 'json' | 'csv';
}

export interface ContributorStats {
  login: string;
  name: string | null;
  email: string | null;
  contributions: number;
  repositories: Set<string>;
}

export interface OrganizationReport {
  organization: string;
  contributors: Map<string, ContributorStats>;
  totalContributors: number;
  totalRepositories: number;
}

export interface Report {
  period: {
    start: Date;
    end: Date;
    days: number;
  };
  organizations: OrganizationReport[];
  totalUniqueContributors: number;
}