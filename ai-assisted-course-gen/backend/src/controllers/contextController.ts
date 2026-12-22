import fs from "fs";
import { PDFParse } from "pdf-parse";

export async function loadPdf(filePath: string): Promise<string> {
  const buffer = fs.readFileSync(filePath);

  const parser = new PDFParse({ data: buffer });

  const result = await parser.getText();

  return result.text;
}

export function chunkText(text: string, maxChars = 3000): string[] {
  const paragraphs = text.split("\n\n"); // jaetaan kappaleisiin

  const chunks: string[] = [];
  let currentChunk = "";

  for (const p of paragraphs) {
    // jos lisäys mahtuu mukaan → lisää
    if ((currentChunk + p).length < maxChars) {
      currentChunk += p + "\n\n";
    } else {
      // muuten aloita uusi chunk
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      currentChunk = p + "\n\n";
    }
  }

  // viimeinen chunk
  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks;
}