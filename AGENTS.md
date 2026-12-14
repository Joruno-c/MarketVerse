# MarketVerse 自动化开发助手协作约定

[项目入口](README.md) · [贡献流程](CONTRIBUTING.md) · [架构与验收边界](docs/ARCHITECTURE.md)

- Read docs/ROADMAP.md and docs/ARCHITECTURE.md before extending a phase. Keep Demo usable offline without secrets. User-facing copy is simplified Chinese.
- Use pnpm workspaces, strict TypeScript and existing package boundaries. Keep providers, finance, persistence and WebGL independent. Do not couple ledger math to UI or rendering.
- Use fixed precision or decimal calculations with explicit rounding for ledger amounts. Preserve transaction audit data. Never count external cash flows as gains.
- Keep stable IDs, deterministic scenes and simulated labels. No trading, telemetry, portfolio transmission or public deployment. Secrets stay on the server. Bind local services to loopback. Validate files before saving.
- Build original geometry, textures and UI. Avoid individual meshes per window. Maintain accessibility and reduced motion.
- Check pnpm typecheck, lint, test, build and test:e2e for affected workflows. Verify real WebGL screenshots when graphics change and document known gaps. Never assert untested support.
- Do not publish, push or overwrite unrelated work. Keep docs, tests and schema versions in sync with changes.
