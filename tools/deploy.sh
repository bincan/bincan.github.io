#!/usr/bin/env bash
# 피클 비서실 배포: bincan/bincan.github.io 저장소에 푸시하고 GitHub Pages를 켭니다.
set -euo pipefail

REPO="bincan/bincan.github.io"
SRC_DIR="$(cd "$(dirname "$0")/.." && pwd)"

cd "$SRC_DIR"

if [ ! -d .git ]; then
  git init -q
  git checkout -q -b main 2>/dev/null || git branch -M main
fi

git add -A
git -c user.name="bincan" -c user.email="bincan@users.noreply.github.com" \
  commit -q -m "피클 비서실: 오피스 맵 + 현황판 웹앱" || echo "(변경 없음)"

git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/${REPO}.git"
git push -u origin main 2>&1 | tail -3

# GitHub Pages 활성화 (이미 켜져 있으면 409가 오며, 그건 정상입니다)
gh api "repos/${REPO}/pages" --method POST \
  -f "source[branch]=main" -f "source[path]=/" 2>&1 | head -5 || true

echo "---"
gh api "repos/${REPO}/pages" --jq '{status: .status, url: .html_url, branch: .source.branch}' 2>&1 | head -5
