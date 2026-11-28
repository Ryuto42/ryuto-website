#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/models
for src in blender/out/*.glb; do
  name=$(basename "$src")
  case "$name" in
    dog.glb) size=1024 ;;
    resident.glb) size=2048 ;;
    *) size=256 ;;
  esac
  npx gltf-transform optimize "$src" "public/models/$name" \
    --compress meshopt \
    --texture-compress webp --texture-size "$size" \
    --simplify false --palette false --join false --instance false
  printf '%s\t%s bytes\n' "$name" "$(wc -c < "public/models/$name" | tr -d ' ')"
done
