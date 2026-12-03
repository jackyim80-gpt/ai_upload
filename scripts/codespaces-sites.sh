#!/usr/bin/env bash
# Can be invoked from any directory; child servers use their own application roots.
set -euo pipefail
script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
exec python3 "$script_dir/codespaces_sites.py" "$@"
