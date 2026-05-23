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

function compactCommand(command: string | undefined): string {
	if (!command) return "bash";
	const singleLine = command.replace(/\s+/g, " ").trim();
	if (!singleLine) return "bash";
	return singleLine.length > 80 ? `${singleLine.slice(0, 77)}...` : singleLine;
}

function shortPattern(value: string | undefined, fallback: string): string {
	if (!value) return fallback;
	return value.length > 32 ? `${value.slice(0, 29)}...` : value;
}

function compactLabel(toolName: string, args: Record<string, unknown> | undefined): string {
	switch (toolName) {
		case "read":
			return `Read ${basenameOrSelf(args?.path as string | undefined, "read")}`;
		case "edit":
			return `Edit ${basenameOrSelf(args?.path as string | undefined, "edit")}`;
		case "write":
			return `Write ${basenameOrSelf(args?.path as string | undefined, "write")}`;
		case "grep": {
			const pattern = shortPattern(args?.pattern as string | undefined, "pattern");
			const where = basenameOrSelf((args?.path as string | undefined) ?? ".", ".");
			return `grep ${pattern} in ${where}`;
		}
		case "find": {
			const pattern = shortPattern(args?.pattern as string | undefined, "pattern");
			const where = basenameOrSelf((args?.path as string | undefined) ?? ".", ".");
			return `find ${pattern} in ${where}`;
		}
		case "ls":
			return `ls ${basenameOrSelf((args?.path as string | undefined) ?? ".", "ls")}`;
		case "bash":
			return compactCommand(args?.command as string | undefined);
		default:
			return toolName;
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
		ctx.ui.setHiddenThinkingLabel();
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
				let text = theme.fg("toolTitle", compactLabel(toolName, args as Record<string, unknown>));
				if (context.isError) {
					text += theme.fg("error", " [failed]");
				}
				return new Text(text, 0, 0);
			},
			renderResult(result, options, theme, context) {
				if (options.expanded) {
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
