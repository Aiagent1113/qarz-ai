import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

const DEFAULT_GITHUB_REPO = "Aiagent1113/qarz-ai";

async function findGitHubReleaseAssetUrl(
  repo: string,
  extension: string
): Promise<string | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "Qarz-AI-Downloader",
      },
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    };
    const asset = data.assets?.find(
      (a) => a.name?.toLowerCase().endsWith(extension) && a.browser_download_url
    );
    return asset?.browser_download_url ?? null;
  } catch {
    return null;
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

    const releaseUrl = await findGitHubReleaseAssetUrl(repo, ".apk");
    if (releaseUrl) {
      return NextResponse.redirect(releaseUrl, 302);
    }

    const candidates = [
      path.join(process.cwd(), "public", "downloads", "qarz-ai.apk"),
      path.join(process.cwd(), "qarz-ai.apk"),
    ];
    for (const filePath of candidates) {
      try {
        const buf = await fs.readFile(filePath);
        return new NextResponse(buf, {
          status: 200,
          headers: {
            "Content-Type": "application/vnd.android.package-archive",
            "Content-Disposition": 'attachment; filename="qarz-ai.apk"',
            "Content-Length": String(buf.byteLength),
            "Cache-Control": "public, max-age=300",
          },
        });
      } catch {
        // Try next candidate
      }
    }

    return NextResponse.redirect(new URL("/download?android=pending", req.url), 302);
  }

  if (platform === "ios") {
    const customUrl = process.env.IOS_DOWNLOAD_URL?.trim();
    if (customUrl) {
      return NextResponse.redirect(customUrl, 302);
    }

    const localIpa = path.join(process.cwd(), "public", "downloads", "qarz-ai-ios.ipa");
    try {
      const buf = await fs.readFile(localIpa);
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": 'attachment; filename="qarz-ai-ios.ipa"',
          "Content-Length": String(buf.byteLength),
          "Cache-Control": "public, max-age=300",
        },
      });
    } catch {
      // Fallback to GitHub Release .ipa asset
    }

    const releaseUrl = await findGitHubReleaseAssetUrl(repo, ".ipa");
    if (releaseUrl) {
      return NextResponse.redirect(releaseUrl, 302);
    }

    return NextResponse.redirect(new URL("/download?ios=pending", req.url), 302);
  }

  return NextResponse.json({ error: "Unsupported platform" }, { status: 404 });
}
