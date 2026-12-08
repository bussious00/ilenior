export type PortfolioStatus = 'Showcase' | '1x sale available' | 'Sold';

export type PortfolioCategory =
  | 'Wording custom'
  | 'Biography'
  | 'Pinned'
  | 'BA needs';

export interface PortfolioItem {
  id: string;
  title: string;
  category: PortfolioCategory;
  excerpt: string;
  fullText: string;
  imageUrl: string;
  status?: PortfolioStatus;
  characterCount: number;
  createdAt: string;
}

export interface PricelistItem {
  id: string;
  label: string;
  detail: string;
  price: string;
}

export interface PricelistSection {
  id: string;
  title: string;
  subtitle?: string;
  items: PricelistItem[];
  note?: string;
}

export interface InrushTier {
  duration: string;
  fee: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ContactConfig {
  callLabel: string;
  whatsappUrl: string;
  operatingHours: string;
}

export interface StorefrontConfig {
  brandHandle: string;
  brandSubtitle: string;
  heroCaption: string;
  contact: ContactConfig;
  pricelist: PricelistSection[];
  formOrderTemplate: string;
  inrushTiers: InrushTier[];
  inrushNotes: string[];
  termsId: string[];
  termsEn: string[];
  faq: FaqItem[];
  updatedAt: string;
}

export interface RichNote {
  id: string;
  title: string;
  contentHtml: string;
  updatedAt: string;
}

export interface SymbolEntry {
  id: string;
  category: string;
  label: string;
  symbol: string;
  createdAt: string;
}

export interface StorefrontResponse {
  config: StorefrontConfig;
  portfolio: PortfolioItem[];
  syncMode: 'supabase' | 'express-local';
  supabaseConfigured: boolean;
}

export const DEFAULT_STOREFRONT_CONFIG: StorefrontConfig = {
  brandHandle: '.ИЛЕНИОР (ilenior)',
  brandSubtitle:
    'Curated wording, biography, pinned notes, and business copy shaped with quiet editorial precision.',
  heroCaption: 'Editorial collage & raw print archive — curated by benya.',
  contact: {
    callLabel: 'call me (benya)',
    whatsappUrl: 'https://wa.me/6285872330972',
    operatingHours: '08.00–21.00',
  },
  pricelist: [
    {
      id: 'wording-custom',
      title: 'Wording custom',
      subtitle: 'Tailored literary, poetic, or editorial copy crafted by character tier.',
      items: [
        { id: 'wc-1', label: 'Short', detail: '200–400 character', price: 'Rp 5.000' },
        { id: 'wc-2', label: 'Short to medium', detail: '400–500 character', price: 'Rp 10.000' },
        { id: 'wc-3', label: 'Medium', detail: '600–800 character', price: 'Rp 15.000' },
        { id: 'wc-4', label: 'Medium to long', detail: '900–1.200 character', price: 'Rp 20.000' },
        { id: 'wc-5', label: 'Long', detail: '1.200–1.500 character', price: 'Rp 25.000' },
      ],
    },
    {
      id: 'biography',
      title: 'Biography',
      subtitle: 'Concise profile narratives and character introductions.',
      items: [
        { id: 'bio-1', label: 'Short biography', detail: 'Single concise profile', price: 'Rp 2.500' },
        { id: 'bio-2', label: 'Long biography', detail: 'Extended narrative profile', price: 'Rp 4.000' },
        { id: 'bio-3', label: 'Bundle biography (2 long)', detail: 'Two long profiles', price: 'Rp 7.000' },
        { id: 'bio-4', label: 'Bundle biography (3 long)', detail: 'Three long profiles', price: 'Rp 10.000' },
      ],
    },
    {
      id: 'pinned',
      title: 'Pinned',
      subtitle: 'Atmospheric pinned channel or profile anchor copy.',
      items: [
        { id: 'pin-1', label: 'Single pinned', detail: 'One complete pinned note', price: 'Rp 6.000' },
        { id: 'pin-2', label: 'Bundle pinned (2 pinned)', detail: 'Two coordinated pinned notes', price: 'Rp 11.000' },
        { id: 'pin-3', label: 'Bundle pinned (3 pinned)', detail: 'Three coordinated pinned notes', price: 'Rp 16.000' },
      ],
    },
    {
      id: 'ba-needs',
      title: 'BA needs',
      subtitle:
        'Promosi, open, close, loyalty card, reminder ss login, garansi aktif, bio wabis, thankyou message, payment, after payment, form monitoring, etc.',
      items: [
        { id: 'ba-1', label: 'Satuan', detail: 'Single business-admin copy', price: 'Mulai dari Rp 6.000' },
        { id: 'ba-3', label: 'Bundle 3 wording', detail: 'Short to medium each', price: 'Rp 18.000' },
        { id: 'ba-4', label: 'Bundle 4 wording', detail: 'Short to medium each', price: 'Rp 24.000' },
        { id: 'ba-5', label: 'Bundle 5 wording', detail: 'Short to medium each', price: 'Rp 30.000' },
        { id: 'ba-6', label: 'Bundle 6 wording', detail: 'Short to medium each', price: 'Rp 35.000' },
        { id: 'ba-7', label: 'Bundle 7 wording', detail: 'Short to medium each', price: 'Rp 42.000' },
        { id: 'ba-8', label: 'Bundle 8 wording', detail: 'Short to medium each', price: 'Rp 49.000' },
        { id: 'ba-9', label: 'Bundle 9 wording', detail: 'Short to medium each', price: 'Rp 55.000' },
        { id: 'ba-10', label: 'Bundle 10 wording', detail: 'Short to medium each', price: 'Rp 65.000' },
      ],
      note: 'Notes: Size keseluruhan adalah short hingga medium (range 200–500 karakter per wording).',
    },
  ],
  formOrderTemplate: `Form Order
Buyer identity
- Name :
- Username :
Wording Orders
- Amount : 1/2/3/...
- Account type : (pilih salah satu) ba / rp / ca / lainnya
- Theme : (bisa referensi tema berdasarkan foto, word, dan lain lain *tidak menerima referensi dari spesifik katalog wording store lain)
- Keywords : (opsional)
- Length :
- Language : Indonesia/English/Jepang/Korea/etc. (Bisa Mix)
- Writing style : UPPERCASE/ Sentence/lowercase
Addition :
- Additional request : Thesa, Diksi, Symbol, Emojis, etc
- Deadline : Day-Date-Month-Time, for Inrush only
- Payment : QRIS`,
  inrushTiers: [
    { duration: '2 Hours', fee: 'Rp 8.000' },
    { duration: '3 Hours', fee: 'Rp 6.000' },
    { duration: '4–7 Hours', fee: 'Rp 4.000' },
    { duration: '8–17 Hours', fee: 'Rp 3.000' },
    { duration: '24 Hours', fee: 'Rp 2.000' },
  ],
  inrushNotes: [
    'Fee inrush dihitung per-wording, bukan per-form.',
    'Pengerjaan waktu normal (tidak inrush) adalah 3–10 days.',
  ],
  termsId: [
    'Demi kelancaran transaksi dan mencegah kesalahpahaman, pembayaran wajib dilunasi di awal melalui QRIS dengan melampirkan bukti transfer asli (tanpa suntingan). Untuk pesanan reguler (non-inrush), estimasi pengerjaan memakan waktu 3 hingga 10 hari kerja, menyesuaikan antrean pesanan yang sedang berjalan.',
    'Agar hasil akhir sesuai ekspektasi, mohon isi format pemesanan secara lengkap dan terperinci, lalu periksa kembali sebelum dikirimkan. Pengajuan revisi hanya berlaku untuk perbaikan minor, maksimal 3 kali, dan harus disampaikan dalam kurun waktu 24 jam setelah hasil diterima.',
    'Layanan operasional aktif setiap hari mulai pukul 08.00 hingga 21.00. Pesan yang masuk di luar jam operasional akan dibalas pada jam kerja berikutnya.',
    'Harap patuhi seluruh ketentuan yang berlaku dan hindari segala bentuk plagiarisme. Menyalin atau menjiplak seluruh maupun sebagian karya dalam persentase berapa pun akan diproses sesuai ketentuan hukum yang berlaku. Segala bentuk penyalahgunaan atau tindakan tanpa izin terhadap halaman maupun isi karya ini akan dikenakan denda sebesar Rp250.000,00 tanpa toleransi itikad baik.',
  ],
  termsEn: [
    'To prevent misunderstandings, full payment must be made upfront via QRIS, accompanied by an unedited proof of transfer. Unless you place an inrush order, standard orders are completed within 3 to 10 days, depending on the current order queue.',
    'To ensure the final result meets your expectations, please fill out the order form thoroughly and accurately, and double-check all details before submitting. Revisions are limited to minor adjustments only, up to a maximum of 3 times within 24 hours after delivery.',
    'Operating hours run from 08.00 to 21.00. Messages received outside these hours will be answered on the next working day.',
    'Please respect all stated rules and refrain from plagiarism. Copying all or any portion of the existing works—regardless of the percentage—is subject to applicable legal action. Any unauthorized action taken against this sheet/page or its contents will incur a penalty of Rp250,000.00 with no good-faith exception.',
  ],
  faq: [
    {
      id: 'faq-2',
      question: 'How do I use the Form order template?',
      answer:
        'Tap anywhere inside the Form order box (or press "Tap to copy form") to copy the exact template to your clipboard, fill in your preferences, and tap "Send your form to Benya".',
    },
    {
      id: 'faq-3',
      question: 'Why must QRIS transfer proof be unedited?',
      answer:
        'Upfront QRIS payment requires an original, uncropped, and unedited transfer screenshot so transactions can be verified accurately without delay.',
    },
    {
      id: 'faq-4',
      question: 'What is the difference between regular turnaround and inrush?',
      answer:
        'Regular orders are completed within 3–10 days based on the active queue. Inrush orders prioritize your deadline (2 hours up to 24 hours) and the inrush fee applies per wording, not per form.',
    },
    {
      id: 'faq-5',
      question: 'How do revisions and operating hours work?',
      answer:
        'Minor revisions are available up to 3 times within 24 hours after delivery. Messages sent outside operating hours (08.00–21.00) are answered on the next operating period.',
    },
  ],
  updatedAt: '2026-12-07T00:00:00.000Z',
};

export const DEFAULT_PORTFOLIO: PortfolioItem[] = [
  {
    id: 'port-velvet-monograph',
    title: 'Notes on quiet permanence',
    category: 'Wording custom',
    excerpt:
      'In the hush between dusk and parchment, memory settles like pressed ash—unhurried, sovereign, and quietly indelible.',
    fullText:
      'In the hush between dusk and parchment, memory settles like pressed ash—unhurried, sovereign, and quietly indelible. What remains after the clamor fades is not spectacle, but the cadence of a promise kept in solitude.',
    imageUrl: '/src/assets/images/portfolio_velvet_monograph_1796703153285.jpg',
    status: 'Showcase',
    characterCount: 214,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'port-botanical-letter',
    title: 'Maison de linen & velvet wax',
    category: 'Pinned',
    excerpt:
      'Sealed in orchid crimson and linen grain: welcome to the quiet ledger of seasonal drops, curated notes, and closed-door archive.',
    fullText:
      'Sealed in orchid crimson and linen grain: welcome to the quiet ledger of seasonal drops, curated notes, and closed-door archive. Kindly read the pinned guidelines before placing your request—patience preserves the craft.',
    imageUrl: '/src/assets/images/portfolio_botanical_letter_1796703154771.jpg',
    status: '1x sale available',
    characterCount: 221,
    createdAt: '2026-12-03T14:30:00.000Z',
  },
  {
    id: 'port-atelier-type',
    title: 'Folio XXIV — Stoic marginalia',
    category: 'Biography',
    excerpt:
      'Steward of measured hours and ink-stained folios. Composed without haste; anchored in stillness rather than applause.',
    fullText:
      'Steward of measured hours and ink-stained folios. Composed without haste; anchored in stillness rather than applause. Observe the margin, keep counsel with silence, and let the work outlast the season.',
    imageUrl: '/src/assets/images/portfolio_atelier_type_1796703153880.jpg',
    status: 'Sold',
    characterCount: 199,
    createdAt: '2026-12-05T09:15:00.000Z',
  },
];

export const DEFAULT_NOTES: RichNote[] = [
  {
    id: 'note-stage-framework',
    title: '4-Stage Wording Blueprint',
    contentHtml:
      '<h1>Wording Process Blueprint</h1><p><strong>Stage 1 — Aesthetic &amp; Concept Research:</strong> Gather visual references, palette mood, historical era, and core motif.</p><p><strong>Stage 2 — POV &amp; Stoic Draft:</strong> Write the structural backbone in 1st, 2nd, or 3rd person with philosophical or historical gravitas.</p><p><strong>Stage 3 — Cross-Language &amp; Obscure Shift:</strong> Translate nuances into English, Japanese, Korean, or Russian while preserving rhythm and grammar.</p><p><strong>Stage 4 — Thesaurus &amp; Shakespearean Polish:</strong> Refine diction using rare, archaic, or heightened lexical pairings.</p>',
    updatedAt: '2026-12-07T00:00:00.000Z',
  },
];

export const DEFAULT_SYMBOLS: SymbolEntry[] = [
  { id: 'sym-1', category: 'Editorial Dividers', label: 'Section mark', symbol: '§', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-2', category: 'Editorial Dividers', label: 'Interpunct', symbol: '·', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-3', category: 'Editorial Dividers', label: 'Fleuron', symbol: '❦', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-4', category: 'Editorial Dividers', label: 'Dagger', symbol: '†', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-5', category: 'Brackets & Frames', label: 'Lenticular bracket', symbol: '【 】', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-6', category: 'Brackets & Frames', label: 'Corner bracket', symbol: '「 」', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-7', category: 'Brackets & Frames', label: 'Double corner', symbol: '『 』', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-8', category: 'Ornaments', label: 'Eight-pointed star', symbol: '✴', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-9', category: 'Ornaments', label: 'Reference mark', symbol: '※', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-10', category: 'Ornaments', label: 'Pilcrow', symbol: '¶', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-11', category: 'Ornaments', label: 'Circled dot', symbol: '⊙', createdAt: '2026-12-07T00:00:00.000Z' },
  { id: 'sym-12', category: 'Ornaments', label: 'Roman numeral line', symbol: 'Ⅰ · Ⅱ · Ⅲ', createdAt: '2026-12-07T00:00:00.000Z' },
];
