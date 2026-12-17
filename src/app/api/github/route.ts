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
    const [repoRes, readmeRes, issuesRes, branchesRes, pullsRes, commitsRes, contentsRes] = await Promise.all([
      fetch(base, { headers, cache: "no-store" }),
      fetch(base + "/readme", { headers, cache: "no-store" }),
      fetch(base + "/issues?state=open&per_page=5", { headers, cache: "no-store" }),\n      fetch(base + "/branches?per_page=20", { headers, cache: "no-store" }),\n      fetch(base + "/pulls?state=open&per_page=10", { headers, cache: "no-store" }),\n      fetch(base + "/commits?per_page=10", { headers, cache: "no-store" }),\n      fetch(base + "/contents", { headers, cache: "no-store" })
    ]);
    const repoData = await repoRes.json();
    if (!repoRes.ok) return NextResponse.json({ error: repoData.message || "GitHub repository lookup failed." }, { status: repoRes.status });
    const readmeData = readmeRes.ok ? await readmeRes.json() : null;
    const issues = issuesRes.ok ? await issuesRes.json() : [];\n    const branches = branchesRes.ok ? await branchesRes.json() : [];\n    const pulls = pullsRes.ok ? await pullsRes.json() : [];\n    const commits = commitsRes.ok ? await commitsRes.json() : [];\n    const contents = contentsRes.ok ? await contentsRes.json() : [];
    const readme = readmeData?.content ? Buffer.from(readmeData.content, "base64").toString("utf8").slice(0, 12000) : "";
    return NextResponse.json({
      repository: { full_name: repoData.full_name, description: repoData.description, html_url: repoData.html_url, private: repoData.private, stars: repoData.stargazers_count, forks: repoData.forks_count, language: repoData.language, default_branch: repoData.default_branch },
      readme,
      issues: Array.isArray(issues) ? issues.filter((x:any)=>!x.pull_request).map((x:any)=>({number:x.number,title:x.title,state:x.state,url:x.html_url})).slice(0,5) : [],\n      branches: Array.isArray(branches) ? branches.map((x:any)=>({name:x.name,sha:x.commit?.sha})).slice(0,20) : [],\n      pull_requests: Array.isArray(pulls) ? pulls.map((x:any)=>({number:x.number,title:x.title,state:x.state,url:x.html_url,head:x.head?.ref,base:x.base?.ref})).slice(0,10) : [],\n      commits: Array.isArray(commits) ? commits.map((x:any)=>({sha:x.sha,message:x.commit?.message,author:x.commit?.author?.name,url:x.html_url})).slice(0,10) : [],\n      files: Array.isArray(contents) ? contents.map((x:any)=>({name:x.name,path:x.path,type:x.type,url:x.html_url})).slice(0,100) : []
    });
  } catch { return NextResponse.json({ error: "Could not reach GitHub. Try again." }, { status: 502 }); }
}
