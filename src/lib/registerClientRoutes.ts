import { registerRouteLoader, registerSeoLoader } from './routeRegistry';

export function registerClientRouteLoaders(): void {
  registerSeoLoader(() => import('./seo').then((m) => m.resolvePageMeta));
  registerRouteLoader('JobsPage', () =>
    import('../pages/JobsPage').then((m) => m.JobsPage)
  );
  registerRouteLoader('JobsLandingPage', () =>
    import('../pages/JobsLandingPage').then((m) => m.JobsLandingPage)
  );
  registerRouteLoader('JobDetailPage', () =>
    import('../pages/JobDetailPage').then((m) => m.JobDetailPage)
  );
  registerRouteLoader('TendersPage', () =>
    import('../pages/TendersPage').then((m) => m.TendersPage)
  );
  registerRouteLoader('TendersSectorPage', () =>
    import('../pages/TendersSectorPage').then((m) => m.TendersSectorPage)
  );
  registerRouteLoader('TenderDetailPage', () =>
    import('../pages/TenderDetailPage').then((m) => m.TenderDetailPage)
  );
  registerRouteLoader('AdminPage', () =>
    import('../pages/AdminPage').then((m) => m.AdminPage)
  );
  registerRouteLoader('AdminReviewQueuePage', () =>
    import('../pages/AdminReviewQueuePage').then((m) => m.AdminReviewQueuePage)
  );
  registerRouteLoader('ResumeBuilderPage', () =>
    import('../pages/ResumeBuilderPage').then((m) => m.ResumeBuilderPage)
  );
  registerRouteLoader('ResumeEditorPage', () =>
    import('../pages/ResumeEditorPage').then((m) => m.ResumeEditorPage)
  );
  registerRouteLoader('ResumePrintPage', () =>
    import('../pages/ResumePrintPage').then((m) => m.ResumePrintPage)
  );
  registerRouteLoader('BlogListPage', () =>
    import('../pages/BlogListPage').then((m) => m.BlogListPage)
  );
  registerRouteLoader('BlogDetailPage', () =>
    import('../pages/BlogDetailPage').then((m) => m.BlogDetailPage)
  );
  registerRouteLoader('PostJobPage', () =>
    import('../pages/PostJobPage').then((m) => m.PostJobPage)
  );
  registerRouteLoader('PostFieldJobPage', () =>
    import('../pages/PostFieldJobPage').then((m) => m.PostFieldJobPage)
  );
  registerRouteLoader('KaamPage', () =>
    import('../pages/KaamPage').then((m) => m.KaamPage)
  );
  registerRouteLoader('KaamCategoryPage', () =>
    import('../pages/KaamCategoryPage').then((m) => m.KaamCategoryPage)
  );
  registerRouteLoader('KaamDistrictPage', () =>
    import('../pages/KaamDistrictPage').then((m) => m.KaamDistrictPage)
  );
  registerRouteLoader('KaamWorkersPage', () =>
    import('../pages/KaamWorkersPage').then((m) => m.KaamWorkersPage)
  );
  registerRouteLoader('KaamProfilePage', () =>
    import('../pages/KaamProfilePage').then((m) => m.KaamProfilePage)
  );
  registerRouteLoader('KaamEmployerPage', () =>
    import('../pages/KaamEmployerPage').then((m) => m.KaamEmployerPage)
  );
  registerRouteLoader('KaamEmployerJobsPage', () =>
    import('../pages/KaamEmployerJobsPage').then((m) => m.KaamEmployerJobsPage)
  );
  registerRouteLoader('KaamAuthPage', () =>
    import('../pages/KaamAuthPage').then((m) => m.KaamAuthPage)
  );
  registerRouteLoader('AdminQuickEdit', () =>
    import('../components/AdminQuickEdit').then((m) => m.AdminQuickEdit)
  );
  registerRouteLoader('AboutPage', () =>
    import('../pages/StaticPages').then((m) => m.AboutPage)
  );
  registerRouteLoader('ContactPage', () =>
    import('../pages/StaticPages').then((m) => m.ContactPage)
  );
  registerRouteLoader('PrivacyPage', () =>
    import('../pages/StaticPages').then((m) => m.PrivacyPage)
  );
  registerRouteLoader('TermsPage', () =>
    import('../pages/StaticPages').then((m) => m.TermsPage)
  );
  registerRouteLoader('SafetyPage', () =>
    import('../pages/SafetyPage').then((m) => m.SafetyPage)
  );
}
