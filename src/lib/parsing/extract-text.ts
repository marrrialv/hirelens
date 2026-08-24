import "server-only";

/**
 * Document text extraction for uploaded CVs.
 *
 * Each format has its own adapter so a failure in one never takes down the
 * others, and so the upload route can give a specific, actionable error.
 */

export interface ExtractionResult {
  text: string;
  format: "pdf" | "docx" | "text";
  warnings: string[];
}

export class ExtractionError extends Error {
  constructor(
    message: string,
    readonly hint: string,
  ) {
    super(message);
    this.name = "ExtractionError";
  }
}

export const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"] as const;
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

function tidy(raw: string) {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/ /g, " ")
    // Collapse runs of blank lines but keep paragraph structure.
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .trim();
}

async function extractPdf(buffer: Buffer): Promise<string> {
  // The package root runs a debug harness when `module.parent` is falsy, which
  // breaks under bundlers — import the library entry point directly instead.
  const mod = await import("pdf-parse/lib/pdf-parse.js");
  const pdfParse = (mod as unknown as { default?: typeof import("pdf-parse") }).default ?? (mod as never);
  const parsed = await (pdfParse as (b: Buffer) => Promise<{ text: string }>)(buffer);
  return parsed.text ?? "";
}

async function extractDocx(buffer: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ buffer });
  return result.value ?? "";
}

export async function extractText(
  buffer: Buffer,
  fileName: string,
): Promise<ExtractionResult> {
  const lower = fileName.toLowerCase();
  const warnings: string[] = [];

  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new ExtractionError(
      "That file is larger than 8 MB.",
      "Export your CV as a text-based PDF — image-heavy exports are usually much larger than they need to be.",
    );
  }

  let text = "";
  let format: ExtractionResult["format"] = "text";

  try {
    if (lower.endsWith(".pdf")) {
      format = "pdf";
      text = await extractPdf(buffer);
    } else if (lower.endsWith(".docx")) {
      format = "docx";
      text = await extractDocx(buffer);
    } else if (lower.endsWith(".txt") || lower.endsWith(".md")) {
      format = "text";
      text = buffer.toString("utf8");
    } else {
      throw new ExtractionError(
        "That file type isn't supported.",
        "Upload a PDF, DOCX, TXT or Markdown file.",
      );
    }
  } catch (error) {
    if (error instanceof ExtractionError) throw error;
    throw new ExtractionError(
      "We couldn't read that file.",
      "It may be password-protected or corrupted. Try re-exporting it, or paste your CV as text instead.",
    );
  }

  const cleaned = tidy(text);

  if (cleaned.length < 200) {
    throw new ExtractionError(
      "We couldn't find enough readable text in that file.",
      format === "pdf"
        ? "This looks like a scanned or image-based PDF. Export a text-based PDF from your editor, or paste your CV as text."
        : "Check the file contains your CV, or paste your CV as text instead.",
    );
  }

  if (format === "pdf" && cleaned.split("\n").length < 8) {
    warnings.push(
      "The PDF produced very few line breaks, which can happen with multi-column layouts. Section detection may be less accurate.",
    );
  }

  return { text: cleaned, format, warnings };
}
