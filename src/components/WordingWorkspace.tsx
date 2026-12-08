import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Copy,
  Download,
  FileDown,
  ImageDown,
  Italic,
  Languages,
  List,
  ListOrdered,
  Plus,
  Quote,
  Sparkles,
  Trash2,
  Underline,
  Wand2,
} from 'lucide-react';
import { toCanvas, toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { AnimatePresence, motion } from 'motion/react';
import type { RichNote, SymbolEntry } from '../types/store';

interface WordingWorkspaceProps {
  sessionToken: string;
}

type WorkspaceTool =
  | 'translator'
  | 'paraphraser'
  | 'explorer'
  | 'notes'
  | 'symbols'
  | 'counter';

const PRICELIST_TIERS = [
  { name: 'Short', min: 200, max: 400, price: 'Rp 5.000' },
  { name: 'Short to medium', min: 400, max: 500, price: 'Rp 10.000' },
  { name: 'Medium', min: 600, max: 800, price: 'Rp 15.000' },
  { name: 'Medium to long', min: 900, max: 1200, price: 'Rp 20.000' },
  { name: 'Long', min: 1200, max: 1500, price: 'Rp 25.000' },
];

function sanitizeUserErrorMessage(rawMessage: unknown, fallback: string): string {
  const text = typeof rawMessage === 'string' ? rawMessage.trim() : '';
  if (!text) return fallback;
  if (
    text.startsWith('{') ||
    text.startsWith('[') ||
    text.includes('"error"') ||
    text.includes('503') ||
    text.includes('UNAVAILABLE') ||
    text.toLowerCase().includes('high demand') ||
    text.includes('429')
  ) {
    return 'Server AI sedang padat, silakan klik ulang dalam beberapa detik.';
  }
  return text;
}

function countGraphemes(text: string): number {
  if (!text) return 0;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
    let count = 0;
    for (const _seg of segmenter.segment(text)) {
      count += 1;
    }
    return count;
  }
  return Array.from(text).length;
}

