import { ToolUnion } from "@anthropic-ai/sdk/resources";

export const tools: ToolUnion[] = [
  {
    name: "create_branch",
    description: "Creates a new branch in GitLab",
    input_schema: {
      type: "object" as const,
      properties: {
        branch: { type: "string" }
      },
      required: ["branch"]
    }
  },
  {
    name: "write_file",
    description: "Write a file into the repository",
    input_schema: {
      type: "object" as const,
      properties: {
        path: { type: "string" },
        content: { type: "string" },
        branch: { type: "string" }
      },
      required: ["path", "content", "branch"]
    }
  },
  {
    name: "create_merge_request",
    description: "Create a merge request in GitLab",
    input_schema: {
      type: "object" as const,
      properties: {
        sourceBranch: { type: "string" },
        targetBranch: { type: "string" },
        title: { type: "string" },
        description: { type: "string" }
      },
      required: ["sourceBranch", "targetBranch", "title"]
    }
  }
];
