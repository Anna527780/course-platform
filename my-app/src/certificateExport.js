const escapeXml = (value) => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[ch]));

export function certificateSvg(certificate, language) {
  const en = language === "en";
  const name = en ? certificate.recipientNameEn : certificate.recipientNameRu;
  const course = en ? (certificate.courseTitleEn || certificate.courseTitle) : certificate.courseTitle;
  const date = new Date(certificate.issuedAt).toLocaleDateString(en ? "en-GB" : "ru-RU");
  const number = certificate.certificateNumber;
  const title = en ? "CERTIFICATE" : "СЕРТИФИКАТ";
  const subtitle = en ? "of course completion" : "о прохождении курса";
  const intro = en ? "This certificate is proudly presented to" : "Настоящий сертификат подтверждает, что";
  const completed = en ? "has successfully completed the course" : "успешно завершил(а) обучение по курсу";
  const lessons = en ? "Lessons completed" : "Уроков пройдено";
  const tests = en ? "Tests passed" : "Тестов сдано";
  const score = en ? "Average test score" : "Средний результат";
  const issued = en ? "Issue date:" : "Дата выдачи:";
  const idLabel = en ? "Certificate No.:" : "№ сертификата:";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1100" viewBox="0 0 1600 1100">
  <defs><linearGradient id="wash" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f1e8ff"/><stop offset="1" stop-color="#ffffff"/></linearGradient><linearGradient id="ribbon" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#e7d5ff"/><stop offset="1" stop-color="#c8b5f4"/></linearGradient></defs>
  <rect width="1600" height="1100" fill="#fff"/><rect x="18" y="18" width="1564" height="1064" rx="28" fill="url(#wash)" opacity=".45"/><rect x="18" y="18" width="1564" height="1064" rx="28" fill="none" stroke="#9b69d4" stroke-width="3"/>
  <path d="M18 840 Q160 950 18 1082 L18 840 M1582 200 Q1440 80 1582 18 L1582 200" fill="#dfcefa" opacity=".6"/>
  <g fill="#6f3fa3" transform="translate(90 76)"><path d="M0 24 36 4 72 24 36 44Z"/><path d="M14 35v18q22 18 44 0V35L36 48Z"/></g><text x="180" y="115" font-family="Arial,sans-serif" font-size="38" font-weight="700" fill="#211632">Course Platform</text>
  <g transform="translate(800 150)" fill="none" stroke="#8d5bc2" stroke-width="8"><path d="M-145 15 Q-205 -70 -170 -120 M145 15 Q205 -70 170 -120"/><path d="M-165 -45l-45 -10m45 10-10 -42m10 42 25 -40m135 40 45 -10m-45 10 10 -42m-10 42-25 -40"/></g>
  <g transform="translate(800 170)" fill="#7650aa"><path d="M-78 -20 0 -62 78 -20 0 22Z"/><path d="M-50 5v35q50 40 100 0V5L0 34Z"/></g>
  <text x="800" y="330" text-anchor="middle" font-family="Georgia,serif" font-size="88" font-weight="bold" letter-spacing="3" fill="#201432">${title}</text>
  <text x="800" y="390" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" fill="#30243e">${subtitle}</text>
  <path d="M260 430 H1340 L1305 500 H295Z" fill="url(#ribbon)"/><text x="800" y="476" text-anchor="middle" font-family="Arial,sans-serif" font-size="34" font-weight="700" fill="#26183b">${escapeXml(course)}</text>
  <text x="800" y="560" text-anchor="middle" font-family="Arial,sans-serif" font-size="34" fill="#30243e">${intro}</text>
  <text x="800" y="650" text-anchor="middle" font-family="Georgia,serif" font-size="64" font-weight="bold" fill="#211632">${escapeXml(name)}</text><path d="M360 680 H1240" stroke="#a77bd4" stroke-width="2"/>
  <text x="800" y="740" text-anchor="middle" font-family="Arial,sans-serif" font-size="31" fill="#30243e">${completed}</text>
  <g font-family="Arial,sans-serif" fill="#30243e" text-anchor="middle"><text x="350" y="850" font-size="27">${lessons}</text><text x="350" y="900" font-size="39" font-weight="bold">${certificate.lessonCount}</text><text x="800" y="850" font-size="27">${tests}</text><text x="800" y="900" font-size="39" font-weight="bold">${certificate.passedTestCount}</text><text x="1250" y="850" font-size="27">${score}</text><text x="1250" y="900" font-size="39" font-weight="bold">${certificate.finalScore}%</text></g>
  <path d="M570 825V920 M1030 825V920" stroke="#c6a8e8" stroke-width="2"/>
  <path d="M210 970 H620 M980 970 H1390" stroke="#9b69d4" stroke-width="2"/>
  <text x="210" y="1020" font-family="Arial,sans-serif" font-size="25" fill="#30243e">${issued} ${date}</text><text x="1390" y="1020" text-anchor="end" font-family="Arial,sans-serif" font-size="25" fill="#30243e">${idLabel} ${escapeXml(number)}</text>
  <circle cx="800" cy="970" r="58" fill="#fff" stroke="#8d5bc2" stroke-width="4"/><text x="800" y="963" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#6f3fa3">COURSE</text><text x="800" y="986" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#6f3fa3">PLATFORM</text>
</svg>`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = filename; link.click();
  URL.revokeObjectURL(url);
}

async function renderCanvas(certificate, language) {
  const svg = certificateSvg(certificate, language);
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = url; });
    const canvas = document.createElement("canvas");
    canvas.width = 2400; canvas.height = 1650;
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}

function makePdf(jpegBytes, width, height) {
  const enc = new TextEncoder();
  const chunks = []; let length = 0; const offsets = [0];
  const push = part => { const bytes = typeof part === "string" ? enc.encode(part) : part; chunks.push(bytes); length += bytes.length; };
  const object = (id, body) => { offsets[id] = length; push(`${id} 0 obj\n`); push(body); push("\nendobj\n"); };
  push("%PDF-1.4\n%âãÏÓ\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 579] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>");
  offsets[4] = length; push("4 0 obj\n"); push(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`); push(jpegBytes); push("\nendstream\nendobj\n");
  const stream = "q 842 0 0 579 0 0 cm /Im0 Do Q";
  object(5, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  const xref = length; push("xref\n0 6\n0000000000 65535 f \n");
  for (let i=1;i<=5;i++) push(String(offsets[i]).padStart(10,"0")+" 00000 n \n");
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: "application/pdf" });
}

export async function downloadCertificate(certificate, language, format) {
  const canvas = await renderCanvas(certificate, language);
  const base = `CoursePlatform-${certificate.certificateNumber}-${language}`;
  if (format === "png") {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    downloadBlob(blob, base + ".png");
  } else {
    const dataUrl = canvas.toDataURL("image/jpeg", .94);
    const binary = atob(dataUrl.split(",")[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i=0;i<binary.length;i++) bytes[i] = binary.charCodeAt(i);
    downloadBlob(makePdf(bytes, canvas.width, canvas.height), base + ".pdf");
  }
}
