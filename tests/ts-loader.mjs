import { register } from "node:module";
import { pathToFileURL } from "node:url";

const hookSource = `
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = process.cwd();

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const rel = specifier.slice(2);
    const candidateTs = path.join(rootDir, "src", rel + ".ts");
    const candidateIndex = path.join(rootDir, "src", rel, "index.ts");
    if (fs.existsSync(candidateTs)) {
      return nextResolve(pathToFileURL(candidateTs).href, context);
    }
    if (fs.existsSync(candidateIndex)) {
      return nextResolve(pathToFileURL(candidateIndex).href, context);
    }
  }
  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    !path.extname(specifier) &&
    context.parentURL?.startsWith("file:")
  ) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const candidateTs = path.resolve(parentDir, specifier + ".ts");
    const candidateIndex = path.resolve(parentDir, specifier, "index.ts");
    if (fs.existsSync(candidateTs)) {
      return nextResolve(pathToFileURL(candidateTs).href, context);
    }
    if (fs.existsSync(candidateIndex)) {
      return nextResolve(pathToFileURL(candidateIndex).href, context);
    }
  }
  return nextResolve(specifier, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(hookSource).toString("base64")}`, pathToFileURL("./"));
