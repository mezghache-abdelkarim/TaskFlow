#!/bin/sh
set -eu

if ! command -v tmux >/dev/null 2>&1; then
  echo 'make run requires tmux on the host. Install tmux, then run make run again.' >&2
  exit 1
fi

project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
project_key=$(printf '%s' "$project_dir" | cksum | cut -d ' ' -f 1)
session="taskflow-$project_key"

if ! tmux has-session -t "=$session" 2>/dev/null; then
  tmux new-session -d -s "$session" -n workspace -c "$project_dir" -x 160 -y 45
fi

tmux set-option -w -t "$session:workspace" remain-on-exit on
tmux set-option -t "$session" mouse on
shell_pane=$(tmux list-panes -t "$session:workspace" -F '#{pane_id}' | sed -n '1p')
pane_count=$(tmux list-panes -t "$session:workspace" -F '#{pane_id}' | wc -l)
if [ "$pane_count" -eq 1 ]; then
  tmux select-pane -t "$shell_pane" -T 'TaskFlow shell'
  logs_pane=$(tmux split-window -h -l '60%' -P -F '#{pane_id}' -t "$shell_pane" -c "$project_dir" \
    'docker compose logs --follow --tail=80 api frontend db')
  tmux select-pane -t "$logs_pane" -T 'TaskFlow logs'
  tmux select-pane -t "$shell_pane"
fi

if [ -n "${TMUX:-}" ]; then
  tmux switch-client -t "=$session"
elif [ -t 0 ] && [ -t 1 ]; then
  tmux attach-session -t "=$session"
else
  printf 'TaskFlow split-screen workspace is running. Open it in your terminal with:\n  tmux attach-session -t %s\n' "$session"
fi
