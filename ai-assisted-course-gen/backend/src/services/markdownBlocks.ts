//src/services/markdownBlocks.ts
const extractBlock = async (markdown: string, blockIds: string[]) => {
  const blocks: Record<string, string> = {}
  for (const blockId of blockIds) {
    console.log(`Extracting block ${blockId}`);
    const openTag = `<!-- block-id: ${blockId}-open -->`;
    const closeTag = `<!-- block-id: ${blockId}-close -->`;

    const start = markdown.indexOf(openTag);
    const end = markdown.indexOf(closeTag);
    console.log("Block positions:", { start, end });

    if (start === -1 || end === -1) {
      throw new Error(`Block ${blockId} not found`);
    }

    const blockContent = markdown
    .substring(start + openTag.length, end)
    .trim();

    blocks[blockId] = blockContent;
  }

  return blocks;
}

const replaceBlock = async (
  markdown: string,
  updates: Record<string, string>
) => {
  let updatedMarkdown = markdown;

  for (const blockId in updates) {
    console.log(`Replacing block ${blockId}`);
    const openTag = `<!-- block-id: ${blockId}-open -->`;
    const closeTag = `<!-- block-id: ${blockId}-close -->`;

    const start = updatedMarkdown.indexOf(openTag);
    const end = updatedMarkdown.indexOf(closeTag);
    console.log("Block positions:", { start, end });
    if (start === -1 || end === -1) {
        throw new Error(`Block ${blockId} not found`);
    }

    updatedMarkdown = updatedMarkdown.substring(0, start + openTag.length) + 
      "\n" + updates[blockId] + "\n" + updatedMarkdown.substring(end)
  }
  
  return updatedMarkdown;
}

export { extractBlock, replaceBlock }