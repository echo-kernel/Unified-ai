import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const owner = searchParams.get("owner")?.trim();
  const repo = searchParams.get("repo")?.trim();
  if (!owner || !repo || !/^[a-zA-Z0-9-]{1,39}$/.test(owner) || !/^[a-zA-Z0-9_.-]{1,100}$/.test(repo))
    return NextResponse.json({ error: "Enter a valid GitHub owner and repository." }, { status: 400 });
  const headers: Record<string,string> = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
  const base = "https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo);
  try {
    const [repoRes, readmeRes, issuesRes] = await Promise.all([
      fetch(base, { headers, cache: "no-store" }),
      fetch(base + "/readme", { headers, cache: "no-store" }),
      fetch(base + "/issues?state=open&per_page=5", { headers, cache: "no-store" })
    ]);
    const repoData = await repoRes.json();
    if (!repoRes.ok) return NextResponse.json({ error: repoData.message || "GitHub repository lookup failed." }, { status: repoRes.status });
    const readmeData = readmeRes.ok ? await readmeRes.json() : null;
    const issues = issuesRes.ok ? await issuesRes.json() : [];
    const readme = readmeData?.content ? Buffer.from(readmeData.content, "base64").toString("utf8").slice(0, 12000) : "";
    return NextResponse.json({
      repository: { full_name: repoData.full_name, description: repoData.description, html_url: repoData.html_url, private: repoData.private, stars: repoData.stargazers_count, forks: repoData.forks_count, language: repoData.language, default_branch: repoData.default_branch },
      readme,
      issues: Array.isArray(issues) ? issues.filter((x:any)=>!x.pull_request).map((x:any)=>({number:x.number,title:x.title,state:x.state,url:x.html_url})).slice(0,5) : []
    });
  } catch { return NextResponse.json({ error: "Could not reach GitHub. Try again." }, { status: 502 }); }
}
