import { FileText, Briefcase, ArrowLeft } from 'lucide-react';
import { Link } from '../lib/router';

export function ComingSoonPage({ mode }: { mode: 'resume-builder' | 'post-job' }) {
  const isResume = mode === 'resume-builder';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
      <div className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_6px_28px_rgba(30,78,140,0.06)] p-8 sm:p-12 text-center space-y-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#EAF3FC] text-[#1E4E8C]">
          {isResume ? <FileText className="w-8 h-8" /> : <Briefcase className="w-8 h-8" />}
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-wider text-[#4A90D9]">COMING SOON</p>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1E4E8C]">
            {isResume ? 'Free Resume Builder' : 'Post a Job on JobsGhar'}
          </h1>
          <p className="font-nepali text-base text-[#4A90D9]">
            {isResume
              ? 'नेपाली रोजगारदाताहरूका लागि उपयुक्त सीभी निर्माण सुविधा चाँडै आउँदैछ'
              : 'निःशुल्क रोजगारी विज्ञापन प्रकाशित गर्ने सुविधा चाँडै आउँदैछ'}
          </p>
          <p className="text-base text-[#6B7A8C] max-w-xl mx-auto leading-relaxed">
            {isResume
              ? 'We are finalizing clean, ATS-friendly Nepali and English resume templates with instant PDF download. Check back shortly!'
              : 'Our self-serve employer job posting dashboard is launching soon. In the meantime, organizations in Nepal can send job details to hello@jobsghar.com for free listing.'}
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Browse Latest Jobs
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-[#1E4E8C] text-sm font-semibold transition-colors"
          >
            Contact JobsGhar
          </Link>
        </div>
      </div>
    </div>
  );
}
