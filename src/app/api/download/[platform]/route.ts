import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

const DEFAULT_GITHUB_REPO = "Aiagent1113/qarz-ai";

async function findGitHubReleaseAssetUrl(
  repo: string,
  extension: string,
  expectedFilename: string
): Promise<string | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "Qarz-AI-Downloader",
      },
      next: { revalidate: 60 },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        assets?: Array<{ name?: string; browser_download_url?: string }>;
      };
      const asset = data.assets?.find(
        (a) => a.name?.toLowerCase().endsWith(extension) && a.browser_download_url
      );
      if (asset?.browser_download_url) {
        return asset.browser_download_url;
      }
    }
  } catch {
    // Fall back to direct GitHub web redirect (not subject to API rate limits)
  }

  try {
    const directUrl = `https://github.com/${repo}/releases/latest/download/${expectedFilename}`;
    const probe = await fetch(directUrl, {
      method: "HEAD",
      redirect: "manual",
      headers: { "User-Agent": "Qarz-AI-Downloader" },
      next: { revalidate: 60 },
    });
    if (probe.status === 301 || probe.status === 302 || probe.status === 200) {
      return probe.headers.get("location") || directUrl;
    }
  } catch {
    // Ignore when no release exists yet
  }

  return null;
}

async function staticDownloadExists(filename: string): Promise<boolean> {
  try {
    await fs.access(path.join(process.cwd(), "public", "downloads", filename));
    return true;
  } catch {
    return false;
  }
}

export async function GET(
  req: Request,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform } = await context.params;
  const repo = process.env.GITHUB_REPO?.trim() || DEFAULT_GITHUB_REPO;

  if (platform === "android") {
    const customUrl = process.env.ANDROID_DOWNLOAD_URL?.trim();
    if (customUrl) {
      return NextResponse.redirect(customUrl, 302);
    }

    const releaseUrl = await findGitHubReleaseAssetUrl(repo, ".apk", "qarz-ai.apk");
    if (releaseUrl) {
      return NextResponse.redirect(releaseUrl, 302);
    }

    if (await staticDownloadExists("qarz-ai.apk")) {
      return NextResponse.redirect(new URL("/downloads/qarz-ai.apk", req.url), 302);
    }

    return NextResponse.redirect(new URL("/download?android=pending", req.url), 302);
  }

  if (platform === "ios") {
    const customUrl = process.env.IOS_DOWNLOAD_URL?.trim();
    if (customUrl) {
      return NextResponse.redirect(customUrl, 302);
    }

    const releaseUrl = await findGitHubReleaseAssetUrl(repo, ".ipa", "qarz-ai-ios.ipa");
    if (releaseUrl) {
      return NextResponse.redirect(releaseUrl, 302);
    }

    if (await staticDownloadExists("qarz-ai-ios.ipa")) {
      return NextResponse.redirect(new URL("/downloads/qarz-ai-ios.ipa", req.url), 302);
    }

    return NextResponse.redirect(new URL("/download?ios=pending", req.url), 302);
  }

  return NextResponse.json({ error: "Unsupported platform" }, { status: 404 });
}
