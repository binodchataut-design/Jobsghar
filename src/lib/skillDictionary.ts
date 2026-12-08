export type SkillGroup =
  | 'accounting-finance'
  | 'banking'
  | 'it'
  | 'office-admin'
  | 'health'
  | 'teaching'
  | 'ngo'
  | 'engineering'
  | 'sales-marketing'
  | 'driving-trades'
  | 'government'
  | 'languages';

export interface SkillEntry {
  id: string;
  label: string;
  group: SkillGroup;
  aliases: string[];
}

/**
 * Curated Nepal job-market skill & term dictionary (~300 entries) with
 * English synonyms and common Nepali (Devanagari) equivalents.
 * Pure data module — no browser APIs.
 */
export const SKILL_DICTIONARY: SkillEntry[] = [
  // ===================== ACCOUNTING & FINANCE =====================
  { id: 'accounting', label: 'Accounting', group: 'accounting-finance', aliases: ['accountant', 'accounting', 'accounts', 'accountancy', 'लेखा', 'लेखापाल'] },
  { id: 'tally', label: 'Tally', group: 'accounting-finance', aliases: ['tally', 'tally prime', 'tally erp', 'tally erp 9', 'tally erp9', 'ट्याली'] },
  { id: 'quickbooks', label: 'QuickBooks', group: 'accounting-finance', aliases: ['quickbooks', 'quick books'] },
  { id: 'vat', label: 'VAT', group: 'accounting-finance', aliases: ['vat', 'value added tax', 'vat return', 'vat filing', 'भ्याट', 'मूल्य अभिवृद्धि कर'] },
  { id: 'tds', label: 'TDS', group: 'accounting-finance', aliases: ['tds', 'e-tds', 'etds', 'tax deducted at source', 'अग्रिम कर'] },
  { id: 'ird', label: 'IRD Compliance', group: 'accounting-finance', aliases: ['ird', 'inland revenue', 'ird portal', 'tax clearance', 'आन्तरिक राजस्व'] },
  { id: 'nfrs', label: 'NFRS / NAS', group: 'accounting-finance', aliases: ['nfrs', 'nas', 'ifrs', 'nepal financial reporting standards'] },
  { id: 'audit', label: 'Audit', group: 'accounting-finance', aliases: ['audit', 'auditing', 'auditor', 'internal audit', 'statutory audit', 'external audit', 'लेखापरीक्षण', 'लेखापरीक्षक'] },
  { id: 'payroll', label: 'Payroll', group: 'accounting-finance', aliases: ['payroll', 'salary sheet', 'ssf', 'cit', 'provident fund', 'तलब', 'पारिश्रमिक'] },
  { id: 'bookkeeping', label: 'Bookkeeping', group: 'accounting-finance', aliases: ['bookkeeping', 'book keeping', 'ledger', 'voucher', 'journal entry', 'भौचर', 'खातापाता'] },
  { id: 'financial-reporting', label: 'Financial Reporting', group: 'accounting-finance', aliases: ['financial reporting', 'financial statements', 'balance sheet', 'p&l', 'profit and loss', 'cash flow', 'वित्तीय प्रतिवेदन'] },
  { id: 'reconciliation', label: 'Bank Reconciliation', group: 'accounting-finance', aliases: ['reconciliation', 'bank reconciliation', 'brs', 'account reconciliation'] },
  { id: 'accounts-payable', label: 'Accounts Payable', group: 'accounting-finance', aliases: ['accounts payable', 'payable', 'vendor payment', 'billing'] },
  { id: 'accounts-receivable', label: 'Accounts Receivable', group: 'accounting-finance', aliases: ['accounts receivable', 'receivable', 'invoicing', 'credit control'] },
  { id: 'taxation', label: 'Taxation', group: 'accounting-finance', aliases: ['tax', 'taxation', 'income tax', 'tax filing', 'tax compliance', 'कर', 'आयकर'] },
  { id: 'budgeting', label: 'Budgeting', group: 'accounting-finance', aliases: ['budget', 'budgeting', 'budget control', 'forecasting', 'बजेट'] },
  { id: 'cost-accounting', label: 'Cost Accounting', group: 'accounting-finance', aliases: ['cost accounting', 'costing', 'variance analysis', 'inventory valuation'] },
  { id: 'financial-analysis', label: 'Financial Analysis', group: 'accounting-finance', aliases: ['financial analysis', 'financial analyst', 'ratio analysis', 'financial modeling', 'वित्तीय विश्लेषण'] },
  { id: 'sap-fico', label: 'SAP / ERP', group: 'accounting-finance', aliases: ['sap', 'sap fico', 'erp', 'swastik', 'finpro', 'peachtree', 'busy accounting'] },
  { id: 'petty-cash', label: 'Cash Management', group: 'accounting-finance', aliases: ['petty cash', 'cash handling', 'cashier', 'cash management', 'नगद'] },
  { id: 'ca-acca', label: 'CA / ACCA', group: 'accounting-finance', aliases: ['chartered accountant', 'acca', 'ican', 'cap ii', 'cap iii', 'semi qualified ca'] },
  { id: 'treasury', label: 'Treasury', group: 'accounting-finance', aliases: ['treasury', 'fund management', 'liquidity management'] },
  { id: 'insurance', label: 'Insurance', group: 'accounting-finance', aliases: ['insurance', 'underwriting', 'claims processing', 'bancassurance', 'बीमा'] },
  { id: 'stock-audit', label: 'Inventory & Stock Audit', group: 'accounting-finance', aliases: ['stock audit', 'physical verification', 'fixed asset', 'depreciation'] },

  // ===================== BANKING =====================
  { id: 'banking', label: 'Banking Operations', group: 'banking', aliases: ['banking', 'banker', 'branch operations', 'branch manager', 'operations officer', 'बैंक', 'बैंकिङ'] },
  { id: 'kyc', label: 'KYC', group: 'banking', aliases: ['kyc', 'know your customer', 'cdd', 'edd', 'customer due diligence'] },
  { id: 'aml', label: 'AML / CFT', group: 'banking', aliases: ['aml', 'cft', 'anti money laundering', 'aml/cft', 'fiu', 'suspicious transaction'] },
  { id: 'credit-analysis', label: 'Credit Analysis', group: 'banking', aliases: ['credit analysis', 'credit appraisal', 'credit officer', 'loan appraisal', 'credit risk', 'कर्जा विश्लेषण', 'कर्जा'] },
  { id: 'nrb', label: 'NRB Directives', group: 'banking', aliases: ['nrb', 'nepal rastra bank', 'nrb directives', 'unified directives', 'नेपाल राष्ट्र बैंक'] },
  { id: 'remittance', label: 'Remittance', group: 'banking', aliases: ['remittance', 'remit', 'ime', 'western union', 'swift', 'रेमिट्यान्स', 'विप्रेषण'] },
  { id: 'trade-finance', label: 'Trade Finance / LC', group: 'banking', aliases: ['trade finance', 'letter of credit', 'bank guarantee', 'import export', 'lc operations'] },
  { id: 'core-banking', label: 'Core Banking (CBS)', group: 'banking', aliases: ['core banking', 'cbs', 'pumori', 'finacle', 't24', 'temenos', 'globus'] },
  { id: 'teller-csd', label: 'Teller / CSD', group: 'banking', aliases: ['teller', 'csd', 'customer service desk', 'account opening', 'cheque clearing', 'ecc', 'ips', 'connectips'] },
  { id: 'microfinance', label: 'Microfinance', group: 'banking', aliases: ['microfinance', 'laghubitta', 'cooperative', 'sahakari', 'लघुवित्त', 'सहकारी'] },
  { id: 'loan-recovery', label: 'Loan Recovery', group: 'banking', aliases: ['loan recovery', 'recovery officer', 'npl', 'debt collection', 'collateral valuation'] },
  { id: 'relationship-mgmt', label: 'Relationship Management', group: 'banking', aliases: ['relationship manager', 'relationship officer', 'client acquisition', 'deposit mobilization'] },
  { id: 'risk-compliance', label: 'Risk & Compliance', group: 'banking', aliases: ['risk management', 'compliance officer', 'operational risk', 'regulatory compliance'] },
  { id: 'digital-banking', label: 'Digital Banking', group: 'banking', aliases: ['digital banking', 'mobile banking', 'e-banking', 'qr payment', 'fonepay', 'esewa', 'khalti', 'card operations'] },
  { id: 'sme-banking', label: 'SME Banking', group: 'banking', aliases: ['sme banking', 'sme loan', 'corporate banking', 'retail banking'] },

  // ===================== IT & SOFTWARE =====================
  { id: 'react', label: 'React', group: 'it', aliases: ['react', 'reactjs', 'react.js', 'react js'] },
  { id: 'nextjs', label: 'Next.js', group: 'it', aliases: ['nextjs', 'next.js', 'next js'] },
  { id: 'typescript', label: 'TypeScript', group: 'it', aliases: ['typescript', 'ts'] },
  { id: 'javascript', label: 'JavaScript', group: 'it', aliases: ['javascript', 'js', 'es6', 'ecmascript'] },
  { id: 'nodejs', label: 'Node.js', group: 'it', aliases: ['node', 'nodejs', 'node.js', 'node js', 'express', 'expressjs', 'nestjs'] },
  { id: 'python', label: 'Python', group: 'it', aliases: ['python', 'django', 'flask', 'fastapi'] },
  { id: 'java', label: 'Java', group: 'it', aliases: ['java', 'spring', 'spring boot', 'springboot', 'j2ee'] },
  { id: 'php', label: 'PHP', group: 'it', aliases: ['php', 'codeigniter', 'symfony'] },
  { id: 'laravel', label: 'Laravel', group: 'it', aliases: ['laravel'] },
  { id: 'dotnet', label: 'C# / .NET', group: 'it', aliases: ['c#', 'csharp', '.net', 'dotnet', 'asp.net', 'asp.net core'] },
  { id: 'sql', label: 'SQL', group: 'it', aliases: ['sql', 'pl/sql', 'tsql', 'rdbms', 'database', 'डेटाबेस'] },
  { id: 'postgresql', label: 'PostgreSQL', group: 'it', aliases: ['postgresql', 'postgres'] },
  { id: 'mysql', label: 'MySQL', group: 'it', aliases: ['mysql', 'mariadb'] },
  { id: 'mongodb', label: 'MongoDB', group: 'it', aliases: ['mongodb', 'mongo', 'nosql'] },
  { id: 'firebase', label: 'Firebase', group: 'it', aliases: ['firebase', 'firestore'] },
  { id: 'html-css', label: 'HTML / CSS', group: 'it', aliases: ['html', 'html5', 'css', 'css3', 'sass', 'scss', 'bootstrap'] },
  { id: 'tailwind', label: 'Tailwind CSS', group: 'it', aliases: ['tailwind', 'tailwindcss', 'tailwind css'] },
  { id: 'vue', label: 'Vue.js', group: 'it', aliases: ['vue', 'vuejs', 'vue.js', 'nuxt'] },
  { id: 'angular', label: 'Angular', group: 'it', aliases: ['angular', 'angularjs'] },
  { id: 'flutter', label: 'Flutter', group: 'it', aliases: ['flutter', 'dart'] },
  { id: 'react-native', label: 'React Native', group: 'it', aliases: ['react native', 'react-native'] },
  { id: 'android', label: 'Android', group: 'it', aliases: ['android', 'kotlin', 'android studio'] },
  { id: 'ios', label: 'iOS / Swift', group: 'it', aliases: ['ios', 'swift', 'xcode'] },
  { id: 'git', label: 'Git', group: 'it', aliases: ['git', 'github', 'gitlab', 'bitbucket', 'version control'] },
  { id: 'rest-api', label: 'REST API', group: 'it', aliases: ['rest', 'rest api', 'restful', 'api integration', 'graphql', 'microservices'] },
  { id: 'aws', label: 'AWS / Cloud', group: 'it', aliases: ['aws', 'amazon web services', 'azure', 'gcp', 'google cloud', 'cloud computing'] },
  { id: 'docker', label: 'Docker / DevOps', group: 'it', aliases: ['docker', 'kubernetes', 'k8s', 'ci/cd', 'devops', 'jenkins', 'terraform'] },
  { id: 'linux', label: 'Linux', group: 'it', aliases: ['linux', 'ubuntu', 'centos', 'bash', 'shell scripting', 'system administration'] },
  { id: 'networking', label: 'Networking', group: 'it', aliases: ['networking', 'network', 'ccna', 'ccnp', 'routing', 'switching', 'mikrotik', 'cisco', 'firewall', 'lan/wan', 'tcp/ip', 'नेटवर्किङ'] },
  { id: 'cybersecurity', label: 'Cybersecurity', group: 'it', aliases: ['cybersecurity', 'cyber security', 'information security', 'infosec', 'penetration testing', 'vapt', 'soc'] },
  { id: 'qa-testing', label: 'QA / Testing', group: 'it', aliases: ['qa', 'quality assurance', 'software testing', 'manual testing', 'automation testing', 'selenium', 'cypress', 'playwright', 'jest'] },
  { id: 'ui-ux', label: 'UI/UX Design', group: 'it', aliases: ['ui/ux', 'ui ux', 'ux design', 'ui design', 'figma', 'adobe xd', 'wireframing', 'prototyping'] },
  { id: 'graphic-design', label: 'Graphic Design', group: 'it', aliases: ['graphic design', 'graphic designer', 'photoshop', 'illustrator', 'indesign', 'canva', 'coreldraw', 'after effects', 'premiere pro', 'video editing'] },
  { id: 'wordpress', label: 'WordPress', group: 'it', aliases: ['wordpress', 'woocommerce', 'cms', 'shopify'] },
  { id: 'seo', label: 'SEO', group: 'it', aliases: ['seo', 'search engine optimization', 'sem', 'google search console', 'ahrefs', 'semrush'] },
  { id: 'data-analysis', label: 'Data Analysis / BI', group: 'it', aliases: ['data analysis', 'data analyst', 'power bi', 'powerbi', 'tableau', 'data visualization', 'pandas', 'numpy'] },
  { id: 'ml-ai', label: 'Machine Learning', group: 'it', aliases: ['machine learning', 'deep learning', 'data science', 'nlp', 'tensorflow', 'pytorch'] },
  { id: 'it-support', label: 'IT Support', group: 'it', aliases: ['it support', 'helpdesk', 'help desk', 'technical support', 'hardware troubleshooting', 'desktop support', 'cctv', 'printer repair', 'कम्प्युटर'] },
  { id: 'software-dev', label: 'Software Development', group: 'it', aliases: ['software engineer', 'software developer', 'full stack', 'full-stack', 'fullstack', 'backend', 'frontend', 'web developer', 'web development', 'सफ्टवेयर', 'वेब'] },
  { id: 'agile', label: 'Agile / Scrum', group: 'it', aliases: ['agile', 'scrum', 'jira', 'kanban', 'sprint'] },

  // ===================== OFFICE & ADMIN =====================
  { id: 'ms-excel', label: 'MS Excel', group: 'office-admin', aliases: ['excel', 'ms excel', 'microsoft excel', 'ms-excel', 'vlookup', 'pivot table', 'spreadsheet', 'एक्सेल'] },
  { id: 'ms-word', label: 'MS Word', group: 'office-admin', aliases: ['ms word', 'microsoft word', 'ms-word', 'word processing'] },
  { id: 'ms-powerpoint', label: 'MS PowerPoint', group: 'office-admin', aliases: ['powerpoint', 'ms powerpoint', 'microsoft powerpoint', 'presentation'] },
  { id: 'ms-office', label: 'MS Office', group: 'office-admin', aliases: ['ms office', 'microsoft office', 'ms-office', 'office package', 'basic computer', 'कम्प्युटर ज्ञान'] },
  { id: 'google-workspace', label: 'Google Workspace', group: 'office-admin', aliases: ['google workspace', 'google sheets', 'google docs', 'google drive', 'g suite'] },
  { id: 'data-entry', label: 'Data Entry', group: 'office-admin', aliases: ['data entry', 'data operator', 'computer operator', 'डाटा इन्ट्री', 'कम्प्युटर अपरेटर'] },
  { id: 'english-typing', label: 'English Typing', group: 'office-admin', aliases: ['english typing', 'typing speed', 'wpm', 'टाइपिङ'] },
  { id: 'nepali-typing', label: 'Nepali Typing', group: 'office-admin', aliases: ['nepali typing', 'preeti', 'unicode', 'devanagari typing', 'नेपाली टाइपिङ', 'प्रिती', 'युनिकोड'] },
  { id: 'office-admin', label: 'Office Administration', group: 'office-admin', aliases: ['administration', 'admin officer', 'office admin', 'administrative', 'office assistant', 'office management', 'प्रशासन', 'कार्यालय'] },
  { id: 'reception', label: 'Reception / Front Desk', group: 'office-admin', aliases: ['reception', 'receptionist', 'front desk', 'front office', 'switchboard', 'visitor management'] },
  { id: 'record-keeping', label: 'Record Keeping', group: 'office-admin', aliases: ['record keeping', 'filing', 'documentation', 'archiving', 'correspondence', 'minute writing', 'दस्तावेज'] },
  { id: 'hr', label: 'Human Resources (HR)', group: 'office-admin', aliases: ['human resource', 'human resources', 'hr', 'hrm', 'recruitment', 'talent acquisition', 'onboarding', 'employee relations', 'labor act', 'मानव संसाधन'] },
  { id: 'procurement', label: 'Procurement', group: 'office-admin', aliases: ['procurement', 'purchasing', 'vendor management', 'quotation', 'tender', 'bidding', 'खरिद', 'बोलपत्र'] },
  { id: 'inventory', label: 'Inventory / Store', group: 'office-admin', aliases: ['inventory', 'storekeeper', 'store keeping', 'warehouse', 'stock management', 'भण्डार'] },
  { id: 'logistics', label: 'Logistics / Supply Chain', group: 'office-admin', aliases: ['logistics', 'supply chain', 'fleet management', 'dispatch', 'customs clearance', 'import export'] },
  { id: 'communication', label: 'Communication', group: 'office-admin', aliases: ['communication skills', 'interpersonal', 'email writing', 'report writing', 'संचार'] },
  { id: 'customer-service', label: 'Customer Service', group: 'office-admin', aliases: ['customer service', 'customer support', 'client support', 'call center', 'helpdesk', 'ग्राहक सेवा'] },
  { id: 'legal', label: 'Legal / Law', group: 'office-admin', aliases: ['legal', 'lawyer', 'advocate', 'corporate law', 'contract drafting', 'company registrar', 'ocr', 'कानुन'] },

  // ===================== HEALTH & MEDICAL =====================
  { id: 'nursing', label: 'Nursing', group: 'health', aliases: ['nursing', 'nurse', 'staff nurse', 'pcl nursing', 'bsc nursing', 'anm', 'nnc', 'नर्सिङ', 'नर्स'] },
  { id: 'patient-care', label: 'Patient Care', group: 'health', aliases: ['patient care', 'clinical care', 'bedside care', 'vital signs', 'triage', 'बिरामी सेवा'] },
  { id: 'icu-emergency', label: 'ICU / Emergency Care', group: 'health', aliases: ['icu', 'nicu', 'picu', 'emergency', 'ot', 'operation theater', 'critical care'] },
  { id: 'pharmacy', label: 'Pharmacy', group: 'health', aliases: ['pharmacy', 'pharmacist', 'b.pharm', 'd.pharm', 'dispensing', 'npc', 'dda', 'फार्मेसी'] },
  { id: 'lab-tech', label: 'Medical Lab', group: 'health', aliases: ['lab technician', 'lab assistant', 'cmlt', 'bmlt', 'pathology', 'hematology', 'biochemistry', 'microbiology', 'phlebotomy', 'nhpc', 'प्रयोगशाला'] },
  { id: 'public-health', label: 'Public Health', group: 'health', aliases: ['public health', 'bph', 'mph', 'epidemiology', 'community health', 'hmis', 'dhis2', 'जनस्वास्थ्य'] },
  { id: 'medical-officer', label: 'Medical Officer / MBBS', group: 'health', aliases: ['medical officer', 'mbbs', 'doctor', 'nmc', 'physician', 'opd', 'चिकित्सक'] },
  { id: 'ha-cma', label: 'HA / CMA', group: 'health', aliases: ['health assistant', 'cma', 'ahw', 'auxiliary health worker', 'स्वास्थ्य सहायक'] },
  { id: 'radiology', label: 'Radiology / Imaging', group: 'health', aliases: ['radiology', 'radiographer', 'x-ray', 'ultrasound', 'ct scan', 'mri'] },
  { id: 'physiotherapy', label: 'Physiotherapy', group: 'health', aliases: ['physiotherapy', 'physiotherapist', 'rehabilitation', 'bpt'] },
  { id: 'dental', label: 'Dental Care', group: 'health', aliases: ['dental', 'dentist', 'bds', 'dental hygienist'] },
  { id: 'eye-care', label: 'Ophthalmology / Optometry', group: 'health', aliases: ['ophthalmology', 'optometry', 'ophthalmic assistant', 'eye care'] },
  { id: 'maternal-health', label: 'Maternal & Child Health', group: 'health', aliases: ['maternal health', 'mnch', 'midwifery', 'sba', 'immunization', 'nutrition', 'मातृ शिशु'] },
  { id: 'infection-control', label: 'Infection Control', group: 'health', aliases: ['infection control', 'sterilization', 'biomedical waste', 'hospital safety'] },
  { id: 'medical-rep', label: 'Medical Representative', group: 'health', aliases: ['medical representative', 'mr', 'pharma sales', 'pharmaceutical marketing'] },

  // ===================== TEACHING & EDUCATION =====================
  { id: 'teaching', label: 'Teaching', group: 'teaching', aliases: ['teaching', 'teacher', 'lecturer', 'instructor', 'faculty', 'educator', 'शिक्षण', 'शिक्षक'] },
  { id: 'lesson-planning', label: 'Lesson Planning', group: 'teaching', aliases: ['lesson planning', 'lesson plan', 'teaching plan', 'पाठ योजना'] },
  { id: 'classroom-mgmt', label: 'Classroom Management', group: 'teaching', aliases: ['classroom management', 'student discipline', 'class management', 'कक्षा व्यवस्थापन'] },
  { id: 'curriculum', label: 'Curriculum Development', group: 'teaching', aliases: ['curriculum', 'syllabus', 'instructional design', 'पाठ्यक्रम'] },
  { id: 'assessment', label: 'Student Assessment', group: 'teaching', aliases: ['student assessment', 'grading', 'exam preparation', 'question paper', 'evaluation', 'मूल्यांकन'] },
  { id: 'montessori-ecd', label: 'Montessori / ECD', group: 'teaching', aliases: ['montessori', 'ecd', 'early childhood', 'kindergarten', 'pre-primary', 'preschool'] },
  { id: 'math-teaching', label: 'Mathematics Teaching', group: 'teaching', aliases: ['math teacher', 'mathematics teacher', 'optional math', 'गणित शिक्षक'] },
  { id: 'science-teaching', label: 'Science Teaching', group: 'teaching', aliases: ['science teacher', 'physics teacher', 'chemistry teacher', 'biology teacher', 'विज्ञान शिक्षक'] },
  { id: 'english-teaching', label: 'English Teaching / IELTS', group: 'teaching', aliases: ['english teacher', 'ielts', 'pte', 'toefl', 'tesol', 'tefl', 'अंग्रेजी शिक्षक'] },
  { id: 'academic-coord', label: 'Academic Coordination', group: 'teaching', aliases: ['academic coordinator', 'principal', 'vice principal', 'head of department', 'hod', 'school administration'] },
  { id: 'counseling', label: 'Student Counseling', group: 'teaching', aliases: ['counseling', 'counselor', 'education counselor', 'abroad study', 'psychosocial counseling', 'परामर्श'] },

  // ===================== NGO / INGO / DEVELOPMENT =====================
  { id: 'meal', label: 'MEAL / M&E', group: 'ngo', aliases: ['meal', 'm&e', 'monitoring and evaluation', 'monitoring & evaluation', 'data quality', 'अनुगमन', 'मूल्यांकन'] },
  { id: 'proposal-writing', label: 'Proposal Writing', group: 'ngo', aliases: ['proposal writing', 'grant writing', 'concept note', 'fundraising', 'प्रस्ताव लेखन'] },
  { id: 'donor-reporting', label: 'Donor Reporting', group: 'ngo', aliases: ['donor reporting', 'donor compliance', 'usaid', 'ukaid', 'fcdo', 'eu', 'unicef', 'undp', 'dfid', 'प्रतिवेदन'] },
  { id: 'gesi', label: 'GESI', group: 'ngo', aliases: ['gesi', 'gedsi', 'gender equality', 'social inclusion', 'women empowerment', 'समावेशीकरण'] },
  { id: 'project-mgmt', label: 'Project Management', group: 'ngo', aliases: ['project management', 'project manager', 'project coordinator', 'project officer', 'program officer', 'program manager', 'परियोजना व्यवस्थापन', 'परियोजना'] },
  { id: 'grant-mgmt', label: 'Grant & Sub-grant Management', group: 'ngo', aliases: ['grant management', 'sub-grant', 'partner management', 'budget monitoring'] },
  { id: 'community-mob', label: 'Community Mobilization', group: 'ngo', aliases: ['community mobilization', 'social mobilizer', 'field officer', 'field coordinator', 'community engagement', 'समुदाय परिचालन'] },
  { id: 'kobo-odk', label: 'KoboToolbox / ODK', group: 'ngo', aliases: ['kobotoolbox', 'kobo', 'odk', 'commcare', 'surveycto', 'mobile data collection'] },
  { id: 'spss-stata', label: 'SPSS / STATA / R', group: 'ngo', aliases: ['spss', 'stata', 'statistical analysis', 'quantitative research', 'qualitative research', 'baseline survey'] },
  { id: 'logframe', label: 'LogFrame / ToC', group: 'ngo', aliases: ['logframe', 'logical framework', 'theory of change', 'indicator tracking'] },
  { id: 'safeguarding', label: 'Safeguarding / Child Protection', group: 'ngo', aliases: ['safeguarding', 'child protection', 'psea', 'gbv', 'बाल संरक्षण'] },
  { id: 'wash', label: 'WASH', group: 'ngo', aliases: ['wash', 'water sanitation', 'hygiene promotion', 'खानेपानी'] },
  { id: 'livelihood', label: 'Livelihood / Agriculture', group: 'ngo', aliases: ['livelihood', 'agriculture', 'value chain', 'agribusiness', 'jt', 'jta', 'कृषि', 'जीविकोपार्जन'] },
  { id: 'drr', label: 'DRR / Climate Change', group: 'ngo', aliases: ['drr', 'disaster risk reduction', 'climate change', 'emergency response', 'humanitarian', 'विपद् व्यवस्थापन'] },
  { id: 'advocacy', label: 'Advocacy & Capacity Building', group: 'ngo', aliases: ['advocacy', 'capacity building', 'training facilitation', 'workshop facilitation', 'stakeholder coordination'] },

  // ===================== ENGINEERING & CONSTRUCTION =====================
  { id: 'autocad', label: 'AutoCAD', group: 'engineering', aliases: ['autocad', 'auto cad', 'cad', '2d/3d drafting'] },
  { id: 'civil-eng', label: 'Civil Engineering', group: 'engineering', aliases: ['civil engineer', 'civil engineering', 'sub engineer', 'overseer', 'सिभिल इन्जिनियर'] },
  { id: 'structural', label: 'Structural Design', group: 'engineering', aliases: ['structural design', 'etabs', 'sap2000', 'safe', 'staad pro', 'earthquake resistant'] },
  { id: 'site-supervision', label: 'Site Supervision', group: 'engineering', aliases: ['site supervision', 'site engineer', 'construction supervision', 'site management', 'साइट सुपरभिजन'] },
  { id: 'estimating-boq', label: 'Estimating & BOQ', group: 'engineering', aliases: ['estimating', 'estimation', 'costing', 'boq', 'bill of quantities', 'quantity surveyor', 'valuation', 'लागत अनुमान'] },
  { id: 'surveying', label: 'Surveying / Total Station', group: 'engineering', aliases: ['surveying', 'surveyor', 'total station', 'theodolite', 'auto level', 'land survey', 'नापी'] },
  { id: 'gis', label: 'GIS / ArcGIS / QGIS', group: 'engineering', aliases: ['gis', 'arcgis', 'qgis', 'remote sensing', 'mapping'] },
  { id: 'hydropower', label: 'Hydropower', group: 'engineering', aliases: ['hydropower', 'hydroelectric', 'tunneling', 'dam', 'penstock', 'जलविद्युत'] },
  { id: 'electrical-eng', label: 'Electrical Engineering', group: 'engineering', aliases: ['electrical engineer', 'electrical engineering', 'substation', 'transmission line', 'plc', 'scada', 'विद्युत'] },
  { id: 'mechanical-eng', label: 'Mechanical Engineering', group: 'engineering', aliases: ['mechanical engineer', 'mechanical engineering', 'hvac', 'solidworks', 'maintenance engineer'] },
  { id: 'architecture', label: 'Architecture / Revit', group: 'engineering', aliases: ['architect', 'architecture', 'revit', 'sketchup', '3ds max', 'lumion', 'interior design', 'bim'] },
  { id: 'ms-project', label: 'MS Project / Primavera', group: 'engineering', aliases: ['ms project', 'primavera', 'p6', 'construction scheduling', 'gantt'] },
  { id: 'qa-qc-civil', label: 'Construction QA/QC', group: 'engineering', aliases: ['qa/qc', 'material testing', 'concrete testing', 'hse', 'occupational safety'] },

  // ===================== SALES, MARKETING & HOSPITALITY =====================
  { id: 'sales', label: 'Sales', group: 'sales-marketing', aliases: ['sales', 'sales officer', 'sales executive', 'sales representative', 'b2b sales', 'b2c sales', 'field sales', 'target achievement', 'बिक्री'] },
  { id: 'fmcg-sales', label: 'FMCG / Distribution Sales', group: 'sales-marketing', aliases: ['fmcg', 'distribution', 'dealer management', 'territory sales', 'area sales manager', 'asm', 'tso'] },
  { id: 'business-dev', label: 'Business Development', group: 'sales-marketing', aliases: ['business development', 'bde', 'bdm', 'lead generation', 'client acquisition', 'negotiation'] },
  { id: 'marketing', label: 'Marketing', group: 'sales-marketing', aliases: ['marketing', 'marketing officer', 'marketing executive', 'brand management', 'market research', 'बजार व्यवस्थापन', 'मार्केटिङ'] },
  { id: 'digital-marketing', label: 'Digital Marketing', group: 'sales-marketing', aliases: ['digital marketing', 'online marketing', 'performance marketing', 'google ads', 'meta ads', 'facebook ads', 'ppc'] },
  { id: 'social-media', label: 'Social Media Management', group: 'sales-marketing', aliases: ['social media', 'smm', 'instagram', 'tiktok', 'facebook marketing', 'community management'] },
  { id: 'content-writing', label: 'Content Writing', group: 'sales-marketing', aliases: ['content writer', 'content writing', 'copywriting', 'copywriter', 'blog writing', 'script writing', 'लेखन'] },
  { id: 'crm', label: 'CRM', group: 'sales-marketing', aliases: ['crm', 'salesforce', 'hubspot', 'zoho crm', 'client retention'] },
  { id: 'hospitality', label: 'Hospitality / Hotel', group: 'sales-marketing', aliases: ['hospitality', 'hotel management', 'bhm', 'housekeeping', 'f&b', 'food and beverage', 'waiter', 'barista', 'होटल'] },
  { id: 'culinary', label: 'Culinary / Chef', group: 'sales-marketing', aliases: ['chef', 'cook', 'commis', 'kitchen', 'bakery', 'pastry', 'कुक'] },
  { id: 'tourism', label: 'Travel & Tourism', group: 'sales-marketing', aliases: ['travel', 'tourism', 'ticketing', 'gds', 'galileo', 'amadeus', 'trekking', 'tour operator', 'पर्यटन'] },
  { id: 'merchandising', label: 'Retail & Merchandising', group: 'sales-marketing', aliases: ['retail', 'merchandising', 'store manager', 'visual merchandising', 'pos'] },

  // ===================== DRIVING & TRADES =====================
  { id: 'two-wheeler-licence', label: '2-Wheeler Licence', group: 'driving-trades', aliases: ['two wheeler', 'two-wheeler', '2 wheeler', '2-wheeler', 'motorbike', 'scooter', 'bike license', 'bike licence', 'category a', 'मोटरसाइकल लाइसेन्स', 'लाइसेन्स'] },
  { id: 'four-wheeler-licence', label: '4-Wheeler Licence', group: 'driving-trades', aliases: ['four wheeler', 'four-wheeler', '4 wheeler', '4-wheeler', 'driving license', 'driving licence', 'category b', 'heavy vehicle', 'driver', 'सवारी चालक'] },
  { id: 'delivery', label: 'Delivery / Rider', group: 'driving-trades', aliases: ['delivery', 'rider', 'courier', 'dispatch rider', 'डिलिभरी'] },
  { id: 'electrician', label: 'Electrician / Technician', group: 'driving-trades', aliases: ['electrician', 'technician', 'wiring', 'solar technician', 'ac technician', 'plumber', 'इलेक्ट्रिसियन'] },
  { id: 'security', label: 'Security Services', group: 'driving-trades', aliases: ['security guard', 'security officer', 'सुरक्षा गार्ड'] },

  // ===================== GOVERNMENT & PUBLIC SERVICE =====================
  { id: 'lok-sewa', label: 'Lok Sewa / Public Service', group: 'government', aliases: ['lok sewa', 'loksewa', 'public service', 'psc', 'civil service', 'लोकसेवा', 'लोक सेवा', 'सार्वजनिक सेवा', 'सरकारी'] },
  { id: 'public-admin', label: 'Public Administration', group: 'government', aliases: ['public administration', 'governance', 'local government', 'palika', 'municipality', 'सार्वजनिक प्रशासन', 'स्थानीय तह'] },
  { id: 'gov-roles', label: 'Kharidar / Subba / Officer', group: 'government', aliases: ['kharidar', 'nayab subba', 'section officer', 'adhikrit', 'खरिदार', 'नायब सुब्बा', 'शाखा अधिकृत', 'अधिकृत'] },
  { id: 'public-procurement', label: 'Public Procurement Act', group: 'government', aliases: ['public procurement', 'ppmo', 'bolpatra', 'e-gp', 'सार्वजनिक खरिद'] },
  { id: 'constitution-law', label: 'Constitution & Admin Law', group: 'government', aliases: ['constitution of nepal', 'administrative law', 'civil service act', 'संविधान'] },

  // ===================== LANGUAGES =====================
  { id: 'lang-english', label: 'English', group: 'languages', aliases: ['english', 'अंग्रेजी'] },
  { id: 'lang-nepali', label: 'Nepali', group: 'languages', aliases: ['nepali', 'नेपाली'] },
  { id: 'lang-hindi', label: 'Hindi', group: 'languages', aliases: ['hindi', 'हिन्दी'] },
  { id: 'lang-maithili', label: 'Maithili', group: 'languages', aliases: ['maithili', 'मैथिली'] },
  { id: 'lang-bhojpuri', label: 'Bhojpuri', group: 'languages', aliases: ['bhojpuri', 'भोजपुरी'] },
  { id: 'lang-tharu', label: 'Tharu', group: 'languages', aliases: ['tharu', 'थारु'] },
  { id: 'lang-newari', label: 'Newari (Nepal Bhasa)', group: 'languages', aliases: ['newari', 'nepal bhasa', 'नेवारी'] },
  { id: 'lang-tamang', label: 'Tamang', group: 'languages', aliases: ['tamang', 'तामाङ'] },
  { id: 'lang-japanese', label: 'Japanese', group: 'languages', aliases: ['japanese', 'jlpt', 'जापानी'] },
  { id: 'lang-korean', label: 'Korean', group: 'languages', aliases: ['korean', 'eps topik', 'कोरियाली'] },
  { id: 'lang-chinese', label: 'Chinese', group: 'languages', aliases: ['chinese', 'mandarin', 'चिनियाँ'] },
];

