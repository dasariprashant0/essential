@AGENTS.md

## Notes for Claude Code

- `AGENTS.md` above is the canonical context. Keep it the single source; put only Claude-specific notes here.
- Expo's official skills are in `.claude/skills/`. Use `expo-dev-client`, `eas-*` and `expo-module` skills for build and native work.
- `.claude/settings.json` holds the project's permission allow and deny lists. Never force-push, `reset --hard` or `rm -rf`.
- The planning artifacts on claude.ai (product plan, alarm research, screen designs) are private to the maintainer. The repo's `docs/` folder is the public, authoritative copy. If you learn something new, write it into `docs/`, not only into chat.
- Work on a branch and open a PR; `main` is protected and needs CI to pass.
- When a task needs a decision listed in `docs/open-questions.md`, ask instead of picking silently.
