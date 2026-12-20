import type { EmployerProfile } from '../types/portal';

export type PostFormStep = 1 | 2 | 3;

export function getInitialPostStep(hasSignedInProfile: boolean): PostFormStep {
  return hasSignedInProfile ? 2 : 1;
}

export function getNextPostStep(current: PostFormStep): PostFormStep {
  if (current === 1) return 2;
  if (current === 2) return 3;
  return 3;
}

export function getPrevPostStep(
  current: PostFormStep,
  hasSignedInProfile: boolean
): PostFormStep {
  if (current === 3) return 2;
  if (current === 2) return hasSignedInProfile ? 2 : 1;
  return 1;
}

export function resolveEmployerSubmitPlan(params: {
  hasUser: boolean;
  profile: Pick<EmployerProfile, 'verified'> | null;
}): {
  needsAuthAccount: boolean;
  needsEmployerProfileDoc: boolean;
  targetJobStatus: 'pending' | 'published';
} {
  if (!params.hasUser) {
    return {
      needsAuthAccount: true,
      needsEmployerProfileDoc: true,
      targetJobStatus: 'pending',
    };
  }
  if (!params.profile) {
    return {
      needsAuthAccount: false,
      needsEmployerProfileDoc: true,
      targetJobStatus: 'pending',
    };
  }
  return {
    needsAuthAccount: false,
    needsEmployerProfileDoc: false,
    targetJobStatus: params.profile.verified ? 'published' : 'pending',
  };
}
