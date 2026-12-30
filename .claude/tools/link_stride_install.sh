#!/bin/bash
set -euo pipefail
# Links what stride installed in the main checkout into a fresh worktree.
# Stride's install is gitignored, so a new worktree lacks it; each missing
# path is linked from the main checkout and hidden from git status.
# Also links each git-ignored path the main checkout's .stride.json names
# in its "worktree-links" list, so the repo's own commit hooks find them,
# and each borrowed link: one git ignores that ends outside the main checkout.
# Usage: .claude/tools/link_stride_install.sh <main-repo> <worktree>

# --- Guards ---

die() { echo "Error: $*" >&2; exit 1; }

require_args() {
  [ "$#" -eq 2 ] || die "Usage: link_stride_install.sh <main-repo> <worktree>"
  [ -d "$1" ] || die "Main repo not found: $1"
  [ -d "$2" ] || die "Worktree not found: $2"
}

# --- Constants ---

EXTRA_PATHS=(.claude/settings.local.json .venv venv)
WORKTREES_DIR=.claude/worktrees
TOOL_FOLDERS=(.claude .codex .agents)

# --- Functions ---

stride_section_paths() {
  sed -n '/^# >>> stride/,/^# <<< stride <<</{/^#/d;p;}' "$MAIN_REPO/.gitignore" 2>/dev/null || true
}

is_missing_from_worktree() {
  local path="$1"
  [ -e "$MAIN_REPO/$path" ] && [ ! -e "$WORKTREE/$path" ] && [ ! -L "$WORKTREE/$path" ] &&
    has_parents_in_worktree "$path"
}

has_parents_in_worktree() {
  local parent="$1"
  while [ "$parent" != "${parent%/*}" ]; do
    parent="${parent%/*}"
    if [ -L "$WORKTREE/$parent" ]; then
      leads_into_worktree "$parent" || return 1
    elif [ -f "$WORKTREE/$parent" ]; then
      return 1
    fi
  done
}

leads_into_worktree() {
  case "$(cd -P "$WORKTREE/$1" 2>/dev/null && pwd -P)/" in "$REAL_WORKTREE/"*) ;; *) return 1 ;; esac
}

hide_from_git() {
  printf '/%s\n' "$@" | sed 's/[][*?\\]/\\&/g; s/ $/\\ /' |
    { grep -vxFf "$EXCLUDE" || true; } >>"$EXCLUDE"
}

link_paths() {
  local path place
  hide_from_git "$@"
  for path in "$@"; do
    place="$WORKTREE/$path"
    [ -d "${place%/*}" ] || mkdir -p "${place%/*}"
    ln -s "$MAIN_REPO/$path" "$place"
  done
}

link_stride_path() {
  link_paths "$1"
  LINKED+=("$1")
}

link_missing_paths() {
  local path
  for path in $(stride_section_paths) "${EXTRA_PATHS[@]}"; do
    path="${path%/}"
    [ "$path" = "$WORKTREES_DIR" ] && continue
    if is_missing_from_worktree "$path"; then link_stride_path "$path"; fi
  done
}

named_paths() {
  [ -f "$SETTINGS" ] && grep -q '"worktree-links"' "$SETTINGS" || return 0
  if ! jq -e '(.["worktree-links"] // []) | type == "array" and all(type == "string")' "$SETTINGS" >/dev/null; then
    echo '.stride.json "worktree-links" must be a list of paths; none linked.' >&2
    return 0
  fi
  jq -r '(.["worktree-links"] // [])[]' "$SETTINGS"
}

is_plain_path() {
  case "$1" in
    "" | /* | *[[:space:]]* | *[*?[]* | .. | ../* | */.. | */../*) return 1 ;;
  esac
}

link_named_paths() {
  local path
  while IFS= read -r path; do
    if ! is_plain_path "$path"; then
      echo "Refused worktree-links name: $path" >&2
      continue
    fi
    path="${path%/}"
    if is_missing_from_worktree "$path"; then
      link_stride_path "$path"
    elif [ ! -e "$MAIN_REPO/$path" ] && [ ! -e "$WORKTREE/$path" ]; then
      ABSENT+=("$path")
    fi
  done < <(named_paths)
}

real_folder() {
  (cd -P "$1" 2>/dev/null && pwd -P) || echo "$1"
}

ignored_links() {
  local path
  git -C "$MAIN_REPO" ls-files -z --others --ignored --exclude-standard -- "$@" |
    while IFS= read -r -d '' path; do
      if [ -L "$MAIN_REPO/$path" ] && [ -e "$MAIN_REPO/$path" ]; then printf '%s\0' "$path"; fi
    done
}

is_safe_to_share() {
  local folder="$1"
  [ -d "$folder" ] && [ ! -e "$folder/.git" ] && [ ! -e "$folder/.env" ] && [ ! -L "$folder/.env" ]
}

can_be_carried_over() {
  local path="$1" end="$2"
  case "$end/" in "$REAL_MAIN_REPO/"* | "$REAL_OWN_SETTINGS/"*) return 1 ;; esac
  case "$path" in */*) return 0 ;; esac
  is_safe_to_share "$end"
}

