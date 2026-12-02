import "server-only";
import { doctorGet, doctorList, type Schemas } from "./api";
import { reviewable } from "./diagnosis";
import { doctorRead } from "./read";

type IncidentDetail = Schemas["IncidentDetail"];
type DiagnosisSummary = Schemas["DiagnosisSummary"];
type DiagnosisDetail = Schemas["DiagnosisDetail"];
type ReportSummary = Schemas["ReportSummary"];

/** O que vem da leitura ou da API: o recurso, `"not_found"` (não existe nesta Organização) ou
 * `null` (nenhum dos dois respondeu; a tela não pode dizer que não há dados). */
type Found<T> = T | "not_found" | null;

const path = (id: string) => encodeURIComponent(id);

/** O banco recusa um id que não é UUID; a API responde 404 a ele, e a leitura direta também não
 * deve gastar a ida. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tela 6: o Incidente, a conversa, as versões do Diagnóstico, os chamados, a conexão com o ITSM
 * (`itsm`: só para quem abre chamado) e os Diagnósticos que a página desenha, numa chamada
 * (`doctor_read.incident`, ADR-0026 do jayv-doctor). Sem a leitura direta, as mesmas rotas da API.
 * `diagnosis(id)`: o Diagnóstico já lido, ou pela API se a leitura não o trouxe. */
export async function readIncident(id: string, wanted: string | undefined, itsm: boolean) {
  const fetched = (diagnosis: string) => doctorGet<DiagnosisDetail>(`/diagnoses/${path(diagnosis)}`);
  if (!UUID.test(id)) return { incident: "not_found" as const, comments: null, versions: null, tickets: null, jira: null, servicenow: null, diagnosis: fetched };
  const version = wanted !== undefined && /^\d{1,9}$/.test(wanted) ? Number(wanted) : null;
  const direct = await doctorRead<{
    incident: IncidentDetail;
    comments: Schemas["Comment"][];
    diagnoses: DiagnosisSummary[];
    details: Record<string, DiagnosisDetail>;
    tickets: Schemas["Ticket"][];
    jira: Schemas["JiraConnection"] | null;
    servicenow: Schemas["ServiceNowConnection"] | null;
  } | null>("incident", { target: id, wanted: version, itsm });
  if (direct.ok) {
    const found = direct.value;
    if (found === null) return { incident: "not_found" as const, comments: null, versions: null, tickets: null, jira: null, servicenow: null, diagnosis: fetched };
    return {
      incident: found.incident as Found<IncidentDetail>,
      comments: found.comments,
      versions: found.diagnoses,
      tickets: found.tickets,
      jira: found.jira,
      servicenow: found.servicenow,
      diagnosis: async (diagnosis: string): Promise<Found<DiagnosisDetail>> => found.details[diagnosis] ?? fetched(diagnosis),
    };
  }
  const [incident, comments, versions, tickets, jira, servicenow] = await Promise.all([
    doctorGet<IncidentDetail>(`/incidents/${path(id)}`),
    doctorList<Schemas["Comment"][]>(`/incidents/${path(id)}/comments`),
    doctorList<DiagnosisSummary[]>(`/incidents/${path(id)}/diagnoses`),
    doctorList<Schemas["Ticket"][]>(`/incidents/${path(id)}/tickets`),
    itsm ? doctorList<Schemas["JiraConnection"] | null>("/itsm/jira") : null,
    itsm ? doctorList<Schemas["ServiceNowConnection"] | null>("/itsm/servicenow") : null,
  ]);
  return { incident, comments, versions, tickets, jira, servicenow, diagnosis: fetched };
}

/** Tela 19: o Incidente, as versões, o histórico de relatórios e o Diagnóstico final mais novo
 * (`doctor_read.incident_report`); sem a leitura direta, pela API. O download (link assinado do
 * Storage) continua pela API. */
export async function readIncidentReport(id: string): Promise<{
  incident: Found<IncidentDetail>;
  versions: DiagnosisSummary[] | null;
  reports: ReportSummary[] | null;
  diagnosis: Found<DiagnosisDetail>;
}> {
  if (!UUID.test(id)) return { incident: "not_found", versions: null, reports: null, diagnosis: null };
  const direct = await doctorRead<{
    incident: IncidentDetail; diagnoses: DiagnosisSummary[]; reports: ReportSummary[]; diagnosis: DiagnosisDetail | null;
  } | null>("incident_report", { target: id });
  if (direct.ok) {
    const found = direct.value;
    if (found === null) return { incident: "not_found", versions: null, reports: null, diagnosis: null };
    return { incident: found.incident, versions: found.diagnoses, reports: found.reports, diagnosis: found.diagnosis };
  }
  const [incident, versions, reports] = await Promise.all([
    doctorGet<IncidentDetail>(`/incidents/${path(id)}`),
    doctorList<DiagnosisSummary[]>(`/incidents/${path(id)}/diagnoses`),
    doctorList<ReportSummary[]>(`/incidents/${path(id)}/reports`),
  ]);
  const current = versions?.find((item) => reviewable(item.status));
  const diagnosis = current ? await doctorGet<DiagnosisDetail>(`/diagnoses/${path(current.id)}`) : null;
  return { incident, versions, reports, diagnosis };
}

/** A leitura direta de um registro, ou a rota da API se ela não deu. */
async function readOne<T>(fn: string, args: Record<string, unknown>, api: string): Promise<Found<T>> {
  if (!UUID.test(String(args.target))) return "not_found";
  const direct = await doctorRead<T | null>(fn, args);
  if (direct.ok) return direct.value ?? "not_found";
  return doctorGet<T>(api);
}

/** Tela 8: a Execução (a sobrevivente, se foi fundida) com a Timeline e as Regras. */
export function readExecution(id: string) {
  return readOne<Schemas["ExecutionDetail"]>("execution", { target: id }, `/executions/${path(id)}`);
}

/** Tela 9: o Evento original; `at`, o instante vindo da Timeline, vai direto à partição dele. */
export function readEvent(id: string, at: string | null) {
  return readOne<Schemas["EventDetail"]>("event", { target: id, at }, `/events/${path(id)}${at ? `?at=${encodeURIComponent(at)}` : ""}`);
}
