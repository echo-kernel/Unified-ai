import { NextResponse } from "next/server";

export const runtime = "nodejs";

const validName = /^[a-zA-Z0-9-]{1,39}$/;
const validRepo = /^[a-zA-Z0-9_.-]{1,100}$/;
const validPath = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[a-zA-Z0-9_./ -]{1,240}$/;

async function github(path: string, init: RequestInit = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GitHub write access is not configured. Add GITHUB_TOKEN as a private server environment variable.");
  return fetch("https://api.github.com" + path, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init.headers || {})
    },
    cache: "no-store"
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { owner, repo, action, confirmed } = body || {};
    if (!confirmed) return NextResponse.json({ error: "Confirm the action before changing GitHub." }, { status: 400 });
    if (typeof owner !== "string" || !validName.test(owner) || typeof repo !== "string" || !validRepo.test(repo))
      return NextResponse.json({ error: "Enter a valid GitHub owner and repository." }, { status: 400 });

    if (action === "create_issue") {
      const { title, body: issueBody } = body;
      if (typeof title !== "string" || !title.trim() || title.length > 200 || typeof issueBody !== "string" || issueBody.length > 60000)
        return NextResponse.json({ error: "A title and issue description (up to 60,000 characters) are required." }, { status: 400 });
      const r = await github(`/repos/${owner}/${repo}/issues`, { method: "POST", body: JSON.stringify({ title: title.trim(), body: issueBody }) });
      const data = await r.json();
      if (!r.ok) return NextResponse.json({ error: data.message || "Could not create issue." }, { status: r.status });
      return NextResponse.json({ ok: true, action, number: data.number, url: data.html_url });
    }

    if (action === "put_file") {
      const { path, content, message, branch } = body;
      if (typeof path !== "string" || !validPath.test(path) || typeof content !== "string" || content.length > 900000 || typeof message !== "string" || !message.trim())
        return NextResponse.json({ error: "Provide a valid file path, content (under 900 KB), and commit message." }, { status: 400 });
      const payload: Record<string, string> = { message: message.trim(), content: Buffer.from(content, "utf8").toString("base64") };
      if (typeof branch === "string" && branch.trim()) payload.branch = branch.trim();
      const existing = await github(`/repos/${owner}/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}${payload.branch ? "?ref=" + encodeURIComponent(payload.branch) : ""}`);
      if (existing.ok) {
        const old = await existing.json();
        if (old.type !== "file" || typeof old.sha !== "string") return NextResponse.json({ error: "The target path is not a regular file." }, { status: 400 });
        payload.sha = old.sha;
      } else if (existing.status !== 404) {
        const problem = await existing.json();
        return NextResponse.json({ error: problem.message || "Could not inspect target file." }, { status: existing.status });
      }
      const r = await github(`/repos/${owner}/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, { method: "PUT", body: JSON.stringify(payload) });
      const data = await r.json();
      if (!r.ok) return NextResponse.json({ error: data.message || "Could not write file." }, { status: r.status });
      return NextResponse.json({ ok: true, action, url: data.content?.html_url, commit: data.commit?.sha });
    }

    if (action === "delete_file") {
      const { path, message, branch } = body;
      if (typeof path !== "string" || !validPath.test(path) || typeof message !== "string" || !message.trim())
        return NextResponse.json({ error: "Provide a valid file path and commit message." }, { status: 400 });
      const suffix = typeof branch === "string" && branch.trim() ? "?ref=" + encodeURIComponent(branch.trim()) : "";
      const existing = await github(`/repos/${owner}/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}${suffix}`);
      const old = await existing.json();
      if (!existing.ok) return NextResponse.json({ error: old.message || "Could not find file." }, { status: existing.status });
      const r = await github(`/repos/${owner}/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, {
        method: "DELETE",
        body: JSON.stringify({ message: message.trim(), sha: old.sha, ...(suffix ? { branch: branch.trim() } : {}) })
      });
      const data = await r.json();
      if (!r.ok) return NextResponse.json({ error: data.message || "Could not delete file." }, { status: r.status });
      return NextResponse.json({ ok: true, action, commit: data.commit?.sha });
    }

    return NextResponse.json({ error: "Unsupported GitHub action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "GitHub action failed.";
    return NextResponse.json({ error: message }, { status: message.includes("not configured") ? 503 : 502 });
  }
}