only_borrowed() {
  local path paths=() ends=() index
  while IFS= read -r -d '' path; do paths+=("$path"); done
  [ "${#paths[@]}" -gt 0 ] || return 0
  while IFS= read -r path; do ends+=("$path"); done < <(
    cd "$MAIN_REPO" && printf './%s\0' "${paths[@]}" | xargs -0 realpath
  )
  [ "${#ends[@]}" -eq "${#paths[@]}" ] || die "Couldn't follow every borrowed link; none linked."
  for index in "${!paths[@]}"; do
    if can_be_carried_over "${paths[index]}" "${ends[index]}"; then printf '%s\0' "${paths[index]}"; fi
  done
}

is_borrowed() {
  ignored_links "$1" | only_borrowed | grep -qa .
}

entries_of_borrowed_tool_folders() {
  local folder entry
  shopt -s dotglob nullglob
  for folder in "${TOOL_FOLDERS[@]}"; do
    [ -L "$MAIN_REPO/$folder" ] && is_borrowed "$folder" || continue
    for entry in "$MAIN_REPO/$folder"/*; do
      entry="$folder/${entry##*/}"
      if [ "$entry" != "$WORKTREES_DIR" ] && [ -e "$MAIN_REPO/$entry" ]; then printf '%s\0' "$entry"; fi
    done
  done | only_borrowed
}

is_tool_folder() {
  case " ${TOOL_FOLDERS[*]} " in *" $1 "*) ;; *) return 1 ;; esac
}

borrowed_folders_around_listed_paths() {
  local parent places=()
  while IFS= read -r parent; do
    parent="${parent%/}"
    while [ "$parent" != "${parent%/*}" ]; do
      parent="${parent%/*}"
      if [ -L "$MAIN_REPO/$parent" ] && ! is_tool_folder "$parent"; then places+=(":(literal)$parent"); fi
    done
  done < <(stride_section_paths; named_paths 2>/dev/null)
  [ "${#places[@]}" -gt 0 ] || return 0
  ignored_links "${places[@]}" | only_borrowed
}

borrowed_links() {
  local entry places=("${TOOL_FOLDERS[@]/%//}" ":(exclude)$WORKTREES_DIR")
  shopt -s dotglob nullglob
  for entry in "$MAIN_REPO"/*; do
    if [ -L "$entry" ] && ! is_tool_folder "${entry##*/}"; then
      places+=(":(literal)${entry##*/}")
    fi
  done
  ignored_links "${places[@]}" | only_borrowed
}

link_borrowed() {
  local path missing=()
  while IFS= read -r -d '' path; do
    if is_missing_from_worktree "$path"; then missing+=("$path"); fi
  done
  [ "${#missing[@]}" -gt 0 ] || return 0
  link_paths "${missing[@]}"
  BORROWED=$((BORROWED + ${#missing[@]}))
}

report_links() {
  [ "${#LINKED[@]}" -gt 0 ] && echo "Linked from $MAIN_REPO into the worktree: ${LINKED[*]}"
  [ "$BORROWED" -gt 0 ] && echo "Borrowed links made: $BORROWED"
  [ "${#ABSENT[@]}" -gt 0 ] && echo "Not linked, missing from the main checkout: ${ABSENT[*]}"
  return 0
}

# --- Execution ---

require_args "$@"
MAIN_REPO="$1"
WORKTREE="$2"
EXCLUDE="$(git -C "$WORKTREE" rev-parse --path-format=absolute --git-common-dir)/info/exclude"
SETTINGS="$MAIN_REPO/.stride.json"
REAL_MAIN_REPO="$(real_folder "$MAIN_REPO")"
REAL_WORKTREE="$(real_folder "$WORKTREE")"
REAL_OWN_SETTINGS="$(real_folder "${HOME:-}/.claude")"
LINKED=()
BORROWED=0
ABSENT=()
mkdir -p "$(dirname "$EXCLUDE")"
link_borrowed < <(entries_of_borrowed_tool_folders)
link_borrowed < <(borrowed_folders_around_listed_paths)
link_missing_paths
link_named_paths
link_borrowed < <(borrowed_links)
report_links
