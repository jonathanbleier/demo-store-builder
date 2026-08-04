import { NextRequest, NextResponse } from "next/server";

// gpt-image-1 only returns these three fixed sizes — the caller is responsible for
// resizing/cropping the result down to whatever exact pixel dimensions it actually needs.
const SUPPORTED_SIZES = ["1024x1024", "1536x1024", "1024x1536"] as const;

function pickSize(width: number, height: number): (typeof SUPPORTED_SIZES)[number] {
  const aspect = width / height;
  if (aspect > 1.2) return "1536x1024";
  if (aspect < 0.83) return "1024x1536";
  return "1024x1024";
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not configured on the server. Add it to .env.local and restart the dev server." },
      { status: 500 }
    );
  }

  const formData = await request.formData();
  const image = formData.get("image");
  const mask = formData.get("mask");
  const width = Number(formData.get("width"));
  const height = Number(formData.get("height"));
  const label = String(formData.get("label") ?? "asset");
  const extraPrompt = String(formData.get("extraPrompt") ?? "").trim();

  if (!(image instanceof Blob) || !width || !height) {
    return NextResponse.json({ error: "Missing image, width, or height." }, { status: 400 });
  }

  const hasMask = mask instanceof Blob;
  const size = pickSize(width, height);
  const basePrompt = hasMask
    ? `Remove whatever is in the transparent (masked) areas of this ${label} and seamlessly fill them in by ` +
      `extending the surrounding background — texture, color, and lighting. Do not add any new objects, icons, ` +
      `or text into the filled area. Leave every unmasked pixel exactly as it is.`
    : `Recreate this ${label} as a clean, isolated game-store asset. Preserve the exact colors, ` +
      `shapes, and details from the reference image faithfully — do not redesign or restyle it. ` +
      `Transparent background, no drop shadow, no surrounding scene.`;
  // User-supplied guidance is appended, not substituted — it steers the faithful recreation
  // above (recolor an element, drop a detail, etc.) without giving up the fidelity constraints.
  const prompt = extraPrompt ? `${basePrompt} Additional instructions: ${extraPrompt}` : basePrompt;

  const openaiForm = new FormData();
  openaiForm.append("model", "gpt-image-1");
  openaiForm.append("image", image, "reference.png");
  if (hasMask) openaiForm.append("mask", mask, "mask.png");
  openaiForm.append("prompt", prompt);
  openaiForm.append("size", size);
  // Masked edits should stay opaque (we're patching a background, not cutting out a
  // subject) — only force a transparent result for the whole-frame recreation path.
  if (!hasMask) openaiForm.append("background", "transparent");
  openaiForm.append("n", "1");

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: openaiForm,
    });
  } catch {
    return NextResponse.json({ error: "Could not reach OpenAI's API. Check your network connection." }, { status: 502 });
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = data?.error?.message ?? `OpenAI request failed with status ${response.status}.`;
    return NextResponse.json({ error: message }, { status: response.status });
  }

  const imageBase64 = data?.data?.[0]?.b64_json;
  if (!imageBase64) {
    return NextResponse.json({ error: "OpenAI returned no image data." }, { status: 502 });
  }

  return NextResponse.json({ imageBase64 });
}
