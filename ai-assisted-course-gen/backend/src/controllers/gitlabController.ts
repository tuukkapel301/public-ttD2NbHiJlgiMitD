//src/controllers/gitlabContoller.ts
import "dotenv/config";
import axios from "axios";
import { GITLAB_API_URL, GITLAB_TOKEN, GITLAB_PROJECT_ID } from "../utils/config.js";
import { BadRequest, NotFound } from "../errors/index.js";
import { StatusCodes } from "http-status-codes";
import { APIError } from "../errors/index.js"
import { exec } from "child_process";
import { promisify } from "util";
import { Request, Response } from "express";
import path from 'path'
import { initializeWorkspace, reAddBlockIdsToDocs, stripBlockIdsFromDocs, syncSiteNameFromIndex } from "./workspaceController.js";

const WORKSPACE_DIR = process.env.WORKSPACE_DIR;
if (!WORKSPACE_DIR) {
  throw new NotFound("Workspace dir not found in gitlab controller", StatusCodes.NOT_FOUND)
}

// Workspace for local development
// const WORKSPACE_DIR = path.resolve(process.cwd(), "../");

const execAsync = promisify(exec);

const getGitCwd = () => {
  if (!WORKSPACE_DIR) return null;
  return { cwd: WORKSPACE_DIR };
};

if (!GITLAB_PROJECT_ID || !GITLAB_TOKEN || !GITLAB_API_URL) {
  throw new BadRequest("Missing GitLab config in environment", StatusCodes.BAD_REQUEST);
}

const api = axios.create({
    baseURL: GITLAB_API_URL,
    headers: {
        "PRIVATE-TOKEN": GITLAB_TOKEN
    }
});

interface WriteFileParams {
  path: string;
  content: string;
  branch: string;
  commitMessage?: string;
  refBranch?: string;
};

interface MergeRequestParams {
  sourceBranch: string;
  targetBranch: string;
  title: string;
  description?: string;
};

type GitPullResult =
  | { success: true; skipped?: boolean }
  | { success: false; error: string };

