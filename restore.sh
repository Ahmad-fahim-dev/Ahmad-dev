#!/bin/bash
# Restore binary site assets during the Vercel build.
# Downloads sha1-verified binaries from the staging mirror only when a file
# is missing or has a different hash. Once the real binaries are committed
# to this repository, every check passes and this script is a no-op.
set -euo pipefail
MIRROR="https://ahmad-site-assets-e2uj.zai-ai.site"
fail=0
while read -r sha path; do
  if [ -f "$path" ] && echo "$sha  $path" | sha1sum -c --status 2>/dev/null; then
    continue
  fi
  mkdir -p "$(dirname "$path")"
  if curl -fsSL --retry 4 --retry-delay 2 -o "$path" "$MIRROR/$path" && echo "$sha  $path" | sha1sum -c --status; then
    echo "restored: $path"
  else
    echo "FAILED: $path" >&2
    rm -f "$path"
    fail=1
  fi
done <<'ASSET_LIST'
745efae5872f3fba2df820386a4b7de6efa1c8ed  AA.jpg
598c8c34a17e5cf5de43e106a499a72bd67a8911  AA.webp
faab345162cec954849d3f737772db124a364295  apple-touch-icon.png
3cb17a907db5a2e4c1f0c826ba1fef2ce70433e0  favicon-32.png
6d068df6559c40c22af519c3aca8572d25bccb34  favicon.ico
2dfe792e89595105f63d6cceaa8eaaf753b7e5b5  og-image.png
84f65bfcafd1abe8884a8857d7d9e2a4f24ab8d4  images/articles/ai-agents-become-the-new-race.webp
9b7d602609d157bcc7b935721fe74891d37c0feb  images/articles/ai-stocks-market-impact.webp
ae6151a48f3ca8f37e8b99e92b6c646e35f87d5c  images/articles/chatgpt-5-4-a-new-era-of-intelligent-ai-assistants.webp
cf17d12241c04d4aaa44d7e45bb7177f3f83803e  images/articles/claude-opus-4-7.webp
7a740f052b08315b04bb899c693209b84178375e  images/articles/cybersecurity-gets-the-spotlight-as-ai-expands-the.webp
feaa2a1f52e589f10f0691c0492fda10bfcd851b  images/articles/deepseek-v4-a-giant-leap-in-open-ai.webp
2ec89fd985b1709bb0b11459dbb303caed09e0d7  images/articles/figma-cursor-just-changed-frontend-development-forever.webp
e8951a7d845de86cd7be75eb6eb9e1e92dd0e773  images/articles/gemini-3-1-the-ai-assistant-that-actually-feels-useful.webp
8294f53a5e3404b8074e56cc201cdf8a70811188  images/articles/gemma-4-vs-glm-5-1-the-new-battle-of-open-ai-models.webp
5b25dad08ee25ffa1ef1085f66efa38a182cdab2  images/articles/global-ai-race-is-accelerating-a-defining-battle-for.webp
119ac184061aee6e6dbe5aafb3ffd69429393a25  images/articles/meta-s-new-ai-chips-a-big-move-in-the-artificial.webp
6512cb5232b132cec55a73317fd1a6afc243a217  images/articles/pandas-library-in-python-the-backbone-of-real-world-data.webp
81e8f7c33f911ff4eb8fe8c21796aa95f8636ab4  images/articles/qwen3-think-deeper-act-faster-hybrid-thinking-ai-model.webp
a6c442b5fe56f7d19bd4ac916bdda157acff5c54  images/articles/the-2026-ai-supercycle-which-flagship-llm-actually.webp
025a6199f82000ece5b8b15f2a3d858c404bde7d  images/articles/the-open-source-ai-landscape.webp
87c58c01924bd480042e6be34dfa3a98b32a084a  images/articles/the-python-advantage.webp
c052ff74bb5a99b98dda3ac57d0b319d07adedb7  images/articles/your-ai-stack-is-obsolete-here-s-what-to-build-instead.webp
da0724cd18aef8b7cb5b25d7bf74672797505ac2  images/projects/clipforge.webp
d08fcb7872d8bef850f9bcab35fdfa169ca5bede  images/projects/keychain.webp
8e56b0f0aa454ebf36a2f9aa42a2184449675fb0  images/projects/pdfsage.webp
2dcb84737bbd32587d60edb70adfe90ca5a8ce3f  images/projects/youtube-downloader.webp
ASSET_LIST
if [ "$fail" -ne 0 ]; then
  echo "asset restore failed" >&2
  exit 1
fi
echo "all binary assets present"
