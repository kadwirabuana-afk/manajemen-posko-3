export type NipAccountStatus = 'pending' | 'approved' | 'rejected';

export interface NipDirectorySuggestion {
  name: string;
  jabatan?: string;
  unit?: string;
  agency?: string;
  hasNip: boolean;
}

export interface NipMatchResult {
  matched: boolean;
  reason?: 'incomplete_name' | 'incomplete_nip' | 'nip_not_found' | 'no_nip_in_directory' | 'name_mismatch';
  error?: string;
  profile?: {
    displayName: string;
    jabatan?: string;
    pangkat?: string;
    unit?: string;
    agency: string;
    employmentType: 'dishub_banten' | 'eksternal';
  };
}

export interface NipAccountProfile {
  id: string;
  nip: string;
  displayName: string;
  jabatan?: string;
  pangkat?: string;
  unit?: string;
  kesatuan: string;
  employmentType: 'dishub_banten' | 'eksternal';
  externalInstitution?: string;
  phone?: string;
  email?: string;
  photoDataUrl?: string;
  dutyCategory: string;
  secondaryDutyCategory?: string;
  assignedPoskoIds?: string[];
  assignedPoskoNames?: string[];
  assignedShift?: string;
  role: 'petugas' | 'komandan';
  status: NipAccountStatus;
  autoVerified?: boolean;
  rejectionReason?: string;
  matchedFromDirectory: boolean;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  approvedByEmail?: string;
  rejectedAt?: string;
  rejectedByEmail?: string;
}

export interface NipDirectorySyncEntry {
  name: string;
  nip: string;
  jabatan?: string;
  pangkat?: string;
  unit?: string;
  unitCode?: string;
  agency?: string;
  kesatuan?: string;
  employmentType?: 'dishub_banten' | 'eksternal';
  externalInstitution?: string;
  phone?: string;
  email?: string;
  photoDataUrl?: string;
  dutyCategory?: string;
  secondaryDutyCategory?: string;
  assignedPoskoIds?: string[];
  assignedPoskoNames?: string[];
  assignedShift?: string;
}

export interface NipLoginSuccessResponse {
  token: string;
  expiresAt: string;
  account: NipAccountProfile;
}

export interface NipLoginErrorResponse {
  code?: 'INVALID_CREDENTIALS' | 'ACCOUNT_PENDING' | 'ACCOUNT_REJECTED' | 'RATE_LIMITED' | 'VALIDATION_ERROR';
  error: string;
  status?: NipAccountStatus;
  displayName?: string;
  nip?: string;
  rejectionReason?: string;
}

export interface NipSessionState {
  token: string;
  expiresAt: string;
  account: NipAccountProfile;
}
