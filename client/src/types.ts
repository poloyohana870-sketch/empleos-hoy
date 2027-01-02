export type UserRole = 'candidate' | 'company' | 'admin';

export interface User {
  id: number;
  email: string;
  role: UserRole;
  full_name: string;
  phone: string;
  email_verified?: boolean;
}

export interface Company {
  id: number;
  user_id?: number;
  name: string;
  rif?: string;
  sector: string;
  size?: string;
  zone: string;
  address?: string;
  website?: string;
  whatsapp?: string;
  description?: string;
  logo_color: string;
  logo_filename?: string;
  is_verified: boolean;
  job_credits?: number;
  plan_name?: string;
  avg_rating?: number;
  reviews_count?: number;
  active_jobs_count?: number;
}

export interface ScreeningQuestion {
  id: number | string;
  question: string;
  required: boolean;
}

export type ApplicationStatus =
  | 'postulado'
  | 'cv_visto'
  | 'en_proceso'
  | 'entrevista'
  | 'finalista'
  | 'contratado'
  | 'no_seleccionado';

export interface MatchInfo {
  score: number;
  matched_skills: string[];
  highlights: string[];
}

export interface Job {
  id: number;
  company_id: number;
  title: string;
  category: string;
  zone: string;
  modality: 'Presencial' | 'Híbrido' | 'Remoto';
  contract_type: 'Tiempo completo' | 'Medio tiempo' | 'Por contrato' | 'Pasantía';
  experience_level: string;
  salary_min: number;
  salary_max: number;
  salary_currency: string;
  salary_period: string;
  show_salary: boolean;
  vacancies_count: number;
  is_urgent: boolean;
  is_featured: boolean;
  description: string;
  requirements: string[];
  benefits: string[];
  screening_questions: ScreeningQuestion[];
  status: 'active' | 'paused' | 'closed' | 'rejected';
  payment_status?: 'free' | 'pending_payment' | 'paid';
  views_count: number;
  applicants_count: number;
  new_applicants_count?: number;
  active_pipeline_count?: number;
  hired_count?: number;
  closure_reason?: string;
  closure_notes?: string;
  closed_at?: string;
  created_at: string;
  expires_at?: string;
  company: Company;
  has_applied?: boolean;
  application_status?: ApplicationStatus | null;
  is_saved?: boolean;
  match?: MatchInfo | null;
}

export interface ApplicationMessage {
  id: number;
  application_id: number;
  sender_id: number;
  sender_role: 'candidate' | 'company';
  sender_name: string;
  body: string;
  is_read: number;
  created_at: string;
}

export interface ExperienceItem {
  company: string;
  title: string;
  start_date: string;
  end_date: string;
  current: boolean;
  description: string;
}

export interface EducationItem {
  institution: string;
  degree: string;
  field: string;
  year: string;
}

export interface LanguageItem {
  name: string;
  level: string;
}

export interface CandidateProfile {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  headline: string;
  summary: string;
  zone: string;
  address: string;
  desired_salary: number;
  salary_currency: string;
  availability: string;
  experience_years: number;
  skills: string[];
  languages: LanguageItem[];
  experiences: ExperienceItem[];
  education: EducationItem[];
  cv_filename: string;
  cv_original_name: string;
  profile_visibility: boolean;
}

export interface CandidateApplication {
  id: number;
  job_id: number;
  status: ApplicationStatus;
  cover_note: string;
  answers: { question: string; answer: string }[];
  candidate_feedback: string;
  unread_messages?: number;
  viewed_at: string | null;
  hired_at?: string | null;
  candidate_confirmed_hire?: number;
  created_at: string;
  updated_at: string;
  job: {
    id: number;
    title: string;
    zone: string;
    modality: string;
    contract_type: string;
    salary_min: number;
    salary_max: number;
    salary_currency: string;
    show_salary: boolean;
    status: string;
  };
  company: {
    id: number;
    name: string;
    logo_color: string;
    is_verified: boolean;
    whatsapp: string;
  };
}

export interface JobAlert {
  id: number;
  query: string;
  category: string;
  zone: string;
  modality: string;
  matching_jobs_count: number;
  created_at: string;
}

export interface CompanyReview {
  id: number;
  company_id: number;
  author_name: string;
  rating: number;
  title: string;
  pros: string;
  cons: string;
  position: string;
  created_at: string;
}
