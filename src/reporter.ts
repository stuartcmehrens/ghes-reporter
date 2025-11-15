import { GitHubClient } from './github-client';
import { Config, Report } from './types';
import { writeFileSync } from 'fs';

export class ContributorReporter {
  private client: GitHubClient;
  private config: Config;

  constructor(config: Config) {
    this.config = config;
    this.client = new GitHubClient(config);
  }

  async generateReport(): Promise<Report> {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - this.config.days);

    console.log(`\nGenerating contributor report for the last ${this.config.days} days`);
    console.log(`Period: ${startDate.toISOString()} to ${endDate.toISOString()}\n`);

    let organizations: string[];
    if (this.config.organizations && this.config.organizations.length > 0) {
      organizations = this.config.organizations;
      console.log(`Analyzing specified organizations: ${organizations.join(', ')}`);
    } else {
      organizations = await this.client.getAllOrganizations();
      console.log(`Analyzing all ${organizations.length} organizations`);
    }

    const organizationReports = [];
    const globalContributors = new Set<string>();

    for (const org of organizations) {
      const orgReport = await this.client.getOrganizationContributors(
        org,
        startDate
      );
      organizationReports.push(orgReport);
      orgReport.contributors.forEach((_, login) => globalContributors.add(login));
    }

    return {
      period: {
        start: startDate,
        end: endDate,
        days: this.config.days,
      },
      organizations: organizationReports,
      totalUniqueContributors: globalContributors.size,
    };
  }

  formatReportAsText(report: Report): string {
    let output = '\n' + '='.repeat(80) + '\n';
    output += 'CONTRIBUTOR REPORT\n';
    output += '='.repeat(80) + '\n';
    output += `\nPeriod: ${report.period.start.toLocaleDateString()} - ${report.period.end.toLocaleDateString()} (${report.period.days} days)\n`;
    output += `\nTotal Unique Contributors: ${report.totalUniqueContributors}\n`;
    output += `Total Organizations Analyzed: ${report.organizations.length}\n`;

    for (const orgReport of report.organizations) {
      output += '\n' + '-'.repeat(80) + '\n';
      output += `Organization: ${orgReport.organization}\n`;
      output += '-'.repeat(80) + '\n';
      output += `Contributors: ${orgReport.totalContributors}\n`;
      output += `Repositories: ${orgReport.totalRepositories}\n`;

      if (orgReport.totalContributors > 0) {
        output += '\nTop Contributors:\n';
        const sortedContributors = Array.from(orgReport.contributors.values())
          .sort((a, b) => b.contributions - a.contributions)
          .slice(0, 10);

        for (const contributor of sortedContributors) {
          const repoCount = contributor.repositories.size;
          output += `  - ${contributor.login} (${contributor.name || 'N/A'}): ${contributor.contributions} commits across ${repoCount} repo(s)\n`;
        }
      }
    }

    output += '\n' + '='.repeat(80) + '\n';
    return output;
  }

  formatReportAsJSON(report: Report): string {
    const jsonReport = {
      period: {
        start: report.period.start.toISOString(),
        end: report.period.end.toISOString(),
        days: report.period.days,
      },
      totalUniqueContributors: report.totalUniqueContributors,
      totalOrganizations: report.organizations.length,
      organizations: report.organizations.map(org => ({
        organization: org.organization,
        totalContributors: org.totalContributors,
        totalRepositories: org.totalRepositories,
        contributors: Array.from(org.contributors.values()).map(c => ({
          login: c.login,
          name: c.name,
          email: c.email,
          contributions: c.contributions,
          repositories: Array.from(c.repositories),
        })),
      })),
    };
    return JSON.stringify(jsonReport, null, 2);
  }

  formatReportAsCSV(report: Report): string {
    let csv = 'Organization,Login,Name,Email,Contributions,Repositories\n';
    
    for (const orgReport of report.organizations) {
      for (const contributor of orgReport.contributors.values()) {
        const repos = Array.from(contributor.repositories).join(';');
        csv += `"${orgReport.organization}","${contributor.login}","${contributor.name || ''}","${contributor.email || ''}",${contributor.contributions},"${repos}"\n`;
      }
    }
    
    return csv;
  }

  printReport(report: Report): void {
    console.log(this.formatReportAsText(report));
  }

  generateFilename(format: 'text' | 'json' | 'csv'): string {
    const now = new Date();
    const timestamp = now.toISOString().split('T')[0]; // YYYY-MM-DD
    const extension = format === 'json' ? 'json' : format === 'csv' ? 'csv' : 'txt';
    return `ghes-report-${timestamp}.${extension}`;
  }

  writeReportToFile(report: Report): void {
    if (!this.config.outputDir) {
      return;
    }

    const format = this.config.outputFormat || 'json';
    let content: string;
    switch (format) {
      case 'json':
        content = this.formatReportAsJSON(report);
        break;
      case 'csv':
        content = this.formatReportAsCSV(report);
        break;
      case 'text':
      default:
        content = this.formatReportAsText(report);
        break;
    }

    const filename = this.generateFilename(format);
    const filepath = `${this.config.outputDir}/${filename}`;

    writeFileSync(filepath, content, 'utf-8');
    console.log(`\nReport written to: ${filepath} (format: ${format})`);
  }

  async run(): Promise<void> {
    try {
      const report = await this.generateReport();
      this.printReport(report);
      this.writeReportToFile(report);
    } catch (error) {
      console.error('Error generating report:', error);
      throw error;
    }
  }
}
