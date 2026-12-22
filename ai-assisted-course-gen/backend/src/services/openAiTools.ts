import OpenAI from "openai";

export const tools = [
  {
    type: "function",
    function: {
      name: "create_branch",
      description: "Creates a new branch in GitLab",
      parameters: {
        type: "object",
        properties: {
          branch: { type: "string" }
        },
        required: ["branch"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description: "Write a file into the repository",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string" },
          content: { type: "string" },
          branch: { type: "string" }
        },
        required: ["path", "content", "branch"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "create_merge_request",
      description: "Create a merge request in GitLab",
      parameters: {
        type: "object",
        properties: {
          sourceBranch: { type: "string" },
          targetBranch: { type: "string" },
          title: { type: "string" },
          description: { type: "string" }
        },
        required: ["sourceBranch", "targetBranch", "title"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_sfia_skills",
      description: "Hakee yhden tai useamman SFIA-skillin koodeilla tai hakusanoilla.",
      strict: true,
      parameters: {
        type: "object",
        properties: {
          codes: {
            type: ["array", "null"],
            description: "List of SFIA skill codes, e.g. [\"ITSP\", \"ISCO\"]",
            items: { type: "string" }
          },
          names: {
            type: ["array", "null"],
            description: "List of search terms for skill names",
            items: { type: "string" }
          }
        },
        required: ["codes", "names"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "read_local_file",
      description: "Reads a file from agent workspace. If used to read from docs/... -folders, INCLUDE full path eg. docs/..., otherwise, use ONLY file name",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string" }
        },
        required: ["path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "write_local_file",
      description: "Writes a file to agent workspace. When used to write to docs use full path, eg. docs/<name-of-a-folder-or-file>/..., otherwise, use ONLY file name",
      parameters: {
        type: "object",
        properties: {
          filename: { type: "string" },
          content: { type: "string" },
          target: { type: "string", enum: ["openai", "oss"] }
        },
        required: ["filename", "content", "target"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "read_local_docs",
      description: "Lists all files and subfolders from docs. If used to fetch subpaths, DO NOT INCLUDE 'docs' to the path since it's included in the tool, ONLY subpaths",
      parameters: {
        type: "object",
        properties: {
          subPath: { type: "string" },
        },
        required: []
      }
    }
  },
  {
    type: "function",
    function: {
      name: "delete_from_docs",
      description: "Deletes a file or a folder recursively from docs. DO NOT include 'docs' to path, since it's included in the tool, ONLY subpaths",
      parameters: {
        type: "object",
        properties: {
          targetPath: { type: "string" },
        },
        required: ["targetPath"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "clear_docs",
      description: "Deletes the entire contents of the docs folder, except index.md",
      parameters: {}
    }
  },
  {
    type: "function",
    function: {
      name: "move_or_rename",
      description: "Moves or renames a file in the docs. DO NOT include 'docs' to path, since it's included in the tool, ONLY subpaths. Renaming: e.g. from folder/file.md to folder/renamed-file.md. Moving: e.g. from old-folder/file.md to new-folder/file.md",
      parameters: {
        type: "object",
        properties: {
          from: { type: "string" },
          to: { type: "string" },
        },
        required: ["from", "to"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "push_local_changes",
      description: "Pushes local changes to a branch in gitlab",
      parameters: {
        type: "object",
        properties: {
          commitMessage: { type: "string" }
        },
        required: ["commitMessage"]
      }
    }
  },
    {
    type: "function",
    function: {
      name: "switch_branch",
      description: "Switches the local git repository to the given branch",
      parameters: {
        type: "object",
        properties: {
          branch: { type: "string" },
        },
        required: ["branch"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "list_workspace",
      description: "List files and folders (not recursively) from workspace or workspace subfolder",
      parameters: {
        type: "object",
        properties: {
          subPath: { type: "string" },
        },
      }
    }
  },
] as const satisfies OpenAI.Chat.Completions.ChatCompletionTool[];
