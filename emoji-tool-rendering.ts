import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import {
	createBashToolDefinition,
	createEditToolDefinition,
	createFindToolDefinition,
	createGrepToolDefinition,
	createLsToolDefinition,
	createReadToolDefinition,
	createWriteToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Container, Text } from "@earendil-works/pi-tui";
import path from "node:path";

function basenameOrSelf(value: string | undefined, fallback: string): string {
	if (!value) return fallback;
	const normalized = value.replace(/^@/, "");
	const base = path.basename(normalized);
	return base || normalized || fallback;
}

function commandName(command: string | undefined): string {
	if (!command) return "bash";
	const first = command.trim().split(/\s+/)[0];
	return first || "bash";
}

function compactLabel(toolName: string, args: Record<string, unknown> | undefined): string {
	switch (toolName) {
		case "read":
			return `📖 ${basenameOrSelf(args?.path as string | undefined, "read")}`;
		case "edit":
			return `✏️ ${basenameOrSelf(args?.path as string | undefined, "edit")}`;
		case "write":
			return `📝 ${basenameOrSelf(args?.path as string | undefined, "write")}`;
		case "grep":
			return `🔎 ${basenameOrSelf((args?.path as string | undefined) ?? ".", "grep")}`;
		case "find":
			return `🔍 ${basenameOrSelf((args?.path as string | undefined) ?? ".", "find")}`;
		case "ls":
			return `📂 ${basenameOrSelf((args?.path as string | undefined) ?? ".", "ls")}`;
		case "bash":
			return `⚙️ ${commandName(args?.command as string | undefined)}`;
		default:
			return `⚙️ ${toolName}`;
	}
}

function emptyComponent(): Container {
	return new Container();
}

export default function (pi: ExtensionAPI) {
	const cwd = process.cwd();

	pi.on("session_start", async (_event, ctx) => {
		if (!ctx.hasUI) return;
		ctx.ui.setToolsExpanded(false);
		ctx.ui.setHiddenThinkingLabel("💭");
	});

	const originals = {
		read: createReadToolDefinition(cwd),
		edit: createEditToolDefinition(cwd),
		write: createWriteToolDefinition(cwd),
		grep: createGrepToolDefinition(cwd),
		find: createFindToolDefinition(cwd),
		ls: createLsToolDefinition(cwd),
		bash: createBashToolDefinition(cwd),
	};

	for (const [toolName, original] of Object.entries(originals)) {
		pi.registerTool({
			...original,
			renderShell: original.renderShell,
			renderCall(args, theme, context) {
				if (context.expanded && original.renderCall) {
					return original.renderCall(args, theme, context);
				}
				return new Text(theme.fg("toolTitle", compactLabel(toolName, args as Record<string, unknown>)), 0, 0);
			},
			renderResult(result, options, theme, context) {
				if (options.expanded || context.isError) {
					if (original.renderResult) {
						return original.renderResult(result, options, theme, context);
					}
					return emptyComponent();
				}
				return emptyComponent();
			},
		});
	}
}