const gitPull = async (branch: string): Promise<GitPullResult> => {
  const options = getGitCwd();

  if (!options) {
    console.log("WORKSPACE_DIR not set → skipping git pull");
    return { success: true, skipped: true };
  }

  try {
    const { stdout } = await execAsync(
      "git rev-parse --is-inside-work-tree",
      options
    );

    if (stdout.trim() !== "true") {
      console.log("No git repo in workspace → skipping git pull");
      return { success: true, skipped: true };
    }

    await execAsync(`git pull origin ${branch}`, options);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
};

const createBranch = async (branchName: string, refBranch?: string) => {
  console.log("createBranch called");
  console.log(`Checking if branch "${branchName}" already exists...`);
  console.log(`Ref branch: ${refBranch}`);

  const branches = await api.get(`/projects/${GITLAB_PROJECT_ID}/repository/branches`);
  const existingBranch = branches.data.find((b: any) => b.name === branchName);

  if (existingBranch) {
    console.log(`Branch ${branchName} already exists, skipping creation.`);
  } else {
    const url = `/projects/${GITLAB_PROJECT_ID}/repository/branches`;
    try {
      const res = await api.post(url, {
        branch: branchName,
        ref: refBranch || "main"
      });

      console.log(`Branch ${branchName} created in GitLab.`);
    } catch (err: any) {
      console.error(`Error creating branch in GitLab: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  try {
    const execAsync = promisify(exec);
    const options = getGitCwd();

    if (!options) {
      console.log("Local git disabled → skipping local branch creation");
      return { success: true, created: false };
    }

    console.log("Checking if the current directory is a Git repository...");
    const { stdout } = await execAsync("git rev-parse --is-inside-work-tree", options);
    
    if (stdout.trim() !== "true") {
      console.log("Not inside a Git repository, skipping local branch creation.");
      return { success: true, created: false };
    }

    console.log("Fetching all branches...");
    await execAsync("git fetch --all", options);

    console.log(`Creating local branch ${branchName}...`);
    await execAsync(`git branch ${branchName} origin/${branchName}`, options);

    console.log(`Local branch ${branchName} created.`);
  } catch (err: any) {
    console.error(`Error creating local branch ${branchName}: ${err.message}`);
    return { success: false, error: err.message };
  }

  return { success: true, created: true };
};

const switchBranch = async (branch: string) => {
  const execAsync = promisify(exec);
  const options = getGitCwd();
  if (!options) {
    return { success: true, skipped: true };
  }

  try {
    console.log(`Switching to branch ${branch}...`);
    await execAsync(`git switch ${branch}`, options);
    return { success: true };
  } catch (err: any) {
    console.error(`Failed to switch branch: ${err.message}`);
    return { success: false, error: err.message };
  }
};

const commitFile = async (
  branch: string,
  filePath: string,
  content: string,
  commitMessage: string,
  action: "create" | "update",
) => {
  console.log("commitFile called")
  console.log("  branch:", branch);
  console.log("  file:", filePath);
  console.log("  action:", action);
  console.log("  message:", commitMessage);

  const pullResult = await gitPull(branch);

  if (!pullResult.success) {
    return { success: false, error: pullResult.error };
  }

  if (pullResult.skipped) {
    console.log("Local git repo not present → continuing with GitLab API only");
  }

  const url = `/projects/${GITLAB_PROJECT_ID}/repository/commits`;

  try {
    const res = await api.post(url, {
      branch,
      commit_message: commitMessage,
      actions: [
        {
          action,
          file_path: filePath,
          content
        }
      ]
    });

    console.log("commit created");
    console.log("commit id:", res.data.id);
    console.log("short id:", res.data.short_id);

    return { success: true, data: res.data };

  } catch (err: any) {
    return {
      success: false,
      error: err.response?.data?.message || err.message,
      code: err.response?.status ?? 500
    };
  }
}

const fileExists = async (branch: string, path: string) => {
  const url = `/projects/${GITLAB_PROJECT_ID}/repository/files/${encodeURIComponent(path)}?ref=${branch}`;
  return api
    .get(url)
    .then(() => true)
    .catch((err) => {
      if (err.response?.status === 404) {
        return false;
      }
      throw new APIError("Error", StatusCodes.INTERNAL_SERVER_ERROR);
  });
}

const writeFile = async ({ path, content, branch, commitMessage, refBranch }: WriteFileParams) => {
  console.log("writeFile called")
  const branches = await api.get(`/projects/${GITLAB_PROJECT_ID}/repository/branches`);
  const exists = branches.data.some((b: any) => b.name === branch);
  if (!exists) {
    await createBranch(branch, refBranch);
  }

  const fileAlreadyExists = await fileExists(branch, path);
  const finalMessage = commitMessage || (fileAlreadyExists ? `Update file ${path}` : `Create file ${path}`);

  const result = await commitFile(
    branch,
    path,
    content,
    finalMessage,
    fileAlreadyExists ? "update" : "create",
  );

  if (!result.success) {
    return result;
  }

  return { success: true, file: path, updated: fileAlreadyExists };
}

const createMergeRequest = async ({
  sourceBranch,
  targetBranch,
  title,
  description,
}: MergeRequestParams) => {
  console.log("createMergeRequest called")
  console.log("source:", sourceBranch);
  console.log("target:", targetBranch);
  console.log("title:", title);

  const branchExists = async (branch: string): Promise<boolean> => {
    try {
      await api.get(
        `/projects/${GITLAB_PROJECT_ID}/repository/branches/${encodeURIComponent(branch)}`
      );
      return true;
    } catch (err: any) {
      if (err.response?.status === 404) return false;
      throw err;
    }
  };

  console.log("Checking source branch:", sourceBranch);
  if (!(await branchExists(sourceBranch))) {
    console.log(`Source branch "${sourceBranch}" does not exist`);
    return { success: false, error: `Source branch "${sourceBranch}" does not exist` };
  }

  console.log("Checking target branch:", targetBranch);
  if (!(await branchExists(targetBranch))) {
    console.log(`Target branch "${targetBranch}" does not exist`);
    return { success: false, error: `Target branch "${targetBranch}" does not exist` };
  }

  try {
    const url = `/projects/${GITLAB_PROJECT_ID}/merge_requests`;
    const res = await api.post(url, {
      source_branch: sourceBranch,
      target_branch: targetBranch,
      title,
      description: description || "",
    });

    console.log("MR created");
    console.log("MR iid:", res.data.iid);
    console.log("MR url:", res.data.web_url);

    return { success: true, mergeRequestId: res.data.iid, url: res.data.web_url };

  } catch (err: any) {
    return {
      success: false,
      error: err.response?.data?.message || err.message,
      code: err.response?.status ?? 500
    };
  }
};

const pushLocalChanges = async ({
  commitMessage
}: {
  commitMessage: string;
}) => {

  const options = getGitCwd();
  if (!options) {
    return { success: true, skipped: true };
  }

  try {

    await stripBlockIdsFromDocs();
    await syncSiteNameFromIndex(WORKSPACE_DIR);

    await execAsync(`git config user.name "Course Bot"`, options);
    await execAsync(`git config user.email "course-bot@example.com"`, options);

    await execAsync(`git pull`, options);

    const { stdout } = await execAsync(`git status --porcelain`, options);

    if (!stdout.trim()) {
      return { success: true, committed: false };
    }

    await execAsync(`git add .`, options);
    await execAsync(`git commit -m "${commitMessage}"`, options);
    await execAsync(`git push`, options);

    return { success: true, committed: true };

  } catch (err: any) {

    return {
      success: false,
      error: err.message || String(err)
    };

  } finally {
    try {
      await reAddBlockIdsToDocs();
    } catch (e) {
      console.error("Failed to restore block IDs:", e);
    }

  }
};

async function resetWorkspaceToRemote() {
  console.log("Reset workspace to remote called")
  const cmd = `
    cd ${WORKSPACE_DIR} &&
    git fetch origin &&
    git reset --hard origin/main &&
    git clean -fd
  `;

  try {
      console.log("Resetting workspace to remote")
      await execAsync(cmd);
  } catch (err: any) {

    return {
      success: false,
      error: err.message || String(err)
    };
  } finally {
    console.log("Reinitializing the workspace")
    await initializeWorkspace()
  }
}


export {
    createBranch,
    commitFile,
    writeFile,
    createMergeRequest,
    pushLocalChanges,
    switchBranch,
    resetWorkspaceToRemote
}
