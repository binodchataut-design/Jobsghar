import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Job } from '../../types/portal';
import {
  buildJobPostingJsonLd,
  serializeJsonLd,
  shouldEmitJobPostingSchema,
} from '../jobPostingSchema';

function makeBaseJob(overrides: Partial<Job> & { positions?: unknown[] } = {}): Job & {
  positions?: unknown[];
} {
  return {
    id: 'job-1',
    slug: 'program-officer-kathmandu',
    title: 'Program Officer',
    company: 'Himalayan Development Forum',
    location: 'Kathmandu',
    category: 'NGO/INGO',
    jobType: 'Full-time',
    experienceLevel: 'Mid Level',
    description:
      'Lead community development programs across Kathmandu and coordinate field monitoring.',
    applyUrl: 'https://forms.gle/wr2CFn8gaWnZCneU6',
    referenceNumber: 'HDF-2083-12',
    deadline: '2027-02-10',
    publishedAt: '2026-12-18',
    status: 'published',
    featured: false,
    ...overrides,
  };
}

describe('jobPostingSchema', () => {
  it('emits valid JobPosting JSON-LD for a single-role Kathmandu job with external forms.gle applyUrl', () => {
    const job = makeBaseJob();
    const schema = buildJobPostingJsonLd(
      job,
      'https://jobsghar.com/jobs/program-officer-kathmandu',
      { todayAd: '2026-12-19' }
    );

    assert.ok(schema !== null);
    assert.equal(schema?.['@context'], 'https://schema.org');
    assert.equal(schema?.['@type'], 'JobPosting');
    assert.equal(schema?.title, 'Program Officer');
    assert.equal(schema?.validThrough, '2027-02-10T23:59:59+05:45');
    assert.equal(schema?.directApply, false);
    assert.equal(schema?.employmentType, 'FULL_TIME');
    assert.deepEqual(schema?.identifier, {
      '@type': 'PropertyValue',
      name: 'Himalayan Development Forum',
      value: 'HDF-2083-12',
    });
    assert.deepEqual(schema?.hiringOrganization, {
      '@type': 'Organization',
      name: 'Himalayan Development Forum',
    });
    assert.deepEqual(schema?.jobLocation, {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Kathmandu',
        addressCountry: 'NP',
      },
    });
  });

  it('skips multi-position listings by documentLinks count, positions array, or title', () => {
    const multiByDocs = makeBaseJob({
      documentLinks: [
        { label: 'Role 1 — Job Description', url: 'https://drive.google.com/file/d/1/view', doc_type: 'job_description' },
        { label: 'Role 2 — Job Description', url: 'https://drive.google.com/file/d/2/view', doc_type: 'job_description' },
      ],
    });
    assert.equal(shouldEmitJobPostingSchema(multiByDocs, '2026-12-19'), false);
    assert.equal(buildJobPostingJsonLd(multiByDocs, 'https://jobsghar.com/jobs/x', { todayAd: '2026-12-19' }), null);

    const multiByTitle = makeBaseJob({ title: 'Various Positions' });
    assert.equal(buildJobPostingJsonLd(multiByTitle, 'https://jobsghar.com/jobs/v', { todayAd: '2026-12-19' }), null);

    const multiByArray = makeBaseJob({ positions: [{ title: 'A' }, { title: 'B' }] });
    assert.equal(buildJobPostingJsonLd(multiByArray, 'https://jobsghar.com/jobs/a', { todayAd: '2026-12-19' }), null);
  });

  it('handles 100% remote roles with TELECOMMUTE and applicantLocationRequirements', () => {
    const remoteJob = makeBaseJob({
      jobType: 'Remote',
      location: 'Nepal',
    });
    const schema = buildJobPostingJsonLd(
      remoteJob,
      'https://jobsghar.com/jobs/remote-dev',
      { todayAd: '2026-12-19' }
    );
    assert.equal(schema?.jobLocationType, 'TELECOMMUTE');
    assert.deepEqual(schema?.applicantLocationRequirements, {
      '@type': 'Country',
      name: 'Nepal',
    });
    assert.equal(schema?.jobLocation, undefined);
  });

  it('omits baseSalary for Negotiable or non-numeric salary strings', () => {
    const negJob = makeBaseJob({ salary: 'Negotiable' });
    const schema = buildJobPostingJsonLd(
      negJob,
      'https://jobsghar.com/jobs/neg',
      { todayAd: '2026-12-19' }
    );
    assert.equal(schema?.baseSalary, undefined);
  });

  it('escapes </script> XSS payloads safely in serializeJsonLd', () => {
    const xssJob = makeBaseJob({
      title: 'Engineer </script><script>alert(1)</script>',
      description: 'Safe role </script><img src=x onerror=alert(1)> with full responsibilities.',
    });
    const schema = buildJobPostingJsonLd(
      xssJob,
      'https://jobsghar.com/jobs/xss',
      { todayAd: '2026-12-19' }
    );
    const json = serializeJsonLd(schema);
    assert.equal(json.includes('</script>'), false);
    assert.equal(json.includes('\\u003C/script>'), true);
  });

  it('never falls back to JobsGhar for hiringOrganization.name when company is missing', () => {
    const noCompany = makeBaseJob({ company: '' });
    const schema = buildJobPostingJsonLd(
      noCompany,
      'https://jobsghar.com/jobs/anon',
      { todayAd: '2026-12-19' }
    );
    assert.equal(schema, null);
  });
});
