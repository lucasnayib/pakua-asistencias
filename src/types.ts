// Tipos compartidos entre cliente y servidor. No importar Prisma acá:
// este archivo se usa desde Client Components.

export type RosterStudent = {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  present: boolean;
  attendanceId: string | null;
  time: string | null;
};

export type ScheduleSummary = {
  id: string;
  name: string | null;
  startTime: string;
  endTime: string;
  days: number[];
};

export type RosterResponse = {
  schedule: ScheduleSummary | null;
  date: string;
  roster: RosterStudent[];
  requiresLocation: boolean;
};

export type ScheduleListItem = {
  id: string;
  name: string | null;
  startTime: string;
  endTime: string;
  days: { id: string; scheduleId: string; dayOfWeek: number }[];
  _count: { students: number };
};

export type StudentGraduationHistoryItem = {
  id: string;
  graduacion: string;
  authorizedAt: string | null;
  delivered: boolean;
  deliveredAt: string | null;
  createdAt: string;
};

export type StudentListItem = {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  formaciones: string[];
  graduacion: string | null;
  evaluationDate: string | null;
  graduacionDelivered: boolean;
  graduacionDeliveredAt: string | null;
  dni: string | null;
  birthDate: string | null;
  orientador: { id: string; firstName: string; lastName: string } | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  graduationHistory: StudentGraduationHistoryItem[];
};

/** Vista previa de solo lectura al validar un código de migración, antes de confirmarla. */
export type StudentMigrationPreview = {
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  formaciones: string[];
  graduacion: string | null;
  evaluationDate: string | null;
  graduacionDelivered: boolean;
  graduacionDeliveredAt: string | null;
  dni: string | null;
  birthDate: string | null;
  graduationHistory: StudentGraduationHistoryItem[];
  sourceSchoolName: string;
};

/** Estado de la migración pendiente (si hay alguna) de un alumno, del lado de la escuela de origen. */
export type StudentMigrationStatus = {
  pending: boolean;
  expiresAt: string | null;
};

export type AdminListItem = {
  id: string;
  username: string;
  displayName: string;
  slug: string;
  role: "ADMIN" | "SUPER_ADMIN";
  active: boolean;
  approved: boolean;
  contactEmail: string | null;
  contactPhone: string | null;
  createdAt: string;
  /** Solo tiene sentido para role "ADMIN" — el super-admin no factura. */
  subscriptionStatus: string;
};

export type SchoolListItem = {
  id: string;
  displayName: string;
  slug: string;
};

export type ItineranciaCategory = "EVALUACION" | "SEMINARIO" | "CURSO" | "COMPENSATORIOS" | "CLASES_ESPECIALES";

export type ItineranciaLocation = "CORDOBA" | "ALTA_GRACIA";

export type ItineranciaActivityListItem = {
  id: string;
  title: string;
  description: string | null;
  category: ItineranciaCategory;
  location: ItineranciaLocation | null;
  maestroItinerante: string | null;
  date: string;
  startTime: string;
  endTime: string;
  period: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { studentRegistrations: number };
};

export type ItineranciaPerson = {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
};

// Fila de la lista de inscriptos en el panel de admin: a diferencia de ItineranciaPerson (usado
// también del lado público, que solo selecciona id/firstName/lastName/photoUrl), acá sí viajan
// graduacion/formacion porque GET .../registrations trae la fila completa del alumno.
export type ItineranciaRegisteredStudent = ItineranciaPerson & {
  graduacion: string | null;
  formaciones: string[];
  graduacionDelivered: boolean;
  graduacionDeliveredAt: string | null;
  /** Cuándo se marcó presente en la actividad (auto-check-in del alumno). null = no asistió (todavía). */
  attendedAt: string | null;
};

export type ItineranciaPublicActivity = {
  id: string;
  title: string;
  description: string | null;
  category: ItineranciaCategory;
  location: ItineranciaLocation | null;
  requiresLocation: boolean;
  date: string;
  startTime: string;
  endTime: string;
  registeredStudentIds: string[];
};

export type ItineranciaPublicResponse = {
  activities: ItineranciaPublicActivity[];
  students: ItineranciaPerson[];
};

export type ItineranciaAttendanceStudent = ItineranciaPerson & {
  attended: boolean;
};

export type ItineranciaAttendanceActivity = {
  id: string;
  title: string;
  category: ItineranciaCategory;
  location: ItineranciaLocation | null;
  requiresLocation: boolean;
  date: string;
  startTime: string;
  endTime: string;
  students: ItineranciaAttendanceStudent[];
};

export type ItineranciaAttendanceResponse = {
  activities: ItineranciaAttendanceActivity[];
};

export type OrientadorListItem = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  photoUrl: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  students: StudentListItem[];
};
