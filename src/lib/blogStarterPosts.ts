import type { BlogCategory } from '../types/portal.ts';

export interface StarterBlogDraft {
  slug: string;
  title: string;
  excerpt: string;
  category: BlogCategory;
  authorName: string;
  body: string;
}

export const STARTER_BLOG_DRAFTS: StarterBlogDraft[] = [
  {
    slug: 'how-to-write-a-cv-in-nepal',
    title: 'How to write a CV in Nepal',
    excerpt:
      'A clear, practical guide to structuring your CV for Nepali banks, IT firms, NGOs, schools, and public-sector applications—without clutter or common formatting mistakes.',
    category: 'CV & Cover Letter',
    authorName: 'JobsGhar Team',
    body: `Writing a strong CV is often the single step that decides whether a recruiter calls you for an interview or skips your application. Across Kathmandu, Pokhara, Biratnagar, Butwal, and other hiring hubs in Nepal, HR officers frequently review dozens of applications for a single opening. A clear, honest, easy-to-scan CV helps your strengths stand out in the first twenty seconds.

## Keep Your Layout Simple and Consistent

Most employers in Nepal prefer a clean one-page CV for fresh graduates and a well-organized two-page CV for experienced professionals. Avoid decorative graphics, dark backgrounds, or crowded multi-column tables that break when opened on mobile phones or printed in black and white.

Use clear section headings, legible margins, and consistent date formats. If you include Bikram Sambat (BS) or Gregorian (AD) dates, stay consistent throughout the document so interviewers can easily trace your timeline.

## Essential Sections Every Nepali Employer Looks For

### 1. Contact Header and Career Headline
Place your full name, active mobile number, professional email address, and current district or municipality clearly at the top. If you work in software, design, media, or research, add direct links to your GitHub, portfolio, or LinkedIn profile. Avoid sharing unnecessary personal numbers or overly casual email addresses.

### 2. Short Professional Summary
Write three to four crisp sentences summarizing your core qualification, years of relevant experience, key tools or licenses (such as NEC, NMC, NNC, or teaching license when applicable), and the type of role you are targeting. Tailor this paragraph to each job rather than sending identical wording everywhere.

### 3. Work Experience and Internships
List your most recent role first. Include the organization name, location, role title, and month/year dates. Under each position, write three to five bullet points explaining what you actually delivered rather than copying a generic job description. For example:

- Reconciled daily branch vouchers and supported customer KYC updates accurately.
- Built responsive React forms and reduced page load bottlenecks on client web tools.
- Coordinated field training logistics across five rural municipalities with local partners.

### 4. Education and Professional Training
Start with your highest completed degree, naming the university or board, institution, graduation year, and division or CGPA if strong. Add relevant short trainings—such as accounting packages, clinical workshops, AutoCAD, or coding bootcamps—in a separate concise list.

### 5. Skills, Languages, and Referees
Group skills sensibly into Technical Tools, Domain Skills, and Languages (such as Nepali, English, and regional languages). Keep referees concise: either list two professional referees with their permission or note that references are available on request unless the vacancy explicitly asks for referee contacts upfront.

## Adapting for Private Companies vs. Public & NGO Roles

Private IT and corporate companies look closely at measurable output, speed, and portfolio links. NGOs and INGOs look for project cycle familiarity, donor reporting accuracy, community mobilization, and safeguarding awareness. Meanwhile, institutional or Nepal Government Biodata (Loksewa style) formats often ask for permanent address details, citizenship district, guardian names, and notarized document checklists only when required by the notice.

## Quick Final Checklist Before Sending

- Save and send your file as a **PDF** named clearly (for example, \`Ramesh-Adhikari-Accountant-CV.pdf\`) unless the employer asks for a Word document.
- Proofread phone numbers, email spelling, and degree titles carefully.
- Remove inflated claims—recruiters verify previous employers and academic transcripts directly.

If you want a clean layout ready in minutes without wrestling with alignment issues, try our [free Resume Builder](/resume-builder) to switch between Classic, Modern Blue, Compact, and Nepali biodata styles and export straight to PDF or Word.`,
  },
  {
    slug: 'how-to-write-a-cover-letter-for-a-job-in-nepal',
    title: 'How to write a cover letter for a job in Nepal',
    excerpt:
      'Learn what Nepali hiring managers actually read in a cover letter or application email, with a flexible structure you can adapt for banks, NGOs, IT teams, and schools.',
    category: 'CV & Cover Letter',
    authorName: 'JobsGhar Team',
    body: `Many job listings in Nepal specifically request a "cover letter" or "letter of interest" alongside your CV. Yet applicants often either skip it altogether or paste a generic paragraph copied off the internet. A focused, half-page cover letter shows professionalism and immediately explains why you match the specific opening.

## When Do You Need a Cover Letter?

Always include one whenever a job notice mentions "application letter," "motivation letter," or "cover letter." Even when applying by email without a formal prompt, writing a short structured email body works as your cover letter and leaves a far better impression than writing only "Please find attached my CV."

## The Four-Part Structure That Works in Nepal

### 1. Clear Subject Line and Polite Opening
If sending by email, put the exact job title and location in the subject line, such as \`Application for Branch Operations Officer – Kathmandu\`. Address the letter politely to the Hiring Manager or Human Resources Department, naming the organization accurately.

### 2. Why You Are Writing and Where You Fit
In your first short paragraph, state the exact role you are applying for, where you saw the opening, and your strongest single qualification—such as your degree, license, or years of relevant experience.

### 3. Proof of Relevant Experience (One to Two Short Paragraphs)
Pick two specific achievements or responsibilities from your past work, internship, or academic project that directly mirror what the job requires. Hiring managers value concrete facts over vague adjectives like "hardworking" or "dynamic."

- **For a banking role:** Mention customer handling accuracy, voucher reconciliation, or credit documentation review.
- **For an NGO/INGO role:** Highlight field coordination, survey monitoring, report writing, or working with local palikas.
- **For an IT role:** Share a real application you built, bug-fixing experience, or link to live work.
- **For a teaching position:** Mention grade levels taught, subject pass consistency, or lab preparation experience.

### 4. Respectful Closing and Availability
Close politely by thanking the reviewer, confirming that your updated CV and supporting credentials are attached, and noting when you are available for an interview. Sign with your full name and phone number.

## Practical Sample Outline You Can Adapt

"Dear Hiring Manager,

I am writing to apply for the position of [Job Title] at [Company Name] in [District]. With [X years of experience / a Bachelor's degree in ...] and hands-on work in [key skill area], I am eager to contribute reliably to your team.

In my recent role at [Previous Organization], I managed [specific responsibility] and supported [specific outcome or deliverable]. Working closely with colleagues and clients helped me strengthen my accuracy, time management, and bilingual Nepali-English communication.

I have enclosed my CV for your review and would welcome the opportunity to discuss how my background aligns with your team's needs. Thank you for your time and consideration.

Sincerely,
[Your Full Name]
[Phone Number]"

## Common Mistakes to Avoid

- **Sending the wrong company name:** Double-check every line before attaching or submitting if you reuse a draft.
- **Writing more than one page:** Keep the letter concise—around 200 to 320 words is ideal.
- **Repeating your entire CV word for word:** Highlight the top two or three connections to the job instead of copying every bullet point.

Pair your letter with an organized CV using the [JobsGhar Resume Builder](/resume-builder), and explore reviewed openings across Nepal on our [Jobs page](/jobs).`,
  },
  {
    slug: 'how-to-find-and-read-tender-notices-in-nepal-egp-basics',
    title: 'How to find and read tender notices in Nepal (e-GP basics)',
    excerpt:
      'A straightforward introduction for Nepali contractors, suppliers, and consulting firms on understanding public tender notices, key terms, AD/BS deadlines, and e-GP checks.',
    category: 'Tenders & e-GP',
    authorName: 'JobsGhar Team',
    body: `Government ministries, provincial offices, local municipalities, hospitals, and public corporations publish thousands of procurement notices across Nepal each year. Whether you run a construction company, supply medical or IT equipment, or lead a consulting firm, learning how to read tender notices carefully saves time and prevents costly disqualifications.

## Where Public Tenders Are Published in Nepal

Under Nepal's public procurement practices, national and local public entities publish Invitation for Bids (IFB), Sealed Quotations (SQ), and Requests for Expression of Interest (EOI) through national newspapers and the official Public Procurement Monitoring Office (PPMO) Electronic Government Procurement (e-GP) portal at **bolpatra.gov.np**.

On [JobsGhar Tenders](/tenders), notices are organized by sector and district with both **AD and Bikram Sambat (BS)** dates side by side, linking directly to the official notice source so your bidding team can track closing windows quickly.

## Key Terms Inside a Tender Notice

### 1. Contract Identification / IFB Number
Every formal tender carries a unique notice or contract ID (for example, \`NCB/083-84/12\`). Always record this exact reference number when purchasing bid documents, asking clarification questions, or preparing your bid security bank guarantee.

### 2. Procurement Method (NCB, ICB, SQ, EOI/RFP)
- **NCB (National Competitive Bidding):** Open to eligible Nepali firms meeting qualification thresholds.
- **Sealed Quotation (SQ):** Smaller-value works, goods, or services with shorter notice periods.
- **EOI / RFP:** Used primarily for consulting services, feasibility studies, audits, and technical advisory contracts.

### 3. Published Date vs. Last Date of Submission (Deadline)
Pay strict attention to both the date **and exact hour** of deadline closing. In Nepal, notices frequently print dates in Bikram Sambat (BS) inside newspapers while online portals also display Gregorian (AD) timestamps. Missing a cutoff by even a few minutes locks electronic submission on e-GP systems.

### 4. Bid Document Fee & Bid Security (Earnest Money)
Most notices specify a non-refundable document purchase fee and a Bid Security (Bank Guarantee or cash deposit voucher) valid for a stated number of days beyond bid opening. Verify the beneficiary office name, amount, and validity period carefully with your issuing bank.

## Typical Eligibility Checklist Before Preparing a Bid

Before investing staff hours into pricing a BOQ or technical proposal, check the notice and full bidding document for baseline criteria:

1. Valid firm or company registration in Nepal, PAN/VAT registration, and current fiscal year Tax Clearance Certificate.
2. Specific sector license where required (such as civil contractor classification or electrical license).
3. Minimum annual turnover or similar-project completion experience certificates.
4. Manufacturer Authorization Form (MAF) and quality certifications (such as ISO/CE) when supplying medical or IT equipment.
5. Joint Venture (JV) limits, if you plan to partner with another Nepali firm.

## Tips to Avoid Common Submission Errors

- **Do not wait until the final hour:** Slow connections, bank voucher confirmation delays, or large PDF uploads can stall last-minute e-GP submissions.
- **Read pre-bid meeting dates:** Pre-bid meetings and site visits clarify ambiguous specifications before deadlines close.
- **Check addenda and corrigenda:** Procuring offices occasionally publish deadline extensions or technical corrections after the initial notice date. Always confirm the latest status on the official issuing portal before submitting.

Start tracking active sector notices on [JobsGhar Tenders](/tenders) or filter by specific industries such as [Construction & Infrastructure](/tenders/sector/construction-infrastructure).`,
  },
  {
    slug: 'common-interview-questions-and-how-to-answer-them',
    title: 'Common interview questions and how to answer them',
    excerpt:
      'Prepare confident, honest answers for interviews in Nepal—from "Tell us about yourself" to salary questions—with simple frameworks that work for freshers and experienced staff.',
    category: 'Interview Tips',
    authorName: 'JobsGhar Team',
    body: `Getting invited to an interview means your CV already passed the first hurdle. In Nepal, interviews—whether in person in Kathmandu or Pokhara, or over Zoom/Google Meet—usually focus on three practical questions: Can you do the work, will you work well with the team, and are you genuinely interested in staying?

Preparing calm, honest answers to common questions removes guesswork and helps you speak clearly even if you feel nervous.

## 1. "Tell us about yourself."

Avoid reciting your childhood history or repeating every line of your CV. Use a simple **Present – Past – Future** structure lasting about 60 to 90 seconds:

- **Present:** Your current role, recent degree, or core specialization.
- **Past:** One or two relevant highlights from work, internships, or major projects.
- **Future:** Why this specific role and organization caught your interest.

## 2. "Why do you want to work with our organization?"

Employers want to know you actually researched them rather than applying blindly. Before the interview, spend ten minutes reading the company's website, products, recent programs, or branch presence. Mention one real detail—such as a service they offer in Nepal, their engineering focus, or their community work—and connect it to your skills.

## 3. "What are your biggest strengths—and an area you are improving?"

For your strength, pick one quality directly tied to the job and back it up with a brief example (for instance, accuracy with financial spreadsheets, calm patient communication, or debugging React state issues).

When asked about a weakness or improvement area, never say "I have no weaknesses" or disguise a boast as a flaw. Choose a genuine, non-fatal skill you are actively strengthening—such as public speaking in large groups or learning an advanced software tool—and mention the concrete steps you are taking to improve.

## 4. "Tell us about a challenge you solved."

For behavioral questions, rely on the straightforward **Situation – Action – Result** pattern:

1. Briefly explain the problem or tight deadline.
2. Describe the exact action **you** took (say "I" rather than only "we").
3. Share the outcome honestly, even if the main lesson was what you would do differently next time.

## 5. "What are your salary expectations?"

This question often makes Nepali candidates uncomfortable, especially early in their careers. First, review similar openings listed on [JobsGhar](/jobs) to understand general ranges in your sector and district. When asked, answer politely with a realistic range based on your experience and the role's responsibilities, and add that you are open to discussing the full package once you understand the scope.

## Practical Etiquette That Builds Immediate Trust

- Arrive 10 to 15 minutes early for in-person interviews; test your microphone, camera, and internet five minutes before online calls.
- Bring two clean printed copies of your CV and photocopies of key academic or registration documents in a neat folder for in-person interviews.
- Prepare two thoughtful questions to ask at the end, such as asking what success looks like in the first three months or how the team collaborates day to day.
- Send a brief, polite thank-you note after the interview if you already have the recruiter's official contact.

Before your next application, polish your resume with our [free Resume Builder](/resume-builder) and browse current openings on [JobsGhar](/jobs).`,
  },
  {
    slug: 'how-to-spot-fake-job-offers-and-stay-safe',
    title: 'How to spot fake job offers and stay safe',
    excerpt:
      'Protect yourself from recruitment scams in Nepal. Learn the clearest warning signs of fake job ads, upfront fee traps, and phishing links, plus quick verification habits.',
    category: 'Job Search Safety',
    authorName: 'JobsGhar Team',
    body: `Looking for a good job takes patience and hope—and unfortunately, scammers sometimes target job seekers with fake vacancies on social media, messaging apps, or lookalike websites. Knowing the standard red flags helps you protect your money, your identity documents, and your peace of mind while applying across Nepal.

## Warning Sign #1: Asking Money for Application Forms, Interviews, or "Security Deposits"

Legitimate employers in Nepal do not ask candidates to transfer money via mobile wallets (eSewa, Khalti, bank QR) to attend an interview, receive an appointment letter, buy a company laptop upfront, or pay a "training guarantee fee."

If anyone tells you to pay a deposit before starting work—even if they promise it is refundable with your first salary—treat it as a major warning sign and walk away.

## Warning Sign #2: Unrealistic Pay for Minimal Effort

Be extra cautious of messages promising extremely high daily or monthly earnings for vague tasks such as "liking videos," "home data entry without skills," or "guaranteed high-salary overseas placement overnight." Compare the offered compensation and required qualifications against normal market listings in your field and district.

## Warning Sign #3: Unofficial Contacts and Lookalike Links

Scammers often impersonate well-known banks, telecom firms, NGOs, or foreign employers. Check the details carefully:

- Does the application link actually belong to the company's real website domain, or is it a strange shortened URL or misspelled lookalike?
- Are official instructions coming from verifiable company channels, or only from anonymous WhatsApp/Telegram messages pressuring you to act "within 1 hour"?
- Does the notice contain sloppy contradictions—such as naming one company in the title and another in the body?

## Warning Sign #4: Asking for Sensitive Documents Too Early

Before a verified interview or formal offer, never send high-resolution scans of your **citizenship card, passport, bank PIN, OTP codes, or blank signed checks**. During initial shortlisting, employers normally only need your **CV** and, when relevant, public portfolio links or license numbers. Only share official identity copies after confirming the employer's authenticity and physical office or official domain.

## How to Verify a Job Listing in 3 Minutes

1. **Search the company independently:** Look up the organization's official website and official phone number separately—do not rely only on phone numbers inside a forwarded social post.
2. **Check official careers pages:** Many Nepali banks, NGOs, and IT firms list active openings directly on their own domain's Careers or Vacancy section.
3. **Verify foreign employment claims carefully:** If an offer involves overseas employment, cross-check through official government channels and licensed channels rather than unverified social media agents.
4. **Trust your instincts:** Legitimate recruiters answer reasonable questions transparently and never rush you into secret payments.

## How JobsGhar Reviews Submissions

At JobsGhar, every employer job submitted through our free public form is held in a pending queue and reviewed by our team before going live. We do not charge job seekers any fees to browse vacancies, read tenders, or build a CV. If you ever spot a suspicious job link on our site, please report it right away via our [Contact page](/contact) so we can investigate and remove it promptly.`,
  },
];
