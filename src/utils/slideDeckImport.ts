import type { ProjectorSlide } from '@/services/projectorSync';
import { compressBackgroundImage, compressCanvasToDataUrl } from '@/utils/imageBackground';

const MAX_SLIDE_WIDTH = 1280;
const MAX_PDF_PAGES = 40;

async function renderPdfToSlides(file: File): Promise<ProjectorSlide[]> {
  const [pdfjsLib, workerUrlModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrlModule.default;

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const totalPages = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const deckTitle = file.name.replace(/\.pdf$/i, '') || 'Presentation';
  const deckId = `deck-${Date.now()}`;
  const slides: ProjectorSlide[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(2, MAX_SLIDE_WIDTH / Math.max(1, baseViewport.width));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is unavailable in this browser.');

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const imageUrl = compressCanvasToDataUrl(canvas);

    slides.push({
      songId: deckId,
      songTitle: deckTitle,
      artist: 'PDF Slides',
      sectionId: `${deckId}__${pageNum}`,
      sectionLabel: `Slide ${pageNum}/${totalPages}`,
      lines: [],
      imageUrl,
    });
  }

  return slides;
}

async function renderImagesToSlides(files: File[]): Promise<ProjectorSlide[]> {
  const sorted = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
  );
  const limited = sorted.slice(0, MAX_PDF_PAGES);
  const deckId = `deck-${Date.now()}`;
  const deckTitle =
    limited.length === 1
      ? limited[0]!.name.replace(/\.[^.]+$/, '')
      : `Slide Deck (${limited.length})`;

  const slides: ProjectorSlide[] = [];
  for (let i = 0; i < limited.length; i += 1) {
    const imageUrl = await compressBackgroundImage(limited[i]!);
    slides.push({
      songId: deckId,
      songTitle: deckTitle,
      artist: 'Image Slides',
      sectionId: `${deckId}__${i + 1}`,
      sectionLabel:
        limited.length > 1 ? `Slide ${i + 1}/${limited.length}` : 'Slide 1',
      lines: [],
      imageUrl,
    });
  }

  return slides;
}

/**
 * Converts an uploaded PDF or set of slide images (exported from PowerPoint or Mac Keynote)
 * into ProjectorSlide items ready for local and QR live projection.
 */
export async function importSlideDeckFiles(fileList: FileList | File[]): Promise<ProjectorSlide[]> {
  const files = Array.from(fileList);
  if (!files.length) return [];

  const pdfFile = files.find(
    (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name),
  );
  if (pdfFile) {
    return renderPdfToSlides(pdfFile);
  }

  const imageFiles = files.filter((f) => f.type.startsWith('image/'));
  if (imageFiles.length) {
    return renderImagesToSlides(imageFiles);
  }

  throw new Error('Please upload a PDF or PNG/JPG slide images exported from PowerPoint or Keynote.');
}