export const SKILL_BY_ID: Record<string, SkillEntry> = Object.fromEntries(
  SKILL_DICTIONARY.map((entry) => [entry.id, entry])
);

export const LANGUAGE_SKILL_IDS = new Set<string>(
  SKILL_DICTIONARY.filter((s) => s.group === 'languages').map((s) => s.id)
);

/** Common Nepal cities/districts and nationwide/remote markers */
export const NEPAL_LOCATIONS: Array<{ id: string; aliases: string[] }> = [
  { id: 'kathmandu', aliases: ['kathmandu', 'ktm', 'काठमाडौं', 'काठमाडौँ'] },
  { id: 'lalitpur', aliases: ['lalitpur', 'patan', 'ललितपुर'] },
  { id: 'bhaktapur', aliases: ['bhaktapur', 'भक्तपुर'] },
  { id: 'pokhara', aliases: ['pokhara', 'kaski', 'पोखरा'] },
  { id: 'biratnagar', aliases: ['biratnagar', 'morang', 'विराटनगर'] },
  { id: 'birgunj', aliases: ['birgunj', 'parsa', 'वीरगञ्ज', 'वीरगन्ज'] },
  { id: 'butwal', aliases: ['butwal', 'rupandehi', 'bhairahawa', 'बुटवल'] },
  { id: 'chitwan', aliases: ['chitwan', 'bharatpur', 'narayangadh', 'चितवन', 'भरतपुर'] },
  { id: 'nepalgunj', aliases: ['nepalgunj', 'banke', 'नेपालगञ्ज', 'नेपालगन्ज'] },
  { id: 'dhangadhi', aliases: ['dhangadhi', 'kailali', 'धनगढी'] },
  { id: 'dharan', aliases: ['dharan', 'itahari', 'sunsari', 'धरान', 'इटहरी'] },
  { id: 'janakpur', aliases: ['janakpur', 'dhanusha', 'जनकपुर'] },
  { id: 'hetauda', aliases: ['hetauda', 'makwanpur', 'हेटौंडा', 'हेटौँडा'] },
  { id: 'surkhet', aliases: ['surkhet', 'birendranagar', 'सुर्खेत'] },
  { id: 'jhapa', aliases: ['jhapa', 'birtamod', 'damak', 'झापा'] },
  { id: 'dang', aliases: ['dang', 'ghorahi', 'tulsipur', 'दाङ'] },
  { id: 'remote', aliases: ['remote', 'work from home', 'wfh', 'hybrid'] },
  { id: 'nationwide', aliases: ['nationwide', 'all nepal', 'nepal', 'various locations', 'देशभर'] },
];

export const KATHMANDU_VALLEY_IDS = new Set(['kathmandu', 'lalitpur', 'bhaktapur']);
