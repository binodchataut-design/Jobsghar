export interface CvFaqItem {
  question: string;
  answer: string;
}

export const CV_FAQS: CvFaqItem[] = [
  {
    question: 'Should I add a photo to my CV in Nepal?',
    answer:
      'In Nepal, government offices, banks, and many local companies expect a neat passport-size photo, while international IT firms and global NGOs often prefer photo-free CVs. You can upload a photo once and turn the photo toggle on or off depending on the vacancy.',
  },
  {
    question: 'Should I download PDF, Word (.docx), or use Print CV?',
    answer:
      'Use Download PDF when sending applications by email or uploading to job portals so formatting stays locked on every screen. Use Download Word (.docx) if you want to edit text further in MS Word or Google Docs, and use Print CV for crisp paper copies with selectable text.',
  },
  {
    question: 'Can I use the Nepal Government (Loksewa style) template for PSC applications?',
    answer:
      'Lok Sewa Aayog (Public Service Commission) competitive exam applications are filled in directly on their official online portal. You can use this template as a complete preparation sheet to keep your BS/AD dates, family details, and tables ready, or as a clean CV for government offices, municipalities, and public corporations that accept their own CV format.',
  },
  {
    question: 'Is this Resume Builder completely free?',
    answer:
      'Yes. The JobsGhar CV Builder is 100% free with no sign-up, no watermarks, and unlimited PDF, Word (.docx), and print exports.',
  },
  {
    question: 'Does JobsGhar save or upload my personal CV data?',
    answer:
      'No. Your CV details, citizenship fields, and photo never leave your device. Everything is auto-saved inside your own browser localStorage and can be erased anytime using the Clear all data button.',
  },
  {
    question: 'Can I write my CV in Nepali (Devanagari)?',
    answer:
      'Yes. Every input box, preview template, PDF, Word (.docx) file, and print sheet supports Nepali Unicode (Devanagari) alongside English using Noto Sans Devanagari.',
  },
];
