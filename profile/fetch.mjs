import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, 'config.json');
const outDir = path.join(__dirname, 'data');
const outPath = path.join(outDir, 'github.json');

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN found. Skipping GitHub API fetch (render will use sample data).');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      nodes {
        name
        url
        description
        stargazerCount
        primaryLanguage {
          name
          color
        }
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

async function main() {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${config.username}-profile-cards`,
    },
    body: JSON.stringify({
      query,
      variables: { login: config.username },
    }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL API responded with ${res.status}: ${await res.text()}`);
  }

  const json = await res.json();
  if (json.errors) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`User ${config.username} not found`);
  }

  const cc = user.contributionsCollection;
  const repos = user.repositories.nodes || [];
  const totalStars = repos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

  const langMap = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node.name;
      const prev = langMap.get(name) || { name, color: edge.node.color, size: 0 };
      prev.size += edge.size;
      langMap.set(name, prev);
    }
  }

  const languages = Array.from(langMap.values()).sort((a, b) => b.size - a.size);

  const payload = {
    fetchedAt: new Date().toISOString(),
    username: config.username,
    followers: user.followers.totalCount,
    stats: {
      commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
      prs: cc.totalPullRequestContributions,
      issues: cc.totalIssueContributions,
      stars: totalStars,
      repos: user.repositories.totalCount,
    },
    calendar: cc.contributionCalendar,
    languages,
    repos: repos.map((r) => ({
      name: r.name,
      url: r.url,
      description: r.description,
      stars: r.stargazerCount,
      language: r.primaryLanguage?.name || null,
    })),
  };

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log(`Saved GitHub data to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
