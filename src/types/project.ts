export interface QAProject {
  id: string;
  name: string;
  googleSheetId: string;
  createdAt: string;
}

export interface CreateProjectInput {
  name: string;
  googleSheetId?: string;
}

export const UNASSIGNED_PROJECT_NAME = 'Projesiz';