function countWordsAccurate(text: string): number {
  if (!text.trim()) return 0;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'word' });
    let count = 0;
    for (const seg of segmenter.segment(text)) {
      if (seg.isWordLike) count += 1;
    }
    return count;
  }
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export const WordingWorkspace: React.FC<WordingWorkspaceProps> = ({ sessionToken }) => {
  const [activeTool, setActiveTool] = useState<WorkspaceTool>('translator');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [counterText, setCounterText] = useState('');

  // 1. Translator state
  const [trSourceText, setTrSourceText] = useState('');
  const [trSourceLang, setTrSourceLang] = useState('Auto-detect');
  const [trTargetLang, setTrTargetLang] = useState('English');
  const [trRegister, setTrRegister] = useState('Literary & faithful');
  const [trLoading, setTrLoading] = useState(false);
  const [trError, setTrError] = useState('');
  const [trResult, setTrResult] = useState<{
    primaryTranslation: string;
    literaryVariant: string;
    alternativePhrasings?: string[];
    detectedSourceLanguage: string;
    grammarAndDictionNotes: string;
  } | null>(null);

  // 2. Paraphraser state
  const [paraText, setParaText] = useState('');
  const [paraMode, setParaMode] = useState('Stoic / Philosophical');
  const [paraPov, setParaPov] = useState('Keep original POV');
  const [paraWritingStyle, setParaWritingStyle] = useState('Preserve natural');
  const [paraLang, setParaLang] = useState('Same as source');
  const [paraLoading, setParaLoading] = useState(false);
  const [paraError, setParaError] = useState('');
  const [paraResult, setParaResult] = useState<{
    paraphrasedText: string;
    alternateDraft: string;
    thesaurusSuggestions: Array<{ original: string; replacement: string; nuance: string }>;
  } | null>(null);

  // 3. Concept / Aesthetic / Typography Explorer state
  const [expTheme, setExpTheme] = useState('');
  const [expAccountType, setExpAccountType] = useState('RP / Literary Character');
  const [expLang, setExpLang] = useState('English & Indonesian');
  const [expLoading, setExpLoading] = useState(false);
  const [expError, setExpError] = useState('');
  const [expResult, setExpResult] = useState<{
    conceptTitle: string;
    aestheticDirection: string;
    colorPalette: Array<{ name: string; hex: string }>;
    typographyDirection: string;
    historicalAndStoicAngles: string[];
    curatedDictionBank: Array<{ word: string; meaning: string }>;
    sources?: Array<{ title: string; uri: string }>;
  } | null>(null);

  // 4. Rich-Text Notes state
  const [notes, setNotes] = useState<RichNote[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteSaveState, setNoteSaveState] = useState<'Saved' | 'Saving...' | 'Error'>('Saved');
  const [noteExporting, setNoteExporting] = useState<'image' | 'pdf' | null>(null);
  const [noteExportFeedback, setNoteExportFeedback] = useState('');
  const editorRef = useRef<HTMLDivElement | null>(null);
  const noteExportRef = useRef<HTMLDivElement | null>(null);
  const exportTitleRef = useRef<HTMLHeadingElement | null>(null);
  const exportMetaRef = useRef<HTMLSpanElement | null>(null);
  const exportBodyRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  // 5. Symbol & Code Notes state
  const [symbols, setSymbols] = useState<SymbolEntry[]>([]);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [symbolCategoryFilter, setSymbolCategoryFilter] = useState('All');
  const [showImportModal, setShowImportModal] = useState(false);
  const [importUrl, setImportUrl] = useState('https://telegra.ph/symbol-08-10-7');
  const [bulkPasteText, setBulkPasteText] = useState('');
  const [bulkCategory, setBulkCategory] = useState('Curated Symbols');
  const [importLoading, setImportLoading] = useState(false);
  const [importStatus, setImportStatus] = useState('');

  const authHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sessionToken}`,
    }),
    [sessionToken]
  );

  useEffect(() => {
    fetch('/api/admin/notes', { headers: authHeaders })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.notes)) {
          setNotes(d.notes);
          if (d.notes[0]) {
            setActiveNoteId(d.notes[0].id);
            setNoteTitle(d.notes[0].title);
            if (editorRef.current) {
              editorRef.current.innerHTML = d.notes[0].contentHtml;
            }
          }
        }
      })
      .catch(() => {});

    fetch('/api/admin/symbols', { headers: authHeaders })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.symbols)) setSymbols(d.symbols);
      })
      .catch(() => {});
  }, [authHeaders]);

  const activeNote = notes.find((n) => n.id === activeNoteId) || null;

  useEffect(() => {
    if (editorRef.current && activeNote) {
      if (editorRef.current.innerHTML !== activeNote.contentHtml) {
        editorRef.current.innerHTML = activeNote.contentHtml;
      }
      setNoteTitle(activeNote.title);
    }
  }, [activeNoteId]);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const sendToCounter = (text: string) => {
    setCounterText(text);
    setActiveTool('counter');
  };

  const sendToParaphraser = (text: string) => {
    setParaText(text);
    setActiveTool('paraphraser');
  };

  const sendToTranslator = (text: string) => {
    setTrSourceText(text);
    setActiveTool('translator');
  };

  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trSourceText.trim()) return;
    setTrLoading(true);
    setTrError('');
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          text: trSourceText,
          sourceLang: trSourceLang,
          targetLang: trTargetLang,
          register: trRegister,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          sanitizeUserErrorMessage(
            data.error,
            'Server AI sedang padat, silakan klik ulang dalam beberapa detik.'
          )
        );
      }
      setTrResult(data);
    } catch (err) {
      setTrError(
        sanitizeUserErrorMessage(
          (err as Error).message,
          'Server AI sedang padat, silakan klik ulang dalam beberapa detik.'
        )
      );
    } finally {
      setTrLoading(false);
    }
  };

  const handleParaphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paraText.trim()) return;
    setParaLoading(true);
    setParaError('');
    try {
      const res = await fetch('/api/ai/paraphrase', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          text: paraText,
          mode: paraMode,
          pov: paraPov,
          writingStyle: paraWritingStyle,
          language: paraLang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          sanitizeUserErrorMessage(
            data.error,
            'Server AI sedang padat, silakan klik ulang dalam beberapa detik.'
          )
        );
      }
      setParaResult(data);
    } catch (err) {
      setParaError(
        sanitizeUserErrorMessage(
          (err as Error).message,
          'Server AI sedang padat, silakan klik ulang dalam beberapa detik.'
        )
      );
    } finally {
      setParaLoading(false);
    }
  };

  const handleExplore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTheme.trim()) return;
    setExpLoading(true);
    setExpError('');
    try {
      const res = await fetch('/api/ai/explore', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          themeInput: expTheme,
          accountType: expAccountType,
          language: expLang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          sanitizeUserErrorMessage(
            data.error,
            'Server AI sedang padat, silakan klik ulang dalam beberapa detik.'
          )
        );
      }
      setExpResult(data);
    } catch (err) {
      setExpError(
        sanitizeUserErrorMessage(
          (err as Error).message,
          'Server AI sedang padat, silakan klik ulang dalam beberapa detik.'
        )
      );
    } finally {
      setExpLoading(false);
    }
  };

  const scheduleNoteSave = (nextTitle: string, nextHtml: string) => {
    if (!activeNoteId) return;
    setNoteSaveState('Saving...');
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNoteId
          ? { ...n, title: nextTitle, contentHtml: nextHtml, updatedAt: new Date().toISOString() }
          : n
      )
    );
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/notes/${activeNoteId}`, {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({ title: nextTitle, contentHtml: nextHtml }),
        });
        if (!res.ok) throw new Error();
        setNoteSaveState('Saved');
      } catch {
        setNoteSaveState('Error');
      }
    }, 650);
  };

  const handleCreateNote = async () => {
    const newNote: RichNote = {
      id: `note-${Date.now()}`,
      title: 'Untitled draft',
      contentHtml: '<p></p>',
      updatedAt: new Date().toISOString(),
    };
    const res = await fetch('/api/admin/notes', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(newNote),
    });
    const data = await res.json();
    if (res.ok && data.note) {
      setNotes((prev) => [data.note, ...prev]);
      setActiveNoteId(data.note.id);
      setNoteTitle(data.note.title);
      if (editorRef.current) editorRef.current.innerHTML = data.note.contentHtml;
    }
  };

  const handleDeleteNote = async (id: string) => {
    await fetch(`/api/admin/notes/${id}`, { method: 'DELETE', headers: authHeaders });
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (activeNoteId === id) {
        setActiveNoteId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const execEditorCmd = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (editorRef.current) {
      scheduleNoteSave(noteTitle, editorRef.current.innerHTML);
    }
  };

  const handleExportNote = async (format: 'image' | 'pdf') => {
    if (!noteExportRef.current || !exportTitleRef.current || !exportBodyRef.current) return;
    setNoteExporting(format);
    setNoteExportFeedback('');

    try {
      const cleanTitle = noteTitle.trim() || 'Untitled draft';
      const liveHtml = editorRef.current?.innerHTML || activeNote?.contentHtml || '<p></p>';
      const livePlain = (editorRef.current?.innerText || '').trim();
      const charCount = livePlain.length;
      const wordCount = livePlain ? livePlain.split(/\s+/).length : 0;

      exportTitleRef.current.textContent = cleanTitle;
      exportBodyRef.current.innerHTML = liveHtml;
      if (exportMetaRef.current) {
        exportMetaRef.current.textContent = `${wordCount} words · ${charCount} chars`;
      }

      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      const slug =
        cleanTitle
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/gi, '-')
          .replace(/^-+|-+$/g, '') || 'ilenior-note';

      const captureOptions = {
        pixelRatio: 2,
        backgroundColor: '#FFFFFF',
        cacheBust: true,
      };

      if (format === 'image') {
        let dataUrl: string;
        try {
          dataUrl = await toPng(noteExportRef.current, captureOptions);
        } catch {
          dataUrl = await toPng(noteExportRef.current, { ...captureOptions, skipFonts: true });
        }
        const link = document.createElement('a');
        link.download = `${slug}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setNoteExportFeedback('Saved PNG');
      } else {
        let canvas: HTMLCanvasElement;
        try {
          canvas = await toCanvas(noteExportRef.current, captureOptions);
        } catch {
          canvas = await toCanvas(noteExportRef.current, { ...captureOptions, skipFonts: true });
        }

        const pdf = new jsPDF({
          orientation: 'portrait',
          unit: 'pt',
          format: 'a4',
        });

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const margin = 28;
        const contentWidth = pageWidth - margin * 2;
        const contentHeight = pageHeight - margin * 2;
        const scale = contentWidth / canvas.width;
        const sliceHeightPx = Math.max(1, Math.floor(contentHeight / scale));

        let yOffsetPx = 0;
        let pageIndex = 0;
        while (yOffsetPx < canvas.height) {
          const currentSlicePx = Math.min(sliceHeightPx, canvas.height - yOffsetPx);
          const pageCanvas = document.createElement('canvas');
          pageCanvas.width = canvas.width;
          pageCanvas.height = currentSlicePx;
          const ctx = pageCanvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
            ctx.drawImage(
              canvas,
              0,
              yOffsetPx,
              canvas.width,
              currentSlicePx,
              0,
              0,
              canvas.width,
              currentSlicePx
            );
          }
          const imgData = pageCanvas.toDataURL('image/png');
          if (pageIndex > 0) pdf.addPage();
          pdf.addImage(imgData, 'PNG', margin, margin, contentWidth, currentSlicePx * scale);
          yOffsetPx += currentSlicePx;
          pageIndex += 1;
        }

        pdf.save(`${slug}.pdf`);
        setNoteExportFeedback('Saved PDF');
      }

      window.setTimeout(() => setNoteExportFeedback(''), 2500);
    } catch {
      setNoteExportFeedback('Export failed');
    } finally {
      setNoteExporting(null);
    }
  };

  const handleImportUrl = async () => {
    setImportLoading(true);
    setImportStatus('');
    try {
      const res = await fetch('/api/admin/symbols/import-url', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ url: importUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed.');
      setSymbols(data.symbols);
      setImportStatus(`Imported ${data.addedCount} symbol entries and synced.`);
    } catch (err) {
      setImportStatus((err as Error).message);
    } finally {
      setImportLoading(false);
    }
  };

  const handleBulkPaste = async () => {
    if (bulkPasteText.replace(/\r?\n/g, '').length === 0 || /^[ \t\r\n]+$/.test(bulkPasteText)) {
      return;
    }
    setImportLoading(true);
    setImportStatus('');
    try {
      const res = await fetch('/api/admin/symbols/bulk', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ rawText: bulkPasteText, category: bulkCategory }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed.');
      setSymbols(data.symbols);
      setBulkPasteText('');
      setImportStatus(`Added ${data.addedCount} entries to Symbol & Code Notes.`);
    } catch (err) {
      setImportStatus((err as Error).message);
    } finally {
      setImportLoading(false);
    }
  };

  const handleDeleteSymbol = async (id: string) => {
    await fetch(`/api/admin/symbols/${id}`, { method: 'DELETE', headers: authHeaders });
    setSymbols((prev) => prev.filter((s) => s.id !== id));
  };

  const counterStats = useMemo(() => {
    const charsWithSpaces = countGraphemes(counterText);
    const charsWithoutSpaces = countGraphemes(counterText.replace(/\s+/g, ''));
    const words = countWordsAccurate(counterText);
    let sentences = 0;
    if (counterText.trim()) {
      if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
        const seg = new Intl.Segmenter('en', { granularity: 'sentence' });
        for (const s of seg.segment(counterText)) {
          if (s.segment.trim()) sentences += 1;
        }
      } else {
        sentences = counterText.split(/[.!?。！？]+/).filter((s) => s.trim().length > 0).length;
      }
    }
    const lines = counterText ? counterText.split(/\r?\n/).length : 0;
    const matchedTiers = PRICELIST_TIERS.filter(
      (t) => charsWithSpaces >= t.min && charsWithSpaces <= t.max
    );
    const primaryTier = matchedTiers[0] ?? null;

    let tierSummary = 'Paste wording to match Pricelist tier';
    if (charsWithSpaces > 0) {
      if (matchedTiers.length > 0) {
        tierSummary = matchedTiers
          .map((t) => `${t.name} (${t.price})`)
          .join(' / ');
      } else if (charsWithSpaces < 200) {
        tierSummary = `Below Short minimum (${200 - charsWithSpaces} chars to Short)`;
      } else if (charsWithSpaces > 1500) {
        tierSummary = `Exceeds Long tier (+${charsWithSpaces - 1500} chars)`;
      } else {
        const nextTier = PRICELIST_TIERS.find((t) => t.min > charsWithSpaces);
        tierSummary = nextTier
          ? `Between tiers · ${nextTier.min - charsWithSpaces} chars to ${nextTier.name}`
          : 'Between Pricelist tiers';
      }
    }

    return {
      charsWithSpaces,
      charsWithoutSpaces,
      words,
      sentences,
      lines,
      matchedTier: primaryTier,
      matchedTiers,
      tierSummary,
    };
  }, [counterText]);

  const symbolCategories = useMemo(() => {
    const cats = new Set(symbols.map((s) => s.category));
    return ['All', ...Array.from(cats)];
  }, [symbols]);

  const filteredSymbols = useMemo(() => {
    const aliasGroups: Array<{ terms: string[]; glyphs: string[] }> = [
      { terms: ['star', 'bintang', 'sparkle', 'glitter', 'asterisk'], glyphs: ['★', '☆', '✦', '✧', '✩', '✪', '✫', '✬', '✭', '✮', '✯', '✰', '✶', '✷', '✸', '✹', '✵', '✴', '✳', '✱', '✲', '⁎', '⁑', '₊', '˚', '⊹'] },
      { terms: ['heart', 'hati', 'love', 'cinta'], glyphs: ['♡', '♥', '❤', '❥', '❣', 'ღ', 'ᰔ', 'დ', 'ლ', '♡'] },
      { terms: ['arrow', 'panah', 'next', 'back'], glyphs: ['→', '←', '↑', '↓', '↗', '↘', '↙', '↖', '↪', '↩', '➜', '➤', '➥', '↦', '↳', '↳', '↳', '»', '«', '›', '‹'] },
      { terms: ['diamond', 'berlian', 'wajik', 'bullet', 'poin'], glyphs: ['◇', '◆', '◈', '❖', '◊', '•', '◦', '▪', '▫', '‣', '⁃', '▼', '▽', '▲', '△', '▸', '▹'] },
      { terms: ['line', 'garis', 'divider', 'pemisah', 'border', 'bingkai'], glyphs: ['─', '━', '│', '┃', '┄', '┈', '═', '─', '—', '–', '·', '•', '✧', '︶', '︵', '╭', '╮', '╰', '╯', '┌', '┐', '└', '┘'] },
      { terms: ['bracket', 'kurung', 'frame', 'kotak'], glyphs: ['「', '」', '『', '』', '【', '】', '〔', '〕', '〈', '〉', '《', '》', '〖', '〗', '〘', '〙', '⌜', '⌝', '⌞', '⌟', '(', ')', '[', ']'] },
      { terms: ['flower', 'bunga', 'floral', 'daun', 'leaf'], glyphs: ['❀', '✿', '❁', '✾', '✽', '❃', '❊', '❋', '⚘', '❀', '❦', '❧'] },
      { terms: ['moon', 'bulan', 'sun', 'matahari', 'celestial'], glyphs: ['☾', '☽', '☼', '☀', '☁', '☂', '☃', '☄', '✦', '✧'] },
      { terms: ['crown', 'mahkota', 'ribbon', 'pita', 'bow'], glyphs: ['♛', '♚', '♕', '♔', '୨', '୧', '୨୧', '🎀'] },
      { terms: ['music', 'musik', 'note', 'nada'], glyphs: ['♪', '♫', '♬', '♩', '♭', '♮', '♯'] },
      { terms: ['space', 'spasi', 'blank', 'kosong', 'invisible', 'indent'], glyphs: ['\u3000', '\u00A0', '\u2800', '\u2003', '\u2002', '\u200B'] },
    ];

    const q = symbolSearch.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    return symbols.filter((s) => {
      const matchesCat = symbolCategoryFilter === 'All' || s.category === symbolCategoryFilter;
      if (!matchesCat) return false;
      if (tokens.length === 0) return true;

      const haystack = `${s.symbol} ${s.label} ${s.category}`.toLowerCase();
      return tokens.every((tok) => {
        if (haystack.includes(tok)) return true;
        return aliasGroups.some(
          (group) =>
            group.terms.some((t) => t.includes(tok) || tok.includes(t)) &&
            (group.glyphs.some((g) => s.symbol.includes(g)) ||
              group.terms.some((t) => haystack.includes(t)))
        );
      });
    });
  }, [symbols, symbolCategoryFilter, symbolSearch]);

  const tools: Array<{ id: WorkspaceTool; label: string; stage: string }> = [
    { id: 'explorer', label: 'Concept & aesthetic AI', stage: 'Stage 1' },
    { id: 'paraphraser', label: 'Paraphrase & POV tool', stage: 'Stage 2 & 4' },
    { id: 'translator', label: 'Accurate translator', stage: 'Stage 3' },
    { id: 'notes', label: 'Rich-text notes', stage: 'Drafting' },
    { id: 'symbols', label: 'Symbol & code notes', stage: 'Ornament' },
    { id: 'counter', label: 'Word & char counter', stage: 'Tier check' },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 4-Stage Studio Workflow Bar */}
      <div className="rounded-[8px] border border-[#EAE8E4] bg-[#FAF8F5] p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-3 sm:gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1A1A1A] sm:text-lg">★ Proses wording</h2>
            <p className="text-xs text-[#8C8C8C]">
              <span className="highlight-cream text-[#1A1A1A]">4-stage pipeline</span> · Concept
              research · POV / Stoic draft · Multi-language shift · Obscure &amp; Shakespearean
              polish
            </p>
          </div>
          <div className="font-mono text-xs text-[#8C8C8C] tabular-nums">
            Live counter: {counterStats.charsWithSpaces} chars · {counterStats.words} words
          </div>
        </div>

        <div className="no-scrollbar mt-3 flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTool(t.id)}
              className={`flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 sm:px-3 ${
                activeTool === t.id
                  ? 'border-[#F4DCE4] bg-[#FDF0F4] font-semibold text-[#1A1A1A]'
                  : 'border-[#EAE8E4] bg-[#FFFFFF] text-[#8C8C8C] hover:text-[#1A1A1A]'
              }`}
            >
              <span>{t.label}</span>
              <span className="opacity-70">({t.stage})</span>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTool}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
      {/* 1. Accurate Translator (DeepL-style) */}
      {activeTool === 'translator' && (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleTranslate}
            className="space-y-4 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#1A1A1A]">
                <Languages className="h-4 w-4 text-[#8C8C8C]" />
                Accurate translator
              </h3>
              <span className="text-xs text-[#8C8C8C]">Multi-language precision</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs text-[#8C8C8C]">Source</label>
                <select
                  value={trSourceLang}
                  onChange={(e) => setTrSourceLang(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#1A1A1A]"
                >
                  <option>Auto-detect</option>
                  <option>Indonesian</option>
                  <option>English</option>
                  <option>Japanese</option>
                  <option>Korean</option>
                  <option>Russian</option>
                  <option>French</option>
                  <option>Italian</option>
                  <option>German</option>
                  <option>Spanish</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#8C8C8C]">Target language</label>
                <select
                  value={trTargetLang}
                  onChange={(e) => setTrTargetLang(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#1A1A1A]"
                >
                  <option>English</option>
                  <option>Japanese</option>
                  <option>Korean</option>
                  <option>Russian</option>
                  <option>Indonesian</option>
                  <option>French</option>
                  <option>Latin</option>
                  <option>Italian</option>
                  <option>German</option>
                  <option>Spanish</option>
                  <option>Arabic</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#8C8C8C]">Register</label>
                <select
                  value={trRegister}
                  onChange={(e) => setTrRegister(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#1A1A1A]"
                >
                  <option>Literary &amp; faithful</option>
                  <option>Obscure &amp; poetic</option>
                  <option>Stoic &amp; measured</option>
                  <option>Editorial minimalist</option>
                </select>
              </div>
            </div>

            <textarea
              rows={8}
              value={trSourceText}
              onChange={(e) => setTrSourceText(e.target.value)}
              placeholder="Paste your draft wording or biography here to translate accurately without losing nuance..."
              className="w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3.5 text-sm leading-relaxed text-[#1A1A1A] focus:border-[#1A1A1A]/35 focus:outline-none"
            />

            {trError && (
              <p className="featured-pink-box p-2.5 text-xs text-[#1A1A1A]">◇ {trError}</p>
            )}

            <button
              type="submit"
              disabled={trLoading || !trSourceText.trim()}
              className="w-full rounded-[6px] bg-[#1A1A1A] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-50"
            >
              {trLoading ? 'Translating with Gemini...' : 'Translate accurately'}
            </button>
          </form>

          <div className="flex flex-col justify-between rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-6">
            {!trResult ? (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <p className="text-base font-semibold text-[#1A1A1A]">Translation output</p>
                <p className="mt-1 max-w-sm text-xs text-[#8C8C8C]">
                  Enter source prose on the left to generate a faithful translation alongside a
                  literary editorial variant, broader phrasing options, and grammar notes.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-2 text-xs text-[#8C8C8C]">
                  <span>Detected: {trResult.detectedSourceLanguage}</span>
                  <span>Target: {trTargetLang}</span>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1A1A1A]">
                      ▼ Primary translation
                    </span>
                    <div className="flex gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => sendToParaphraser(trResult.primaryTranslation)}
                        className="underline underline-offset-4 hover:opacity-70"
                      >
                        Paraphrase
                      </button>
                      <button
                        type="button"
                        onClick={() => sendToCounter(trResult.primaryTranslation)}
                        className="underline underline-offset-4 hover:opacity-70"
                      >
                        Count chars
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText('tr-1', trResult.primaryTranslation)}
                        className="inline-flex items-center gap-1 underline underline-offset-4 hover:opacity-70"
                      >
                        {copiedId === 'tr-1' ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Copy
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3.5 text-sm leading-relaxed text-[#1A1A1A]">
                    {trResult.primaryTranslation}
                  </p>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1A1A1A]">
                      ▼ Literary variant
                    </span>
                    <div className="flex gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => sendToParaphraser(trResult.literaryVariant)}
                        className="underline underline-offset-4 hover:opacity-70"
                      >
                        Paraphrase
                      </button>
                      <button
                        type="button"
                        onClick={() => sendToCounter(trResult.literaryVariant)}
                        className="underline underline-offset-4 hover:opacity-70"
                      >
                        Count chars
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText('tr-2', trResult.literaryVariant)}
                        className="inline-flex items-center gap-1 underline underline-offset-4 hover:opacity-70"
                      >
                        {copiedId === 'tr-2' ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Copy
                      </button>
                    </div>
                  </div>
                  <p className="featured-pink-box mt-2 whitespace-pre-wrap p-3.5 text-sm leading-relaxed text-[#1A1A1A]">
                    {trResult.literaryVariant}
                  </p>
                </div>

                {Array.isArray(trResult.alternativePhrasings) &&
                  trResult.alternativePhrasings.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-[#8C8C8C]">
                        Alternative phrasings (click to copy)
                      </p>
                      <div className="mt-2 space-y-1.5">
                        {trResult.alternativePhrasings.map((alt, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => copyText(`tr-alt-${idx}`, alt)}
                            className="flex w-full items-start justify-between gap-2 rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-left text-xs text-[#1A1A1A] transition-colors hover:bg-[#F6EFD8]/60"
                          >
                            <span className="leading-relaxed">◇ {alt}</span>
                            <span className="shrink-0 text-[11px] text-[#8C8C8C]">
                              {copiedId === `tr-alt-${idx}` ? 'Copied' : 'Copy'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                <div className="border-t border-[#E5E5E5] pt-3">
                  <p className="text-xs font-medium text-[#8C8C8C]">Grammar &amp; diction notes</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#1A1A1A]">
                    {trResult.grammarAndDictionNotes}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Paraphrase Tool (QuillBot-style) */}
      {activeTool === 'paraphraser' && (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleParaphrase}
            className="space-y-4 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#1A1A1A]">
                <Wand2 className="h-4 w-4 text-[#8C8C8C]" />
                Paraphrase &amp; POV studio
              </h3>
              <span className="highlight-cream text-[11px] font-medium text-[#1A1A1A]">
                Core meaning locked
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                'Standard',
                'Fluency',
                'Stoic / Philosophical',
                'Obscure & Shakespearean',
                'Thesaurus Elevate',
              ].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setParaMode(m)}
                  className={`rounded-[5px] border px-2.5 py-1 text-xs transition-colors ${
                    paraMode === m
                      ? 'border-[#F4DCE4] bg-[#FDF0F4] font-semibold text-[#1A1A1A]'
                      : 'border-[#EAE8E4] bg-[#FAF8F5] text-[#8C8C8C] hover:text-[#1A1A1A]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs text-[#8C8C8C]">Point of view (POV)</label>
                <select
                  value={paraPov}
                  onChange={(e) => setParaPov(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#1A1A1A]"
                >
                  <option>Keep original POV</option>
                  <option>1st person (I / Aku / Saya)</option>
                  <option>2nd person (You / Kamu / Kau)</option>
                  <option>3rd person (He / She / They / Dia)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#8C8C8C]">Writing style</label>
                <select
                  value={paraWritingStyle}
                  onChange={(e) => setParaWritingStyle(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#1A1A1A]"
                >
                  <option>Preserve natural</option>
                  <option>Sentence case</option>
                  <option>lowercase</option>
                  <option>UPPERCASE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#8C8C8C]">Output language</label>
                <select
                  value={paraLang}
                  onChange={(e) => setParaLang(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#1A1A1A]"
                >
                  <option>Same as source</option>
                  <option>English</option>
                  <option>Indonesian</option>
                  <option>English + archaic / Shakespearean mix</option>
                </select>
              </div>
            </div>

            <textarea
              rows={7}
              value={paraText}
              onChange={(e) => setParaText(e.target.value)}
              placeholder="Write or paste raw draft wording to shift POV, apply consistent casing, inject Stoic stillness, or elevate into obscure/Shakespearean diction..."
              className="w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3.5 text-sm leading-relaxed text-[#1A1A1A] focus:border-[#1A1A1A]/35 focus:outline-none"
            />

            {paraError && (
              <p className="featured-pink-box p-2.5 text-xs text-[#1A1A1A]">◇ {paraError}</p>
            )}

            <button
              type="submit"
              disabled={paraLoading || !paraText.trim()}
              className="w-full rounded-[6px] bg-[#1A1A1A] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-50"
            >
              {paraLoading ? 'Refining prose...' : `Paraphrase (${paraMode})`}
            </button>
          </form>

          <div className="space-y-5 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-6">
            {!paraResult ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <p className="text-base font-semibold text-[#1A1A1A]">
                  Refined drafts &amp; thesaurus
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#8C8C8C]">
                  Select a POV, Stoic, or Obscure &amp; Shakespearean mode to generate rewritten
                  prose and curated synonym swaps.
                </p>
              </div>
            ) : (
              <>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1A1A1A]">▼ Primary rewrite</span>
                    <div className="flex gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => sendToTranslator(paraResult.paraphrasedText)}
                        className="underline underline-offset-4 hover:opacity-70"
                      >
                        Translate
                      </button>
                      <button
                        type="button"
                        onClick={() => sendToCounter(paraResult.paraphrasedText)}
                        className="underline underline-offset-4 hover:opacity-70"
                      >
                        Count chars
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText('para-1', paraResult.paraphrasedText)}
                        className="inline-flex items-center gap-1 underline underline-offset-4 hover:opacity-70"
                      >
                        {copiedId === 'para-1' ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Copy
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3.5 text-sm leading-relaxed text-[#1A1A1A]">
                    {paraResult.paraphrasedText}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1A1A1A]">
                      ▼ Alternate cadence
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('para-2', paraResult.alternateDraft)}
                      className="inline-flex items-center gap-1 text-xs underline underline-offset-4 hover:opacity-70"
                    >
                      {copiedId === 'para-2' ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      Copy
                    </button>
                  </div>
                  <p className="featured-pink-box mt-2 whitespace-pre-wrap p-3.5 text-sm leading-relaxed text-[#1A1A1A]">
                    {paraResult.alternateDraft}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#8C8C8C]">
                    Replacement vocabulary &amp; definitions (click to copy)
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {paraResult.thesaurusSuggestions.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => copyText(`syn-${idx}`, s.replacement)}
                        className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-2.5 text-left transition-colors hover:bg-[#F6EFD8]/60"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#8C8C8C] line-through">{s.original}</span>
                          <span className="highlight-cream font-semibold text-[#1A1A1A]">
                            {s.replacement}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#8C8C8C]">{s.nuance}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 3. AI Concept, Aesthetic & Typography Explorer */}
      {activeTool === 'explorer' && (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleExplore}
            className="space-y-4 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-5"
          >
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#1A1A1A]">
              <Sparkles className="h-4 w-4 text-[#8C8C8C]" />
              Concept, aesthetic &amp; typography explorer
            </h3>
            <p className="text-xs leading-relaxed text-[#8C8C8C]">
              Research visual motifs, historical/Stoic angles, palettes, and rare vocabulary before
              drafting.
            </p>

            <div>
              <label className="block text-xs text-[#8C8C8C]">Theme, photo mood, or keywords</label>
              <textarea
                rows={4}
                value={expTheme}
                onChange={(e) => setExpTheme(e.target.value)}
                placeholder="e.g. brutalist winter cathedral, pressed dried lily, Russian silver age poetry, old money quiet estate..."
                className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3 text-sm text-[#1A1A1A] focus:border-[#1A1A1A]/35 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#8C8C8C]">Account type</label>
                <select
                  value={expAccountType}
                  onChange={(e) => setExpAccountType(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-2 text-xs"
                >
                  <option>RP / Literary Character</option>
                  <option>BA / Business Admin</option>
                  <option>CA / Creative Archive</option>
                  <option>Personal / Brand</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#8C8C8C]">Diction language</label>
                <select
                  value={expLang}
                  onChange={(e) => setExpLang(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-2 text-xs"
                >
                  <option>English &amp; Indonesian</option>
                  <option>Obscure English / Latin</option>
                  <option>Japanese / English</option>
                  <option>Korean / English</option>
                  <option>Russian / English</option>
                </select>
              </div>
            </div>

            {expError && (
              <p className="featured-pink-box p-2.5 text-xs text-[#1A1A1A]">◇ {expError}</p>
            )}

            <button
              type="submit"
              disabled={expLoading || !expTheme.trim()}
              className="w-full rounded-[6px] bg-[#1A1A1A] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-50"
            >
              {expLoading ? 'Researching concept...' : 'Explore aesthetic & diction'}
            </button>
          </form>

          <div className="rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-7">
            {!expResult ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <p className="text-base font-semibold text-[#1A1A1A]">
                  Aesthetic &amp; lexical dossier
                </p>
                <p className="mt-1 max-w-md text-xs text-[#8C8C8C]">
                  Submit a theme or visual prompt to assemble color swatches, typography pairing
                  guidance, Stoic/historical lenses, and a curated obscure word bank.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <p className="text-xs text-[#8C8C8C]">Concept direction</p>
                  <h4 className="mt-0.5 text-lg font-bold text-[#1A1A1A]">
                    {expResult.conceptTitle}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-[#1A1A1A]">
                    {expResult.aestheticDirection}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#8C8C8C]">Color palette</p>
                  <div className="mt-2 flex flex-wrap gap-2.5">
                    {expResult.colorPalette.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 rounded-[5px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-xs border border-[#1A1A1A]/15"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                        <span className="font-mono text-[11px] text-[#8C8C8C]">{c.hex}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#8C8C8C]">Typography &amp; layout mood</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#1A1A1A]">
                    {expResult.typographyDirection}
                  </p>
                </div>

                <div className="featured-pink-box p-4">
                  <p className="text-xs font-semibold text-[#1A1A1A]">
                    ▼ Historical &amp; Stoic philosophical angles
                  </p>
                  <ul className="mt-2 space-y-1 text-xs leading-relaxed text-[#1A1A1A]">
                    {expResult.historicalAndStoicAngles.map((angle, i) => (
                      <li key={i}>◇ {angle}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#8C8C8C]">
                    (c) Obscure &amp; thesaurus vocabulary (click to copy)
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {expResult.curatedDictionBank.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => copyText(`dict-${idx}`, item.word)}
                        className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-2.5 text-left transition-colors hover:bg-[#F6EFD8]/60"
                      >
                        <div className="flex items-center justify-between">
                          <span className="highlight-cream text-xs font-semibold text-[#1A1A1A]">
                            {item.word}
                          </span>
                          <span className="text-[11px] text-[#8C8C8C]">
                            {copiedId === `dict-${idx}` ? 'Copied' : 'Copy'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#8C8C8C]">{item.meaning}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {Array.isArray(expResult.sources) && expResult.sources.length > 0 && (
                  <div className="border-t border-[#E5E5E5] pt-3">
                    <p className="text-xs font-medium text-[#8C8C8C]">
                      Verified reference sources
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs">
                      {expResult.sources.map((src, idx) => (
                        <li key={idx} className="truncate">
                          <a
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#1A1A1A] underline decoration-[#1A1A1A]/40 underline-offset-4 hover:opacity-70"
                          >
                            ◇ {src.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Rich-Text Notes (Apple Pages-inspired) */}
      {activeTool === 'notes' && (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          <div className="rounded-[8px] border border-[#EAE8E4] bg-[#FAF8F5] p-3.5 sm:p-4 lg:col-span-3">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <span className="text-sm font-semibold text-[#1A1A1A]">Pages notes</span>
              <button
                type="button"
                onClick={handleCreateNote}
                className="inline-flex items-center gap-1 rounded-[5px] bg-[#1A1A1A] px-2.5 py-1 text-xs text-[#FFFFFF] hover:bg-[#333333]"
              >
                <Plus className="h-3 w-3" />
                New
              </button>
            </div>
            <div className="mt-3 space-y-1.5">
              {notes.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-center justify-between gap-2 rounded-[5px] border px-3 py-2 text-xs transition-colors ${
                    n.id === activeNoteId
                      ? 'border-[#F4DCE4] bg-[#FDF0F4] font-semibold text-[#1A1A1A]'
                      : 'border-transparent text-[#8C8C8C] hover:bg-[#FFFFFF] hover:text-[#1A1A1A]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveNoteId(n.id)}
                    className="flex-1 truncate text-left"
                  >
                    {n.title}
                  </button>
                  {notes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(n.id)}
                      aria-label="Delete note"
                      className="text-[#8C8C8C] hover:text-[#1A1A1A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] lg:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E5E5E5] bg-[#FAF8F5] px-3 py-2.5 sm:gap-3 sm:px-4">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => execEditorCmd('formatBlock', 'h1')}
                  className="rounded px-2 py-1 text-xs font-medium text-[#1A1A1A] hover:bg-[#FFFFFF]"
                >
                  H1
                </button>
                <button
                  type="button"
                  onClick={() => execEditorCmd('formatBlock', 'h2')}
                  className="rounded px-2 py-1 text-xs font-medium text-[#1A1A1A] hover:bg-[#FFFFFF]"
                >
                  H2
                </button>
                <button
                  type="button"
                  onClick={() => execEditorCmd('formatBlock', 'p')}
                  className="rounded px-2 py-1 text-xs text-[#8C8C8C] hover:bg-[#FFFFFF]"
                >
                  Body
                </button>
                <span className="mx-1 h-4 w-px bg-[#E5E5E5]" />
                <button
                  type="button"
                  onClick={() => execEditorCmd('bold')}
                  aria-label="Bold"
                  className="rounded p-1.5 text-[#1A1A1A] hover:bg-[#FFFFFF]"
                >
                  <Bold className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execEditorCmd('italic')}
                  aria-label="Italic"
                  className="rounded p-1.5 text-[#1A1A1A] hover:bg-[#FFFFFF]"
                >
                  <Italic className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execEditorCmd('underline')}
                  aria-label="Underline"
                  className="rounded p-1.5 text-[#1A1A1A] hover:bg-[#FFFFFF]"
                >
                  <Underline className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execEditorCmd('formatBlock', 'blockquote')}
                  aria-label="Quote"
                  className="rounded p-1.5 text-[#1A1A1A] hover:bg-[#FFFFFF]"
                >
                  <Quote className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execEditorCmd('insertUnorderedList')}
                  aria-label="Bullet list"
                  className="rounded p-1.5 text-[#1A1A1A] hover:bg-[#FFFFFF]"
                >
                  <List className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execEditorCmd('insertOrderedList')}
                  aria-label="Numbered list"
                  className="rounded p-1.5 text-[#1A1A1A] hover:bg-[#FFFFFF]"
                >
                  <ListOrdered className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={noteExporting !== null}
                  onClick={() => handleExportNote('image')}
                  className="inline-flex items-center gap-1 rounded-[5px] border border-[#EAE8E4] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#1A1A1A] transition-colors hover:bg-[#FDF0F4] disabled:opacity-50"
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  {noteExporting === 'image' ? 'Saving PNG...' : 'Save image'}
                </button>
                <button
                  type="button"
                  disabled={noteExporting !== null}
                  onClick={() => handleExportNote('pdf')}
                  className="inline-flex items-center gap-1 rounded-[5px] border border-[#EAE8E4] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#1A1A1A] transition-colors hover:bg-[#FDF0F4] disabled:opacity-50"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  {noteExporting === 'pdf' ? 'Saving PDF...' : 'Save PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => sendToCounter(editorRef.current?.innerText ?? '')}
                  className="ml-1 underline underline-offset-4 hover:opacity-70"
                >
                  Send to counter
                </button>
                {noteExportFeedback && (
                  <span className="rounded bg-[#FDF0F4] px-2 py-0.5 text-[11px] font-medium text-[#1A1A1A]">
                    {noteExportFeedback}
                  </span>
                )}
                <span className="highlight-cream text-[#1A1A1A]">{noteSaveState}</span>
              </div>
            </div>

            <div className="mx-auto max-w-3xl px-4 py-5 sm:px-8 sm:py-8">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => {
                  const next = e.target.value;
                  setNoteTitle(next);
                  scheduleNoteSave(next, editorRef.current?.innerHTML ?? '');
                }}
                placeholder="Document title"
                className="w-full border-b border-transparent bg-transparent pb-2 text-2xl font-bold text-[#1A1A1A] focus:border-[#E5E5E5] focus:outline-none"
              />

              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                data-placeholder="Begin drafting wording, research notes, or biography lines..."
                onInput={(e) => scheduleNoteSave(noteTitle, e.currentTarget.innerHTML)}
                className="ilenior-editor mt-5 min-h-[340px] text-sm leading-relaxed text-[#1A1A1A] focus:outline-none"
              />
            </div>
          </div>

          {/* Off-screen editorial document sheet for crisp PNG & PDF export */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed top-0 -left-[10000px] -z-10 w-[760px]"
          >
            <div
              ref={noteExportRef}
              className="rounded-[10px] border border-[#EAE8E4] bg-[#FFFFFF] px-12 py-11 font-sans text-[#1A1A1A]"
            >
              <div className="mb-6 flex items-center justify-between border-b border-[#E5E5E5] pb-3 text-xs text-[#8C8C8C]">
                <span>★ .ИЛЕНИОР (ilenior) — pages notes</span>
                <span ref={exportMetaRef} className="font-mono" />
              </div>

              <h1
                ref={exportTitleRef}
                className="mb-4 text-2xl leading-tight font-bold break-words text-[#1A1A1A]"
              />

              <div
                ref={exportBodyRef}
                className="ilenior-editor min-h-[120px] text-sm leading-relaxed text-[#1A1A1A]"
              />

              <div className="mt-9 border-t border-[#E5E5E5] pt-3.5 text-center text-[11px] text-[#8C8C8C]">
                ( ilenior wording studio )
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Symbol & Code Notes */}
      {activeTool === 'symbols' && (
        <div className="space-y-4 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#1A1A1A]">Symbol &amp; code notes</h3>
              <p className="text-xs text-[#8C8C8C]">
                Tap any symbol or ornament to copy it directly. Synced to your database.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setImportStatus('');
                setShowImportModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-[6px] bg-[#FDF0F4] px-3.5 py-2 text-xs font-medium text-[#1A1A1A] hover:bg-[#F6EFD8] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Bulk Paste / Import
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={symbolSearch}
              onChange={(e) => setSymbolSearch(e.target.value)}
              placeholder="Search symbols, labels, categories, or keywords (e.g. star, bintang, heart, arrow, divider, space)..."
              className="flex-1 rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-xs text-[#1A1A1A] focus:border-[#1A1A1A]/35 focus:outline-none"
            />
            <select
              value={symbolCategoryFilter}
              onChange={(e) => setSymbolCategoryFilter(e.target.value)}
              className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-xs text-[#1A1A1A]"
            >
              {symbolCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8C8C8C]">
            <span>
              Showing {filteredSymbols.length} of {symbols.length} symbols
            </span>
            {(symbolSearch.trim() || symbolCategoryFilter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSymbolSearch('');
                  setSymbolCategoryFilter('All');
                }}
                className="underline underline-offset-4 hover:text-[#1A1A1A]"
              >
                Reset search &amp; filter
              </button>
            )}
          </div>

          {filteredSymbols.length === 0 ? (
            <div className="featured-pink-box p-4 text-center text-xs text-[#1A1A1A]">
              No symbols matched "{symbolSearch}" in {symbolCategoryFilter}.{' '}
              {symbolCategoryFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => setSymbolCategoryFilter('All')}
                  className="ml-1 font-medium underline underline-offset-4"
                >
                  Search across All categories
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {filteredSymbols.map((entry) => (
                <motion.div
                  key={entry.id}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className="group relative flex flex-col justify-between rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3 transition-colors hover:bg-[#FDF0F4]"
                >
                  <button
                    type="button"
                    onClick={() => copyText(entry.id, entry.symbol)}
                    className="flex flex-col items-center justify-center py-2 text-center"
                  >
                    <span className="whitespace-pre-wrap text-xl text-[#1A1A1A] break-all">
                      {entry.symbol}
                    </span>
                    <span className="mt-2 line-clamp-1 text-[11px] text-[#8C8C8C]">
                      {copiedId === entry.id ? 'Copied!' : entry.label}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSymbol(entry.id)}
                    aria-label="Delete symbol"
                    className="absolute top-1.5 right-1.5 opacity-0 transition-opacity group-hover:opacity-100 text-[#8C8C8C] hover:text-[#1A1A1A]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </motion.div>
              ))}
            </div>
          )}

          <AnimatePresence>
          {showImportModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1A1A]/40 p-4 backdrop-blur-xs"
              onClick={() => setShowImportModal(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 8 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="carrd-window w-full max-w-lg bg-[#FFFFFF] p-6"
                onClick={(e) => e.stopPropagation()}
              >
                <h4 className="text-lg font-bold text-[#1A1A1A]">Bulk Paste / Import symbols</h4>
                <p className="mt-1 text-xs text-[#8C8C8C]">
                  Import directly from Telegra.ph or paste lines of symbols below.
                </p>

                {importStatus && (
                  <div className="featured-pink-box mt-3 px-3 py-2 text-xs text-[#1A1A1A]">
                    ◇ {importStatus}
                  </div>
                )}

                <div className="mt-4 space-y-2 border-b border-[#E5E5E5] pb-4">
                  <label className="block text-xs font-medium text-[#1A1A1A]">
                    Import from Telegra.ph URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={importUrl}
                      onChange={(e) => setImportUrl(e.target.value)}
                      className="flex-1 rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={importLoading}
                      onClick={handleImportUrl}
                      className="rounded-[6px] bg-[#1A1A1A] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
                    >
                      {importLoading ? 'Importing...' : 'Import URL'}
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#1A1A1A]">
                      Or bulk paste symbols / codes (one per line or space-separated)
                    </label>
                    <input
                      type="text"
                      value={bulkCategory}
                      onChange={(e) => setBulkCategory(e.target.value)}
                      placeholder="Category label"
                      className="mt-1.5 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-1.5 text-xs"
                    />
                    <textarea
                      rows={5}
                      value={bulkPasteText}
                      onChange={(e) => setBulkPasteText(e.target.value)}
                      placeholder="Paste symbols here..."
                      className="mt-2 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowImportModal(false)}
                      className="rounded-[6px] border border-[#EAE8E4] px-4 py-2 text-xs text-[#8C8C8C]"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      disabled={
                        importLoading ||
                        bulkPasteText.replace(/\r?\n/g, '').length === 0 ||
                        /^[ \t\r\n]+$/.test(bulkPasteText)
                      }
                      onClick={handleBulkPaste}
                      className="rounded-[6px] bg-[#1A1A1A] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
                    >
                      Save pasted symbols
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      )}

      {/* 6. Accurate Word & Character Counter */}
      {activeTool === 'counter' && (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          <div className="rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#1A1A1A]">
                Accurate word &amp; character counter
              </h3>
              <div className="flex gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => copyText('counter-copy', counterText)}
                  className="underline underline-offset-4 hover:opacity-70"
                >
                  {copiedId === 'counter-copy' ? 'Copied' : 'Copy text'}
                </button>
                <button
                  type="button"
                  onClick={() => setCounterText('')}
                  className="text-[#8C8C8C] underline underline-offset-4 hover:text-[#1A1A1A]"
                >
                  Clear
                </button>
              </div>
            </div>
            <textarea
              rows={12}
              value={counterText}
              onChange={(e) => setCounterText(e.target.value)}
              placeholder="Paste final wording here to measure exact character count and match Pricelist tiers..."
              className="mt-3 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-4 text-sm leading-relaxed text-[#1A1A1A] focus:border-[#1A1A1A]/35 focus:outline-none"
            />
          </div>

          <div className="space-y-5 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3.5">
                <p className="text-xs text-[#8C8C8C]">Characters (with spaces)</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#1A1A1A] tabular-nums">
                  {counterStats.charsWithSpaces}
                </p>
              </div>
              <div className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3.5">
                <p className="text-xs text-[#8C8C8C]">Characters (no spaces)</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#1A1A1A] tabular-nums">
                  {counterStats.charsWithoutSpaces}
                </p>
              </div>
              <div className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3.5">
                <p className="text-xs text-[#8C8C8C]">Words</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#1A1A1A] tabular-nums">
                  {counterStats.words}
                </p>
              </div>
              <div className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3.5">
                <p className="text-xs text-[#8C8C8C]">Sentences · Lines</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#1A1A1A] tabular-nums">
                  {counterStats.sentences} · {counterStats.lines}
                </p>
              </div>
            </div>

            <div className="border-t border-[#E5E5E5] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#1A1A1A]">▼ Pricelist tier check</p>
                <span className="highlight-cream text-[11px] font-medium text-[#1A1A1A]">
                  {counterStats.tierSummary}
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {PRICELIST_TIERS.map((tier) => {
                  const isMatch =
                    counterStats.charsWithSpaces >= tier.min &&
                    counterStats.charsWithSpaces <= tier.max;
                  return (
                    <div
                      key={tier.name}
                      className={`flex items-center justify-between rounded-[6px] border px-3 py-2 text-xs transition-colors ${
                        isMatch
                          ? 'border-[#F4DCE4] bg-[#FDF0F4] font-semibold text-[#1A1A1A]'
                          : 'border-[#EAE8E4] bg-[#FAF8F5] text-[#8C8C8C]'
                      }`}
                    >
                      <span>
                        {tier.name}{' '}
                        <span className="font-mono tabular-nums">
                          ({tier.min.toLocaleString('id-ID')}–{tier.max.toLocaleString('id-ID')})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums">{tier.price}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
