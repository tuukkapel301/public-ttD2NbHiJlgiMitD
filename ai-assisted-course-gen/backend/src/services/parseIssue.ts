//src/services/parseIssue.ts
export const parseIssue = async (description: string) => {
  console.log("Parsing issue description…");
  console.log(description);

  const fileMatch = description.match(/File:\s*(.+)/i);
  const blocksMatch = description.match(/Block ID\(s\):\s*(.+)/i);
  const branchMatch = description.match((/Sent from branch:\s*(.+)/i));

  let filePath = fileMatch?.[1]?.trim();
  const blocksRaw = blocksMatch?.[1]?.trim();
  const currentBranch = branchMatch?.[1]?.trim();
  const userRequest = description.split("User’s request:")[1]?.trim() || "";


  console.log("Matches:", { filePath, blocksRaw, userRequest, currentBranch });

  if (!filePath || !blocksRaw || !currentBranch) {
    throw new Error("Could not parse issue description");
  }

  const blockIds = blocksRaw
    .split(",")
    .map(id => id.trim())
    .filter(id => id.length > 0);

  console.log("Parsed blockIds:", blockIds);

  if (!filePath.startsWith("docs/")) {
    filePath = `docs/${filePath}`;
  }

  if (filePath.endsWith("/")) {
    filePath = filePath.slice(0, -1);
  }

  if (!filePath.endsWith(".md")) {
    filePath = `${filePath}.md`;
  }

  console.log("Normalized filePath:", filePath);

  const selectedTextMatch = description.match(/Selected Text:\s*([\s\S]+?)\nUser’s request:/i);
  const selectedText = selectedTextMatch?.[1]?.trim() || "";

  return { filePath, blockIds, userRequest, selectedText, currentBranch };
};
