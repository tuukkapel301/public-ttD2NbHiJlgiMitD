//src/controllers/courseController.ts
import fs from "fs";
import path from "path";
import { BadRequest } from '../errors/index.js'
import { StatusCodes } from "http-status-codes";

// Workspace for for local development
// const WORKSPACE_ROOT = path.resolve(process.cwd(), "../");

const WORKSPACE_ROOT = process.env.WORKSPACE_DIR

if (!WORKSPACE_ROOT) {
  throw new BadRequest("Workspace root not defined", StatusCodes.BAD_REQUEST)
}

const COURSE_METADATA_PATH = path.join(
  WORKSPACE_ROOT,
  "course_metadata.json"
);

export type TagToModuleIndex = Record<string, string[]>;
export type CourseTagIndex = Record<string, string[]>;
export type CourseModule = {
  module_id: string;
  title: string;
  summary: string;
  tags: string[];
  topics: string[];
  importance: "core" | "supporting" | "optional";
  volatility: "low" | "medium" | "high";
  last_updated: string;
};
export type CourseMetadata = {
  course: {
    id: string;
    title: string;
    domain: string;
    level: "introductory" | "intermediate" | "advanced";
    language: string;
  };
  modules: CourseModule[];
};

let cachedMetadata: any | null = null;

function loadCourseMetadata() {
  if (cachedMetadata) {
    return cachedMetadata;
  }

  if (!fs.existsSync(COURSE_METADATA_PATH)) {
    throw new Error("course_metadata.json not found in WORKSPACE_ROOT");
  }

  const raw = fs.readFileSync(COURSE_METADATA_PATH, "utf-8");
  cachedMetadata = JSON.parse(raw);

  return cachedMetadata;
}

function buildCourseTagIndex(courseMetadata: any): CourseTagIndex {
  const index: CourseTagIndex = {};

  for (const module of courseMetadata.modules) {
    index[module.module_id] = module.tags;
  }

  return index;
}

function buildTagToModuleIndex(courseMetadata: any): TagToModuleIndex {
  const index: TagToModuleIndex = {};

  for (const module of courseMetadata.modules) {
    for (const tag of module.tags) {
      if (!index[tag]) {
        index[tag] = [];
      }
      index[tag].push(module.module_id);
    }
  }

  return index;
}

const courseMetadata = loadCourseMetadata();
const tagIndex = buildTagToModuleIndex(courseMetadata);

const matchNewsToModules = (newsTags: string[]): string[] => {
  const affected = new Set<string>();

  for (const tag of newsTags) {
    const modules = tagIndex[tag];
    if (modules) {
      modules.forEach(m => affected.add(m));
    }
  }

  return Array.from(affected);
}

const matchNewsToModulesDetailed = (newsTags: string[]) => {
  const matches: Record<string, string[]> = {};

  for (const tag of newsTags) {
    const modules = tagIndex[tag];
    if (!modules) continue;

    for (const moduleId of modules) {
      if (!matches[moduleId]) {
        matches[moduleId] = [];
      }
      matches[moduleId].push(tag);
    }
  }

  return matches;
};


export { loadCourseMetadata, buildCourseTagIndex, buildTagToModuleIndex, matchNewsToModules, matchNewsToModulesDetailed }
