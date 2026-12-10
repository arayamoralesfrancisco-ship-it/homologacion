import "server-only";
import { AlignmentType, Document, Packer, Paragraph, TextRun } from "docx";
import { MISSING } from "./templates";

// Títulos de sección: líneas en mayúsculas (con número opcional), como en las plantillas.
const HEADING = /^(\d+\.\s)?[A-Z\xC0-\xDE\s:,.()]{5,}$/;

/** Borrador en Word para que el profesional lo complete y firme fuera de la app. Lo pendiente queda resaltado en amarillo. */
export async function draftDocx(title: string, content: string) {
  const paragraph = (line: string) => {
    const bold = HEADING.test(line.trim());
    const runs = line.split(/(\[COMPLETAR[^\]]*\])/).filter(Boolean).map((part) =>
      part.startsWith(MISSING)
        ? new TextRun({ text: part, bold: true, highlight: "yellow" })
        : new TextRun({ text: part, bold }),
    );
    return new Paragraph({ children: runs, spacing: { after: bold ? 120 : 80, before: bold ? 200 : 0 } });
  };
  const [first, ...rest] = content.split("\n");
  const doc = new Document({
    styles: { default: { document: { run: { font: "Arial", size: 22 } } } },
    sections: [
      {
        children: [
          // El borrador ya empieza con el título: se muestra centrado y grande, sin repetirlo.
          new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 300 }, children: [new TextRun({ text: first.trim() || title.toUpperCase(), bold: true, size: 28 })] }),
          ...rest.map(paragraph),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
