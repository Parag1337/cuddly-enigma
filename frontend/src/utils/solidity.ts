export interface SolidityRequire {
  line: number;
  condition: string;
  message: string;
  functionName: string | null;
}

export interface SolidityFunction {
  name: string;
  signature: string;
  visibility: string;
  mutability: string;
  startLine: number;
  endLine: number;
  isPayable: boolean;
  isView: boolean;
  parameters: string;
}

export interface SolidityEvent {
  name: string;
  parameters: string;
  line: number;
}

export interface SolidityStateVariable {
  name: string;
  type: string;
  visibility: string;
  line: number;
}

export interface SolidityAnalysis {
  lines: string[];
  contractName: string;
  functions: SolidityFunction[];
  events: SolidityEvent[];
  requires: SolidityRequire[];
  stateVariables: SolidityStateVariable[];
  imports: string[];
}

function lineNumberAt(source: string, index: number): number {
  return source.slice(0, index).split("\n").length;
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function findFunctionEnd(
  lines: string[],
  startLine: number,
): number {
  let depth = 0;
  let started = false;

  for (let index = startLine - 1; index < lines.length; index += 1) {
    const line = lines[index];
    for (const char of line) {
      if (char === "{") {
        depth += 1;
        started = true;
      } else if (char === "}") {
        depth -= 1;
      }
    }
    if (started && depth === 0) {
      return index + 1;
    }
  }

  return lines.length;
}

export function analyzeSolidity(source: string): SolidityAnalysis {
  const lines = source.split("\n");
  const contractMatch = /contract\s+(\w+)/.exec(source);
  const contractName = contractMatch?.[1] ?? "Contract";

  const functions: SolidityFunction[] = [];
  const functionRegex =
    /^\s*function\s+(\w+)\s*\(([^)]*)\)\s*([a-zA-Z_]*)\s*([^{;]*)\{/;

  lines.forEach((line, index) => {
    const match = functionRegex.exec(line);
    if (match) {
      const [, name, parameters, visibility, attributes] = match;
      const signature = `${name}(${normalizeWhitespace(parameters)})`;
      functions.push({
        name,
        signature,
        visibility: visibility || "public",
        mutability: attributes.trim(),
        startLine: index + 1,
        endLine: findFunctionEnd(lines, index + 1),
        isPayable: /\bpayable\b/.test(attributes),
        isView: /\bview\b/.test(attributes),
        parameters: normalizeWhitespace(parameters),
      });
      return;
    }

    if (/^\s*receive\s*\(\s*\)\s*external\s+payable\s*\{/.test(line)) {
      functions.push({
        name: "receive",
        signature: "receive()",
        visibility: "external",
        mutability: "payable",
        startLine: index + 1,
        endLine: findFunctionEnd(lines, index + 1),
        isPayable: true,
        isView: false,
        parameters: "",
      });
    }
  });
  functions.sort((a, b) => a.startLine - b.startLine);

  const events: SolidityEvent[] = [];
  const eventRegex = /event\s+(\w+)\s*\(([^;]*)\)\s*;/g;
  for (const match of source.matchAll(eventRegex)) {
    events.push({
      name: match[1],
      parameters: normalizeWhitespace(match[2]),
      line: lineNumberAt(source, match.index ?? 0),
    });
  }

  const requires: SolidityRequire[] = [];
  const requireRegex = /require\s*\(([\s\S]*?),\s*"([^"]*)"\s*\)/g;
  for (const match of source.matchAll(requireRegex)) {
    const line = lineNumberAt(source, match.index ?? 0);
    const fn = functions.find(
      (candidate) => line >= candidate.startLine && line <= candidate.endLine,
    );
    requires.push({
      line,
      condition: normalizeWhitespace(match[1]),
      message: match[2],
      functionName: fn?.name ?? null,
    });
  }

  const stateVariables: SolidityStateVariable[] = [];
  const stateRegex =
    /^\s*(mapping\s*\([^;]+\)|uint256|uint|address|bool|string|bytes32)\s+(public|private|internal)\s+(\w+)\s*;/;
  lines.forEach((line, index) => {
    const match = stateRegex.exec(line);
    if (!match) return;
    stateVariables.push({
      type: normalizeWhitespace(match[1]),
      visibility: match[2],
      name: match[3],
      line: index + 1,
    });
  });

  const imports = Array.from(
    source.matchAll(/import\s+[^;]+;/g),
    (match) => match[0],
  );

  return {
    lines,
    contractName,
    functions,
    events,
    requires,
    stateVariables,
    imports,
  };
}

export function getFunctionBody(
  analysis: SolidityAnalysis,
  fn: SolidityFunction,
): string {
  return analysis.lines.slice(fn.startLine - 1, fn.endLine).join("\n");
}

export function getFunctionEvents(
  analysis: SolidityAnalysis,
  fn: SolidityFunction,
): string[] {
  const body = getFunctionBody(analysis, fn);
  return Array.from(
    new Set(Array.from(body.matchAll(/\bemit\s+(\w+)\s*\(/g), (m) => m[1])),
  );
}

export function getEventSignature(event: SolidityEvent): string {
  const types = event.parameters
    .split(",")
    .map((part) => part.trim().split(/\s+/)[0] ?? "")
    .filter(Boolean)
    .join(",");
  return `${event.name}(${types})`;
}

export function getFunctionRange(
  analysis: SolidityAnalysis,
  name: string,
): { startLine: number; endLine: number } | null {
  const fn = analysis.functions.find((candidate) => candidate.name === name);
  if (!fn) return null;
  return { startLine: fn.startLine, endLine: fn.endLine };
}

export function getSolidityLanguageLabel(): string {
  return "Solidity";
}
