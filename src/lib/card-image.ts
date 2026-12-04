export const maxCardBytes = 3 * 1024 * 1024;

export function isCardImage(value: unknown): boolean {
  if (typeof value !== "string" || value.length > 4 * Math.ceil(maxCardBytes / 3) + 32) return false;
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length % 4 !== 0) return false;
  const prefix = atob(match[2].slice(0, 16));
  switch (match[1]) {
    case "jpeg": return prefix.startsWith("\xff\xd8\xff");
    case "png": return prefix.startsWith("\x89PNG\r\n\x1a\n");
    case "webp": return prefix.startsWith("RIFF") && prefix.slice(8, 12) === "WEBP";
    default: return false;
  }
}

export function sampleCardPhoto(name: string, number: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 180;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image generation unavailable.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 640, 180);
  context.fillStyle = "#162456";
  context.font = "20px sans-serif";
  context.fillText("Ale Dental · Sample treatment card", 24, 42);
  context.fillText(name, 24, 86);
  context.fillText(number, 24, 125);
  return canvas.toDataURL("image/jpeg");
}
