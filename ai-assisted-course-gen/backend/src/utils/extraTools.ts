import yaml from "js-yaml";
import { StatusCodes } from "http-status-codes";
import { APIError, BadRequest } from "../errors/index.js";
import fs from "fs";
import path from "path";


export interface ParsedModule {
  id: number;
  title: string;
  topics: string[];
}

const parseModulesFromPlan = (md: string): ParsedModule[] => {
  const lines: string[] = md.split("\n");
  const modules: ParsedModule[] = [];
  let current: ParsedModule | null = null;
  let id = 1;

  for (const line of lines) {
    // Match module header
    const modMatch = line.match(/^(?:##\s*)?(?:Module|Moduuli)\s+(\d+):\s+(.*)/i);
    if (modMatch !== null) {
      // Push previous module
      if (current) modules.push(current);

      current = {
        id: id++,
        title: (modMatch[2] as string).trim(),
        topics: [],
      };
      continue;
    }

    // Match topic
    const topicMatch = line.match(/^\-\s+(.*)/);
    if (topicMatch && current) {
      current.topics.push((topicMatch[1] as string).trim());
    }
  }

  // Push last module
  if (current) modules.push(current);

  return modules;
}

const truncateDescription = (md: string): string => {
  const cutoff = "## Esitietovaatimukset";
  const index = md.indexOf(cutoff);
  if (index === -1) return md;
  return md.slice(0, index).trim();
}

const parseModulesFromMkdocsNav = (nav: any[]) => {
  const modules = [];

  for (const entry of nav) {
    const moduleName = Object.keys(entry)[0];
    if (!moduleName) continue;

    // Only modules
    if (!/^Module\s+\d+/i.test(moduleName)) continue;

    const moduleContent = entry[moduleName];
    if (!Array.isArray(moduleContent) || moduleContent.length === 0) continue;

    const firstItem = moduleContent[0];
    const title = Object.keys(firstItem)[0];
    
    if (!title) continue;
    const filePath = firstItem[title];

    modules.push({
      moduleName,
      title,
      filePath,
    });
  }

  return modules;
};

const resolveModuleMarkdownPath = (
  moduleId: string,
  mkdocsModules: { moduleId: string; filePath: string }[]
) => {
  const entry = mkdocsModules.find(m => m.moduleId === moduleId);
  return entry?.filePath ?? null;
}

export {
  parseModulesFromPlan,
  truncateDescription,
  parseModulesFromMkdocsNav,
  resolveModuleMarkdownPath,
}