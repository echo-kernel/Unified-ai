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


    if (action === "create_branch") {
      const { branch, base } = body;
      if (typeof branch !== "string" || !/^[A-Za-z0-9._/-]{1,200}$/.test(branch) || typeof base !== "string" || !base.trim())
        return NextResponse.json({ error: "A valid branch name and base branch/ref are required." }, { status: 400 });
      const r = await github(`/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(base.trim())}`);
      const source = await r.json();
      if (!r.ok) return NextResponse.json({ error: source.message || "Could not read base branch." }, { status: r.status });
      const created = await github(`/repos/${owner}/${repo}/git/refs`, { method: "POST", body: JSON.stringify({ ref: "refs/heads/" + branch, sha: source.object.sha }) });
      const data = await created.json();
      if (!created.ok) return NextResponse.json({ error: data.message || "Could not create branch." }, { status: created.status });
      return NextResponse.json({ ok: true, action, branch, sha: data.object?.sha });
    }

    if (action === "create_pull_request") {
      const { title, body: prBody, head, base, draft } = body;
      if (typeof title !== "string" || !title.trim() || typeof head !== "string" || !head.trim() || typeof base !== "string" || !base.trim())
        return NextResponse.json({ error: "Pull request title, head branch and base branch are required." }, { status: 400 });
      const r = await github(`/repos/${owner}/${repo}/pulls`, { method: "POST", body: JSON.stringify({ title: title.trim(), body: typeof prBody === "string" ? prBody : "", head: head.trim(), base: base.trim(), draft: Boolean(draft) }) });
      const data = await r.json();
      if (!r.ok) return NextResponse.json({ error: data.message || "Could not create pull request." }, { status: r.status });
      return NextResponse.json({ ok: true, action, number: data.number, url: data.html_url });
    }

    if (action === "update_issue") {
      const { number, title, body: issueBody, state } = body;
      if (!Number.isInteger(number) || number < 1 || (title == null && issueBody == null && state == null))
        return NextResponse.json({ error: "Issue number and at least one field to update are required." }, { status: 400 });
      const patch: Record<string, unknown> = {};
      if (typeof title === "string") patch.title = title;
      if (typeof issueBody === "string") patch.body = issueBody;
      if (state === "open" || state === "closed") patch.state = state;
      const r = await github(`/repos/${owner}/${repo}/issues/${number}`, { method: "PATCH", body: JSON.stringify(patch) });
      const data = await r.json();
      if (!r.ok) return NextResponse.json({ error: data.message || "Could not update issue." }, { status: r.status });
      return NextResponse.json({ ok: true, action, number, url: data.html_url });
    }

    if (action === "comment_issue") {
      const { number, comment } = body;
      if (!Number.isInteger(number) || number < 1 || typeof comment !== "string" || !comment.trim())
        return NextResponse.json({ error: "Issue/PR number and comment are required." }, { status: 400 });
      const r = await github(`/repos/${owner}/${repo}/issues/${number}/comments`, { method: "POST", body: JSON.stringify({ body: comment }) });
      const data = await r.json();
      if (!r.ok) return NextResponse.json({ error: data.message || "Could not add comment." }, { status: r.status });
      return NextResponse.json({ ok: true, action, url: data.html_url });
    }

    if (action === "merge_pull_request") {
      const { number, merge_method } = body;
      if (!Number.isInteger(number) || number < 1)
        return NextResponse.json({ error: "A valid pull request number is required." }, { status: 400 });
      const r = await github(`/repos/${owner}/${repo}/pulls/${number}/merge`, { method: "PUT", body: JSON.stringify({ merge_method: ["merge","squash","rebase"].includes(merge_method) ? merge_method : "squash" }) });
      const data = await r.json();
      if (!r.ok || !data.merged) return NextResponse.json({ error: data.message || "Pull request could not be merged." }, { status: r.status || 409 });
      return NextResponse.json({ ok: true, action, number, sha: data.sha, message: data.message });
    }

    return NextResponse.json({ error: "Unsupported GitHub action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "GitHub action failed.";
    return NextResponse.json({ error: message }, { status: message.includes("not configured") ? 503 : 502 });
  }
}
