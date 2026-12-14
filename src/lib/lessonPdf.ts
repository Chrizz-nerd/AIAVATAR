type Lesson = { title: string; teacher: string; notes: string[]; paragraphs: string[]; code: string };

export function lessonPdf(lesson: Lesson) {
  // The PDF uses standard fonts for selectable text. Render lines with unsupported
  // glyphs separately so equations and non-Latin text retain their appearance.
  const objects: string[] = ["", ""];
  const add = (body: string) => objects.push(body);
  const fonts = ["Helvetica", "Helvetica-Bold", "Courier"].map(name =>
    add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`));
  const pages: number[] = [];
  let images: string[] = [];
  let ops = "";
  let y = 0;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const ink = "0.08 0.16 0.21", green = "0.02 0.39 0.33";
  const font = (size: number, face: number) =>
    `${face === 1 ? "bold " : ""}${size}px ${face === 2 ? "Courier New" : "Arial"}`;
  function line(text: string, x: number, size: number, face = 0, color = ink) {
    if (/^[\x20-\x7e]*$/.test(text)) {
      const safe = text.replace(/[\\()]/g, "\\$&");
      ops += `BT /${"F" + face} ${size} Tf ${color} rg ${x} ${y} Td (${safe}) Tj ET\n`;
      return;
    }
    ctx.font = font(size, face);
    const width = Math.ceil(ctx.measureText(text).width + 2);
    canvas.width = width * 3;
    canvas.height = Math.ceil(size * 1.5) * 3;
    ctx.scale(3, 3);
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = font(size, face);
    ctx.fillStyle = "#142935";
    ctx.fillText(text, 0, size + 1);
    const jpeg = atob(canvas.toDataURL("image/jpeg", 0.97).split(",")[1]);
    const id = add(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n${jpeg}\nendstream`);
    images.push(`/I${id} ${id} 0 R`);
    ops += `q ${width} 0 0 ${canvas.height / 3} ${x} ${y + size + 1 - canvas.height / 3} cm /I${id} Do Q\n`;
  }
  function finish() {
    y = 31;
    line("AI AVATAR TEACHER   /   LECTURE NOTES", 44, 8, 1, green);
    line("PAGE  " + (pages.length + 1), 500, 8, 1);
    const stream = add(`<< /Length ${ops.length} >>\nstream\n${ops}endstream`);
    const resources = fonts.map((id, i) => `/F${i} ${id} 0 R`).join(" ");
    pages.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << ${resources} >> /XObject << ${images.join(" ")} >> >> /Contents ${stream} 0 R >>`));
    images = [];
    ops = "";
  }
  function page() {
    if (ops) finish();
    y = 800;
    line("CLASS NOTES     /     " + new Date().toISOString().slice(0, 10), 44, 9, 1, green);
    ops += "0.04 0.55 0.44 rg 44 786 507 2 re f\n";
    y = 758;
  }
  function paragraph(value: string, face = 0, size = 11, indent = 0) {
    const code = face === 2;
    const leading = Math.ceil(size * 1.52);
    for (const raw of value.replace(/\r/g, "").replace(/\t/g, "    ").split("\n")) {
      const chars = Array.from(raw);
      let start = 0;
      do {
        ctx.font = font(size, face);
        let end = start;
        const limit = 492 - indent;
        while (end < chars.length && ctx.measureText(chars.slice(start, end + 1).join("")).width <= limit) end++;
        if (end === start) end++;
        if (end < chars.length && !code) {
          const space = chars.lastIndexOf(" ", end);
          if (space > start) end = space + 1;
        }
        if (y < 60) page();
        if (code) ops += `0.93 0.97 0.96 rg 44 ${y - 4} 507 ${leading} re f\n`;
        line(chars.slice(start, end).join(""), 44 + indent, size, face);
        start = end;
        y -= leading;
      } while (start < chars.length);
    }
  }
  function heading(label: string) {
    y -= 10;
    if (y < 118) page();
    line(label, 44, 14, 1, green);
    y -= 24;
  }
  page();
  paragraph(lesson.title, 1, 20);
  paragraph(lesson.teacher, 0, 10);
  if (lesson.notes.length) heading("01    Key concepts");
  lesson.notes.forEach((note, i) => {
    if (y < 84) page();
    line(String(i + 1).padStart(2, "0"), 44, 10, 1, green);
    paragraph(note, 0, 11, 27);
    y -= 6;
  });
  if (lesson.paragraphs.length) {
    heading("02    Interactive Lecture Transcript");
    lesson.paragraphs.forEach((text, i) => {
      if (y < 107) page();
      line("Block " + (i + 1) + " of " + lesson.paragraphs.length, 44, 10, 1, green);
      y -= 17;
      paragraph(text);
      y -= 10;
    });
  }
  if (lesson.code.trim() && !lesson.code.startsWith("Ready! Type a topic")) {
    heading("03    Board examples, code and formulas");
    paragraph(lesson.code, 2, 10, 9);
  }
  finish();
  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map(id => id + " 0 R").join(" ")}] >>`;
  let pdf = "%PDF-1.4\n%\xff\xff\xff\xff\n";
  let table = "0000000000 65535 f \n";
  objects.forEach((body, i) => {
    table += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n${table}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([Uint8Array.from(pdf, c => c.charCodeAt(0))], {type: "application/pdf"});
}
